"""Superadmin platform reports — real aggregates only, empty-safe.

Scope: ``plan`` filters to properties on that subscription plan (and their
owners); ``from``/``to`` (YYYY-MM-DD) bound the time-series sections
(collections, growth, module usage, top-property collections). Overview,
subscriptions, dues ageing and inactive owners are current snapshots.
Subscriptions are counted per property (the plan lives on the property);
MRR is an estimate from proposal prices, active paid properties only,
Enterprise (custom) excluded.
"""
import datetime
from collections import Counter, defaultdict

from sqlalchemy import func

from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.room import Room
from app.models.resident import ResidentProfile
from app.models.financials import RentInvoice, RentPayment, ExpenseRecord
from app.models.audit import AuditLog
from app.utils.subscription import (
    PLAN_PRICES, normalise_plan, owner_plan_and_status, subscription_status)

DUE_STATUSES = ("sent", "partially_paid", "overdue")
INACTIVE_DAYS = 30


def _money(value):
    return round(float(value or 0), 2)


def parse_range(args):
    """(from_date, to_date, plan, error_message). Defaults: last 12 months."""
    today = datetime.date.today()
    to_raw, from_raw = args.get("to"), args.get("from")
    try:
        to_date = datetime.date.fromisoformat(to_raw) if to_raw else today
        from_date = (datetime.date.fromisoformat(from_raw) if from_raw
                     else _add_months(to_date.replace(day=1), -11))
    except ValueError:
        return None, None, None, "from/to must be YYYY-MM-DD"
    if from_date > to_date:
        return None, None, None, "from must be on or before to"
    plan = (args.get("plan") or "").strip().lower() or None
    return from_date, to_date, plan, None


def _add_months(d, months):
    total = (d.year * 12 + d.month - 1) + months
    return datetime.date(total // 12, total % 12 + 1, 1)


def _month_keys(from_date, to_date):
    keys, cur = [], from_date.replace(day=1)
    last = to_date.replace(day=1)
    while cur <= last:
        keys.append(cur.strftime("%Y-%m"))
        cur = _add_months(cur, 1)
    return keys


def _scoped_properties(plan):
    q = PGProperty.query.filter(PGProperty.deleted_at.is_(None))
    properties = q.all()
    if plan:
        properties = [p for p in properties
                      if normalise_plan(p.subscription_plan) == plan]
    return properties


def _paid_by_invoice(invoice_ids):
    if not invoice_ids:
        return {}
    rows = db.session.query(
        RentPayment.invoice_id, func.sum(RentPayment.amount_paid)).filter(
        RentPayment.invoice_id.in_(invoice_ids),
        RentPayment.deleted_at.is_(None)).group_by(RentPayment.invoice_id).all()
    return {inv_id: float(total or 0) for inv_id, total in rows}


def _dues(pg_ids, today):
    """(total_due, ageing buckets) from open invoices' unpaid balances."""
    buckets = {k: {"amount": 0.0, "invoice_count": 0}
               for k in ("not_due", "0_7", "8_15", "16_30", "30_plus")}
    if not pg_ids:
        return 0.0, buckets
    invoices = RentInvoice.query.filter(
        RentInvoice.pg_id.in_(pg_ids),
        RentInvoice.status.in_(DUE_STATUSES),
        RentInvoice.deleted_at.is_(None)).all()
    paid = _paid_by_invoice([i.id for i in invoices])
    total = 0.0
    for inv in invoices:
        balance = _money(max(float(inv.total_amount or 0)
                             - paid.get(inv.id, 0.0), 0))
        if balance <= 0:
            continue
        total += balance
        days = (today - inv.due_date).days if inv.due_date else 0
        key = ("not_due" if days <= 0 else "0_7" if days <= 7 else
               "8_15" if days <= 15 else "16_30" if days <= 30 else "30_plus")
        buckets[key]["amount"] = _money(buckets[key]["amount"] + balance)
        buckets[key]["invoice_count"] += 1
    return _money(total), buckets


def _last_activity(owner, pg_ids):
    candidates = [owner.last_login]
    audit_at = db.session.query(func.max(AuditLog.created_at)).filter(
        AuditLog.actor_id == owner.id).scalar()
    candidates.append(audit_at)
    if pg_ids:
        candidates.append(db.session.query(func.max(PGProperty.updated_at))
                          .filter(PGProperty.id.in_(pg_ids)).scalar())
        candidates.append(db.session.query(func.max(ResidentProfile.created_at))
                          .filter(ResidentProfile.pg_id.in_(pg_ids)).scalar())
        candidates.append(db.session.query(func.max(RentPayment.created_at))
                          .filter(RentPayment.pg_id.in_(pg_ids)).scalar())
    known = [c for c in candidates if c]
    return max(known) if known else None


def owners_summary(plan=None, from_date=None, to_date=None):
    """One row per owner (shared by reports CSV export)."""
    properties = _scoped_properties(plan)
    by_owner = defaultdict(list)
    for pg in properties:
        by_owner[pg.owner_id].append(pg)
    owners_q = User.query.filter_by(role="owner", deleted_at=None)
    owners = owners_q.all()
    if plan:
        owners = [o for o in owners if o.id in by_owner]
    rows = []
    for owner in sorted(owners, key=lambda o: o.created_at or datetime.datetime.min,
                        reverse=True):
        props = by_owner.get(owner.id, [])
        pg_ids = [p.id for p in props]
        plan_name, status = owner_plan_and_status(props)
        collected = 0.0
        if pg_ids:
            q = db.session.query(func.sum(RentPayment.amount_paid)).filter(
                RentPayment.pg_id.in_(pg_ids),
                RentPayment.deleted_at.is_(None))
            if from_date:
                q = q.filter(RentPayment.payment_date >= from_date)
            if to_date:
                q = q.filter(RentPayment.payment_date <= to_date)
            collected = _money(q.scalar())
        total_due, _ = _dues(pg_ids, datetime.date.today())
        residents = ResidentProfile.query.filter(
            ResidentProfile.pg_id.in_(pg_ids),
            ResidentProfile.status == "active",
            ResidentProfile.deleted_at.is_(None)).count() if pg_ids else 0
        last = _last_activity(owner, pg_ids)
        rows.append({
            "id": owner.id, "name": owner.name, "email": owner.email,
            "phone": owner.phone, "plan": plan_name,
            "subscription_status": status,
            "properties": len(props), "residents": residents,
            "collected": collected, "total_due": total_due,
            "created_at": owner.created_at.isoformat() if owner.created_at else None,
            "last_activity": last.isoformat() if last else None,
        })
    return rows


def _module_usage(pg_ids, from_dt, to_dt):
    """Record counts per module in range (honest activity proxy)."""
    if not pg_ids:
        return {k: 0 for k in ("residents", "rooms", "food", "financials",
                               "maintenance", "security", "staff",
                               "inventory", "resident_experience", "audit")}
    from app.models.food import MealToken, MealAttendance, MealFeedback
    from app.models.maintenance import MaintenanceRequest
    from app.models.security import VisitorLog, GatePass, SosEvent
    from app.models.staff import StaffProfile
    from app.models.inventory import InventoryItem, StockLedgerEntry
    from app.models.resident_experience import Notice, Poll, PackageLog

    def count(*models):
        total = 0
        for model in models:
            total += model.query.filter(
                model.pg_id.in_(pg_ids),
                model.created_at >= from_dt, model.created_at < to_dt,
                model.deleted_at.is_(None)).count()
        return total

    return {
        "residents": count(ResidentProfile),
        "rooms": count(Room),
        "food": count(MealToken, MealAttendance, MealFeedback),
        "financials": count(RentInvoice, RentPayment, ExpenseRecord),
        "maintenance": count(MaintenanceRequest),
        "security": count(VisitorLog, GatePass, SosEvent),
        "staff": count(StaffProfile),
        "inventory": count(InventoryItem, StockLedgerEntry),
        "resident_experience": count(Notice, Poll, PackageLog),
        "audit": count(AuditLog),
    }


def build_report(from_date, to_date, plan=None):
    today = datetime.date.today()
    now = datetime.datetime.utcnow()
    properties = _scoped_properties(plan)
    pg_ids = [p.id for p in properties]
    owner_ids = {p.owner_id for p in properties}
    owners = User.query.filter_by(role="owner", deleted_at=None).all()
    if plan:
        owners = [o for o in owners if o.id in owner_ids]

    rooms = Room.query.filter(Room.pg_id.in_(pg_ids),
                              Room.deleted_at.is_(None)).all() if pg_ids else []
    beds = sum(r.total_beds or 0 for r in rooms)
    occupied = sum(r.occupied_beds or 0 for r in rooms)
    residents = ResidentProfile.query.filter(
        ResidentProfile.pg_id.in_(pg_ids),
        ResidentProfile.status == "active",
        ResidentProfile.deleted_at.is_(None)).count() if pg_ids else 0
    overview = {
        "owners": len(owners), "properties": len(properties),
        "rooms": len(rooms), "beds": beds, "occupied_beds": occupied,
        "residents": residents,
        "occupancy_rate": round(occupied / beds * 100, 1) if beds else 0,
    }

    by_plan = Counter(normalise_plan(p.subscription_plan) for p in properties)
    by_status = Counter(subscription_status(p, now) for p in properties)
    mrr = sum(PLAN_PRICES.get(normalise_plan(p.subscription_plan)) or 0
              for p in properties if subscription_status(p, now) == "active")
    subscriptions = {
        "by_plan": dict(by_plan),
        "by_status": {k: by_status.get(k, 0)
                      for k in ("trial", "active", "expired")},
        "mrr_estimate": mrr,
        "counted_per": "property",
    }

    month_keys = _month_keys(from_date, to_date)
    collected_by_month = {k: 0.0 for k in month_keys}
    total_collected = 0.0
    if pg_ids:
        payments = RentPayment.query.filter(
            RentPayment.pg_id.in_(pg_ids),
            RentPayment.payment_date >= from_date,
            RentPayment.payment_date <= to_date,
            RentPayment.deleted_at.is_(None)).all()
        for pay in payments:
            amount = float(pay.amount_paid or 0)
            total_collected += amount
            key = pay.payment_date.strftime("%Y-%m") if pay.payment_date else None
            if key in collected_by_month:
                collected_by_month[key] = _money(collected_by_month[key] + amount)
    total_due, ageing = _dues(pg_ids, today)
    collections = {
        "total_collected": _money(total_collected),
        "total_due": total_due,
        "by_month": [{"month": k, "collected": collected_by_month[k]}
                     for k in month_keys],
    }

    owners_by_month = {k: 0 for k in month_keys}
    for owner in owners:
        if owner.created_at:
            key = owner.created_at.strftime("%Y-%m")
            if key in owners_by_month:
                owners_by_month[key] += 1
    residents_by_month = {k: 0 for k in month_keys}
    if pg_ids:
        created = db.session.query(ResidentProfile.created_at).filter(
            ResidentProfile.pg_id.in_(pg_ids),
            ResidentProfile.deleted_at.is_(None)).all()
        for (created_at,) in created:
            if created_at:
                key = created_at.strftime("%Y-%m")
                if key in residents_by_month:
                    residents_by_month[key] += 1
    growth = {
        "owners_by_month": [{"month": k, "owners": owners_by_month[k]}
                            for k in month_keys],
        "residents_by_month": [{"month": k, "residents": residents_by_month[k]}
                               for k in month_keys],
    }

    owner_names = {o.id: o.name for o in
                   User.query.filter_by(role="owner", deleted_at=None).all()}
    collected_by_pg = defaultdict(float)
    if pg_ids:
        rows = db.session.query(
            RentPayment.pg_id, func.sum(RentPayment.amount_paid)).filter(
            RentPayment.pg_id.in_(pg_ids),
            RentPayment.payment_date >= from_date,
            RentPayment.payment_date <= to_date,
            RentPayment.deleted_at.is_(None)).group_by(RentPayment.pg_id).all()
        collected_by_pg = {pg_id: _money(total) for pg_id, total in rows}
    rooms_by_pg = defaultdict(list)
    for room in rooms:
        rooms_by_pg[room.pg_id].append(room)
    top_properties = []
    for pg in properties:
        pg_rooms = rooms_by_pg.get(pg.id, [])
        pg_beds = sum(r.total_beds or 0 for r in pg_rooms)
        pg_occupied = sum(r.occupied_beds or 0 for r in pg_rooms)
        top_properties.append({
            "id": pg.id, "name": pg.name,
            "owner": owner_names.get(pg.owner_id),
            "owner_id": pg.owner_id,
            "plan": normalise_plan(pg.subscription_plan),
            "occupancy_rate": round(pg_occupied / pg_beds * 100, 1) if pg_beds else 0,
            "collected": collected_by_pg.get(pg.id, 0.0),
        })
    top_properties.sort(key=lambda r: -r["collected"])
    top_properties = top_properties[:10]

    cutoff = now - datetime.timedelta(days=INACTIVE_DAYS)
    props_by_owner = defaultdict(list)
    for pg in properties:
        props_by_owner[pg.owner_id].append(pg)
    inactive = []
    for owner in owners:
        owner_pg_ids = [p.id for p in props_by_owner.get(owner.id, [])]
        last = _last_activity(owner, owner_pg_ids)
        if last is None or last < cutoff:
            inactive.append({
                "id": owner.id, "name": owner.name, "email": owner.email,
                "last_activity": last.isoformat() if last else None,
                "properties": len(owner_pg_ids),
            })
    inactive.sort(key=lambda r: r["last_activity"] or "")
    inactive = inactive[:20]

    from_dt = datetime.datetime.combine(from_date, datetime.time.min)
    to_dt = datetime.datetime.combine(to_date + datetime.timedelta(days=1),
                                      datetime.time.min)
    return {
        "meta": {
            "from": from_date.isoformat(), "to": to_date.isoformat(),
            "plan": plan,
            "module_usage_basis": "records created per module in range",
            "mrr_basis": "active paid properties x proposal price "
                         "(starter 1499, professional 3499, enterprise custom excluded)",
            "inactive_basis": f"no login/audit/property activity in {INACTIVE_DAYS} days",
        },
        "overview": overview,
        "subscriptions": subscriptions,
        "collections": collections,
        "dues_ageing": ageing,
        "growth": growth,
        "top_properties": top_properties,
        "inactive_owners": inactive,
        "module_usage": _module_usage(pg_ids, from_dt, to_dt),
    }

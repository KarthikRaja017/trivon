"""Analytics aggregation API — real data only, no invented trends.

GET /api/analytics?pg_id=<id|all>&months=3|6|12
Legacy keys (metrics/chartData/...) are preserved for older screens;
the industrial analytics page uses the richer series alongside them.
"""
import datetime
from flask import Blueprint, request
from sqlalchemy import func, extract

from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.room import Room
from app.models.resident import ResidentProfile
from app.models.financials import RentInvoice, RentPayment, ExpenseRecord
from app.models.maintenance import MaintenanceRequest
from app.api.financials.routes import (
    money, month_range, add_months, MONTH_NAMES, dues_ageing_data,
)
from app.utils.responses import success_response, error_response
from app.utils.decorators import role_required
from app.utils.context import effective_user_id, effective_role

analytics_bp = Blueprint("analytics", __name__)


def _scope(user, role, pg_id):
    """Return (pg_ids_in_scope, all_owner_pgs) or (None, error_response)."""
    if role == "owner":
        pgs = PGProperty.query.filter_by(owner_id=user.id, deleted_at=None).all()
        if pg_id and pg_id != "all":
            match = [p for p in pgs if p.id == pg_id]
            if not match:
                return None, error_response(
                    message="PG Property not found or access denied", status_code=404)
            return [pg_id], pgs
        return [p.id for p in pgs], pgs
    if not user.pg_id:
        return None, error_response(
            message="Access forbidden: Staff user has no assigned property",
            status_code=403)
    pg = PGProperty.query.get(user.pg_id)
    return [user.pg_id], [pg] if pg else []


def _sum(query):
    return money(query.scalar() or 0)


def property_row(pg, months):
    today = datetime.date.today()
    y0, m0 = add_months(today.year, today.month, -(months - 1))
    start, _ = month_range(y0, m0)
    rooms = Room.query.filter(Room.pg_id == pg.id, Room.deleted_at.is_(None)).all()
    beds = sum(r.total_beds or 0 for r in rooms)
    occupied = sum(r.occupied_beds or 0 for r in rooms)
    residents = ResidentProfile.query.filter(
        ResidentProfile.pg_id == pg.id, ResidentProfile.status == "active",
        ResidentProfile.deleted_at.is_(None)).count()
    billed = _sum(db.session.query(func.sum(RentInvoice.total_amount)).filter(
        RentInvoice.pg_id == pg.id, RentInvoice.deleted_at.is_(None),
        RentInvoice.status.notin_(["cancelled", "waived"]),
        RentInvoice.due_date >= start))
    collected = _sum(db.session.query(func.sum(RentPayment.amount_paid)).filter(
        RentPayment.pg_id == pg.id, RentPayment.is_verified.is_(True),
        RentPayment.payment_date >= start, RentPayment.deleted_at.is_(None)))
    expenses = _sum(db.session.query(func.sum(ExpenseRecord.amount)).filter(
        ExpenseRecord.pg_id == pg.id, ExpenseRecord.expense_date >= start,
        ExpenseRecord.deleted_at.is_(None)))
    ageing = dues_ageing_data(pg.id)
    outstanding = money(sum(b["amount"] for b in ageing))
    return {
        "pg_id": pg.id, "name": pg.name, "city": pg.city,
        "rooms": len(rooms), "beds": beds, "occupied_beds": occupied,
        "vacant_beds": max(beds - occupied, 0),
        "occupancy_rate": round(occupied / beds * 100, 1) if beds else None,
        "active_residents": residents,
        "billed": billed, "collected": collected,
        "collection_rate": round(collected / billed * 100, 1) if billed else None,
        "outstanding": outstanding, "expenses": expenses,
        "net": money(collected - expenses),
    }


@analytics_bp.route("", methods=["GET"])
@analytics_bp.route("/", methods=["GET"])
@role_required(["owner", "staff"])
def get_analytics():
    user = User.query.get(effective_user_id())
    if not user or not user.is_active or user.deleted_at is not None:
        return error_response(message="User not found or inactive", status_code=403)
    role = effective_role()
    months = request.args.get("months", 6, type=int)
    months = months if months in (3, 6, 12) else 6
    scoped = _scope(user, role, request.args.get("pg_id"))
    if scoped[0] is None:
        return scoped[1]
    pg_ids, all_pgs = scoped
    today = datetime.date.today()

    empty = {
        "metrics": {"totalRooms": 0, "totalBeds": 0, "occupiedBeds": 0,
                    "occupancyRate": 0, "maintenanceRooms": 0,
                    "totalResidents": 0, "totalRevenue": 0},
        "chartData": [], "expensesBreakdown": [], "occupancyByRoomType": [],
        "rentStatus": [], "maintenanceStatus": [],
        "months": months, "occupancy": None, "collection_series": [],
        "dues_ageing": [], "food": None, "complaints": None,
        "churn_series": [], "properties": [],
    }
    if not pg_ids:
        return success_response(data=empty, message="No properties yet")

    # ---- Occupancy / bed map summary ----
    rooms = Room.query.filter(Room.pg_id.in_(pg_ids),
                              Room.deleted_at.is_(None)).all()
    total_beds = sum(r.total_beds or 0 for r in rooms)
    occupied = sum(r.occupied_beds or 0 for r in rooms)
    by_type = {}
    for r in rooms:
        t = by_type.setdefault(r.room_type or "other",
                               {"name": (r.room_type or "other").replace("_", " ").title(),
                                "rooms": 0, "Total": 0, "Occupied": 0})
        t["rooms"] += 1
        t["Total"] += r.total_beds or 0
        t["Occupied"] += r.occupied_beds or 0
    occupancy = {
        "total_rooms": len(rooms), "total_beds": total_beds,
        "occupied_beds": occupied, "vacant_beds": max(total_beds - occupied, 0),
        "occupancy_rate": round(occupied / total_beds * 100, 1) if total_beds else None,
        "maintenance_rooms": len([r for r in rooms if r.status == "maintenance"]),
        "by_room_type": list(by_type.values()),
    }
    total_residents = ResidentProfile.query.filter(
        ResidentProfile.pg_id.in_(pg_ids), ResidentProfile.status == "active",
        ResidentProfile.deleted_at.is_(None)).count()

    # ---- Monthly series over the selected range ----
    collection_series, food_series, churn_series, chart_data = [], [], [], []
    for i in range(months - 1, -1, -1):
        y, m = add_months(today.year, today.month, -i)
        first, last = month_range(y, m)
        label = f"{MONTH_NAMES[m - 1]} {y}"
        billed = _sum(db.session.query(func.sum(RentInvoice.total_amount)).filter(
            RentInvoice.pg_id.in_(pg_ids), RentInvoice.billing_month == m,
            RentInvoice.billing_year == y, RentInvoice.deleted_at.is_(None),
            RentInvoice.status.notin_(["cancelled", "waived"])))
        collected = _sum(db.session.query(func.sum(RentPayment.amount_paid)).filter(
            RentPayment.pg_id.in_(pg_ids), RentPayment.is_verified.is_(True),
            RentPayment.payment_date >= first, RentPayment.payment_date <= last,
            RentPayment.deleted_at.is_(None)))
        expenses = _sum(db.session.query(func.sum(ExpenseRecord.amount)).filter(
            ExpenseRecord.pg_id.in_(pg_ids),
            ExpenseRecord.expense_date >= first,
            ExpenseRecord.expense_date <= last,
            ExpenseRecord.deleted_at.is_(None)))
        collection_series.append({
            "label": label, "month": MONTH_NAMES[m - 1], "year": y,
            "billed": billed, "collected": collected,
            "collection_rate": round(collected / billed * 100, 1) if billed else None,
        })
        chart_data.append({"month": MONTH_NAMES[m - 1], "Revenue": collected,
                           "Overhead": expenses,
                           "Profit": money(collected - expenses)})
        grocery = _sum(db.session.query(func.sum(ExpenseRecord.amount)).filter(
            ExpenseRecord.pg_id.in_(pg_ids),
            ExpenseRecord.category == "grocery",
            ExpenseRecord.expense_date >= first,
            ExpenseRecord.expense_date <= last,
            ExpenseRecord.deleted_at.is_(None)))
        meal_billed = _sum(db.session.query(func.sum(RentInvoice.meal_amount)).filter(
            RentInvoice.pg_id.in_(pg_ids), RentInvoice.billing_month == m,
            RentInvoice.billing_year == y, RentInvoice.deleted_at.is_(None),
            RentInvoice.status.notin_(["cancelled", "waived"])))
        food_series.append({"label": label, "grocery_cost": grocery,
                            "meal_revenue_billed": meal_billed,
                            "margin": money(meal_billed - grocery)})
        joined = ResidentProfile.query.filter(
            ResidentProfile.pg_id.in_(pg_ids),
            ResidentProfile.deleted_at.is_(None),
            ResidentProfile.check_in_date >= first,
            ResidentProfile.check_in_date <= last).count()
        vacated = ResidentProfile.query.filter(
            ResidentProfile.pg_id.in_(pg_ids),
            ResidentProfile.deleted_at.is_(None),
            ResidentProfile.check_out_date >= first,
            ResidentProfile.check_out_date <= last).count()
        churn_series.append({"label": label, "joined": joined, "vacated": vacated,
                             "net": joined - vacated})

    # ---- Dues ageing (merged across scoped PGs) ----
    merged = {}
    for pg_id in pg_ids:
        for b in dues_ageing_data(pg_id):
            row = merged.setdefault(b["bucket"], {"bucket": b["bucket"],
                                                  "amount": 0.0, "invoice_count": 0})
            row["amount"] = money(row["amount"] + b["amount"])
            row["invoice_count"] += b["invoice_count"]
    order = ["Not due", "0–7 days", "8–15 days", "16–30 days", "30+ days"]
    dues_ageing = [merged[b] for b in order if b in merged]

    # ---- Complaints (maintenance requests) ----
    y0, m0 = add_months(today.year, today.month, -(months - 1))
    range_start, _ = month_range(y0, m0)
    requests = MaintenanceRequest.query.filter(
        MaintenanceRequest.pg_id.in_(pg_ids),
        MaintenanceRequest.deleted_at.is_(None),
        MaintenanceRequest.created_at >= datetime.datetime.combine(
            range_start, datetime.time.min)).all()
    resolved = [r for r in requests if r.resolved_at]
    hours = [(r.resolved_at - r.created_at).total_seconds() / 3600 for r in resolved]
    by_category = {}
    for r in requests:
        c = by_category.setdefault(r.category or "other",
                                   {"category": r.category or "other",
                                    "total": 0, "resolved": 0, "_hours": []})
        c["total"] += 1
        if r.resolved_at:
            c["resolved"] += 1
            c["_hours"].append(
                (r.resolved_at - r.created_at).total_seconds() / 3600)
    complaints = {
        "total": len(requests), "resolved": len(resolved),
        "open": len([r for r in requests
                     if r.status in ("open", "assigned", "in_progress", "on_hold")]),
        "avg_resolution_hours": round(sum(hours) / len(hours), 1) if hours else None,
        "by_category": [
            {"category": c["category"], "total": c["total"],
             "resolved": c["resolved"],
             "avg_resolution_hours": round(sum(c["_hours"]) / len(c["_hours"]), 1)
             if c["_hours"] else None}
            for c in sorted(by_category.values(), key=lambda c: -c["total"])],
    }

    # ---- Legacy aggregates ----
    total_revenue = _sum(db.session.query(func.sum(RentPayment.amount_paid)).filter(
        RentPayment.pg_id.in_(pg_ids), RentPayment.is_verified.is_(True),
        RentPayment.deleted_at.is_(None)))
    expense_rows = db.session.query(
        ExpenseRecord.category, func.sum(ExpenseRecord.amount)).filter(
        ExpenseRecord.pg_id.in_(pg_ids),
        ExpenseRecord.deleted_at.is_(None)).group_by(ExpenseRecord.category).all()
    rent_status = db.session.query(
        RentInvoice.status, func.count(RentInvoice.id)).filter(
        RentInvoice.pg_id.in_(pg_ids),
        RentInvoice.billing_month == today.month,
        RentInvoice.billing_year == today.year,
        RentInvoice.deleted_at.is_(None)).group_by(RentInvoice.status).all()
    maint_status = db.session.query(
        MaintenanceRequest.status, func.count(MaintenanceRequest.id)).filter(
        MaintenanceRequest.pg_id.in_(pg_ids),
        MaintenanceRequest.deleted_at.is_(None)
    ).group_by(MaintenanceRequest.status).all()

    return success_response(data={
        "metrics": {
            "totalRooms": len(rooms), "totalBeds": total_beds,
            "occupiedBeds": occupied,
            "occupancyRate": occupancy["occupancy_rate"] or 0,
            "maintenanceRooms": occupancy["maintenance_rooms"],
            "totalResidents": total_residents, "totalRevenue": total_revenue,
        },
        "chartData": chart_data,
        "expensesBreakdown": [{"name": c.replace("_", " ").title(), "value": money(v)}
                              for c, v in expense_rows],
        "occupancyByRoomType": occupancy["by_room_type"],
        "rentStatus": [{"name": s.replace("_", " ").title(), "value": int(n)}
                       for s, n in rent_status],
        "maintenanceStatus": [{"name": s.replace("_", " ").title(), "value": int(n)}
                              for s, n in maint_status],
        "months": months,
        "occupancy": occupancy,
        "collection_series": collection_series,
        "dues_ageing": dues_ageing,
        "food": {
            "series": food_series,
            "grocery_cost_total": money(sum(f["grocery_cost"] for f in food_series)),
            "meal_revenue_billed_total": money(
                sum(f["meal_revenue_billed"] for f in food_series)),
            "note": "Meal revenue is the meal-plan amount billed on invoices; "
                    "food cost is grocery-category expenses.",
        },
        "complaints": complaints,
        "churn_series": churn_series,
        "properties": [property_row(pg, months) for pg in all_pgs],
    }, message="Analytics retrieved successfully")

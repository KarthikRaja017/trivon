from flask import Blueprint, request
from flask_jwt_extended import jwt_required
from sqlalchemy import func
from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.room import Room
from app.models.resident import ResidentProfile
from app.models.financials import RentInvoice
from app.models.maintenance import MaintenanceRequest
from app.models.staff import StaffProfile
from app.models.activity_log import ResidentActivityLog
from app.models.food import MealAttendance, GroceryItem
from app.utils.responses import success_response, error_response
from app.utils.decorators import role_required
from datetime import datetime
from app.utils.context import effective_user_id, effective_role

operations_bp = Blueprint('operations', __name__)

@operations_bp.route('/status', methods=['GET'])
def status():
    return success_response(
        data={"module": "Operations & Maintenance", "status": "operational"},
        message="Operations API is fully loaded and operational"
    )

@operations_bp.route('/dashboard-summary', methods=['GET'])
@role_required(["owner", "staff"])
def get_dashboard_summary():
    """
    GET /api/operations/dashboard-summary
    Fetches real-time, comprehensive data for the premium admin dashboard.
    """
    user_id = effective_user_id()
    role = effective_role()
    pg_id = request.args.get('pg_id')
    
    user = User.query.get(user_id)
    if not user or not user.is_active:
        return error_response(message="User not found or inactive", status_code=403)
        
    if role == "owner":
        base_pg_query = PGProperty.query.filter_by(owner_id=user_id, deleted_at=None)
        if pg_id and pg_id != "all":
            pg = base_pg_query.filter_by(id=pg_id).first()
            if not pg:
                return error_response(message="PG not found", status_code=404)
            pg_ids = [pg.id]
            pg_name = pg.name
        else:
            pgs = base_pg_query.all()
            pg_ids = [p.id for p in pgs]
            pg_name = "All Properties" if len(pgs) != 1 else pgs[0].name
    else: # staff
        if not user.pg_id:
            return error_response(message="Access forbidden", status_code=403)
        pg_ids = [user.pg_id]
        pg = PGProperty.query.get(user.pg_id)
        pg_name = pg.name if pg else "Property"
        
    if not pg_ids:
        return success_response(data={"isEmpty": True})

    # 1. Top Metrics
    active_residents = ResidentProfile.query.filter(ResidentProfile.pg_id.in_(pg_ids), ResidentProfile.status == 'active', ResidentProfile.deleted_at == None).count()
    
    rooms_agg = db.session.query(
        func.sum(Room.total_beds).label('total_beds'),
        func.sum(Room.occupied_beds).label('occupied_beds')
    ).filter(Room.pg_id.in_(pg_ids), Room.deleted_at == None).first()
    
    total_beds = rooms_agg.total_beds or 0
    occupied_beds = rooms_agg.occupied_beds or 0
    occupancy_rate = round((occupied_beds / total_beds * 100)) if total_beds > 0 else 0
    
    current_month = datetime.utcnow().month
    current_year = datetime.utcnow().year
    
    pending_rent_agg = db.session.query(func.sum(RentInvoice.total_amount)).filter(
        RentInvoice.pg_id.in_(pg_ids),
        RentInvoice.status.in_(['draft', 'sent', 'overdue']),
        RentInvoice.billing_month == current_month,
        RentInvoice.billing_year == current_year,
        RentInvoice.deleted_at == None
    ).scalar() or 0
    
    open_complaints = MaintenanceRequest.query.filter(
        MaintenanceRequest.pg_id.in_(pg_ids),
        MaintenanceRequest.status.in_(['open', 'in_progress']),
        MaintenanceRequest.deleted_at == None
    ).count()

    # 2. Staff Duty Roster
    staff_records = StaffProfile.query.filter(
        StaffProfile.pg_id.in_(pg_ids), 
        StaffProfile.status == 'active',
        StaffProfile.deleted_at == None
    ).all()
    staff_duty = [{"name": s.name, "role": s.role_title, "status": (s.shift_status or "off").lower()} for s in staff_records]

    # 3. Financial Summary (Current Month)
    rent_summary_agg = db.session.query(
        RentInvoice.status,
        func.sum(RentInvoice.total_amount).label('total')
    ).filter(
        RentInvoice.pg_id.in_(pg_ids),
        RentInvoice.billing_month == current_month,
        RentInvoice.billing_year == current_year,
        RentInvoice.deleted_at == None
    ).group_by(RentInvoice.status).all()
    
    expected_rent = 0
    collected_rent = 0
    pending_rent = 0
    overdue_rent = 0
    
    for status, amount in rent_summary_agg:
        val = float(amount)
        expected_rent += val
        if status == 'paid':
            collected_rent += val
        elif status == 'overdue':
            overdue_rent += val
            pending_rent += val
        elif status in ['draft', 'sent']:
            pending_rent += val
            
    collection_rate = round((collected_rent / expected_rent * 100)) if expected_rent > 0 else 0

    # 4. Maintenance Queue
    maintenance_reqs = MaintenanceRequest.query.filter(
        MaintenanceRequest.pg_id.in_(pg_ids),
        MaintenanceRequest.status.in_(['open', 'in_progress']),
        MaintenanceRequest.deleted_at == None
    ).order_by(MaintenanceRequest.created_at.desc()).limit(5).all()
    
    maintenance_queue = [{
        "id": m.id,
        "title": m.title,
        "category": m.category,
        "priority": m.priority,
        "status": m.status,
        "created_at": m.created_at.isoformat() if m.created_at else None
    } for m in maintenance_reqs]

    # 5. Recent Activity
    activities = ResidentActivityLog.query.filter(
        ResidentActivityLog.pg_id.in_(pg_ids),
        ResidentActivityLog.deleted_at == None
    ).order_by(ResidentActivityLog.created_at.desc()).limit(5).all()
    
    recent_activity = [{
        "id": a.id,
        "title": a.title,
        "description": a.description,
        "type": a.activity_type,
        "created_at": a.created_at.isoformat() if a.created_at else None
    } for a in activities]
    
    # 6. Floor Occupancy
    floor_agg = db.session.query(
        Room.floor,
        func.sum(Room.total_beds).label('total'),
        func.sum(Room.occupied_beds).label('occupied')
    ).filter(Room.pg_id.in_(pg_ids), Room.deleted_at == None).group_by(Room.floor).order_by(Room.floor).all()
    
    floor_occupancy = [{
        "floor": int(f.floor),
        "total": int(f.total or 0),
        "occupied": int(f.occupied or 0),
        "percentage": round((f.occupied / f.total * 100)) if f.total and f.total > 0 else 0
    } for f in floor_agg]

    # 7. Today's Meal Summary
    today = datetime.utcnow().date()
    meals = MealAttendance.query.filter(
        MealAttendance.pg_id.in_(pg_ids),
        MealAttendance.date == today,
        MealAttendance.deleted_at == None
    ).all()
    
    meal_summary = {
        "breakfast": {"expected": 0, "served": 0},
        "lunch": {"expected": 0, "served": 0},
        "dinner": {"expected": 0, "served": 0}
    }
    
    for m in meals:
        if m.meal_type in meal_summary:
            meal_summary[m.meal_type]["expected"] += m.total_expected or 0
            meal_summary[m.meal_type]["served"] += m.total_claimed or 0

    # 8. Live Stocks
    grocery_items = GroceryItem.query.filter(
        GroceryItem.pg_id.in_(pg_ids),
        GroceryItem.deleted_at == None
    ).all()
    
    live_stocks = []
    for g in grocery_items:
        stock_val = float(g.current_stock or 0)
        min_val = float(g.minimum_stock_alert or 0)
        live_stocks.append({
            "name": g.name,
            "stock": stock_val,
            "unit": g.unit,
            "min_stock": min_val,
            "status": "critical" if stock_val <= min_val else ("low" if stock_val <= min_val * 1.5 else "ok")
        })
    # Sort by criticality (difference between stock and min_stock)
    live_stocks = sorted(live_stocks, key=lambda x: (x['stock'] - x['min_stock']))[:5]

    return success_response(data={
        "pgName": pg_name,
        "metrics": {
            "totalResidents": active_residents,
            "occupancyRate": occupancy_rate,
            "pendingRent": float(pending_rent_agg),
            "openComplaints": open_complaints,
            "totalBeds": total_beds,
            "occupiedBeds": occupied_beds
        },
        "staffDuty": staff_duty,
        "financialSummary": {
            "expected": expected_rent,
            "collected": collected_rent,
            "pending": pending_rent,
            "overdue": overdue_rent,
            "collectionRate": collection_rate
        },
        "maintenanceQueue": maintenance_queue,
        "recentActivity": recent_activity,
        "floorOccupancy": floor_occupancy,
        "mealSummary": meal_summary,
        "liveStocks": live_stocks
    })


# ============================================================
# Today's operations board + owner home aggregate + settings
# (industrial rebuild; dashboard-summary above kept for compat)
# ============================================================
from datetime import date as _date

from app.models.audit import AuditLog
from app.models.financials import FinancialSettings, RentPayment
from app.models.food import GuestMealRequest, MealToken
from app.models.resident_experience import PackageLog, PropertySettings  # noqa: F401
from app.models.security import CurfewRequest, GatePass, SosEvent, VisitorLog
from app.models.staff import StaffAttendance, StaffLeave
from app.utils.audit import log_audit
from app.utils.decorators import pg_member_required

OPEN_TICKETS = ["open", "assigned", "in_progress", "on_hold"]
UNPAID = ["draft", "sent", "partially_paid", "overdue"]


def _scope_pg_ids(user, requested):
    """(pg_ids, pg_or_None, error_response). Owner may pass pg_id=all."""
    if user.role == "owner":
        owned = PGProperty.query.filter_by(owner_id=user.id, deleted_at=None).all()
        if requested and requested != "all":
            pg = next((p for p in owned if p.id == requested), None)
            if not pg:
                return None, None, error_response(message="PG not found", status_code=404)
            return [pg.id], pg, None
        if requested == "all":
            return [p.id for p in owned], None, None
        pg = next((p for p in owned if p.id == user.pg_id), owned[0] if owned else None)
        return ([pg.id] if pg else []), pg, None
    if not user.pg_id or (requested and requested not in ("all", user.pg_id)):
        return None, None, error_response(message="Active PG association required", status_code=403)
    pg = PGProperty.query.filter_by(id=user.pg_id, deleted_at=None).first()
    return ([pg.id] if pg else []), pg, None


def _invoice_balance(inv):
    paid = db.session.query(func.coalesce(func.sum(RentPayment.amount_paid), 0)).filter(
        RentPayment.invoice_id == inv.id, RentPayment.deleted_at.is_(None)).scalar() or 0
    return max(0.0, float(inv.total_amount) - float(paid)), float(paid)


@operations_bp.route('/today', methods=['GET'])
@role_required(["owner", "staff"])
def operations_today():
    """GET /api/operations/today?pg_id= — operations board + owner home."""
    user = User.query.get(effective_user_id())
    if not user or not user.is_active:
        return error_response(message="User not found or inactive", status_code=403)
    pg_ids, pg, err = _scope_pg_ids(user, request.args.get('pg_id'))
    if err:
        return err
    today = _date.today()
    if not pg_ids:
        return success_response(data={"isEmpty": True})

    rooms = db.session.query(
        func.coalesce(func.sum(Room.total_beds), 0),
        func.coalesce(func.sum(Room.occupied_beds), 0),
    ).filter(Room.pg_id.in_(pg_ids), Room.deleted_at.is_(None)).one()
    total_beds, occupied = int(rooms[0]), int(rooms[1])
    if total_beds == 0:  # rooms not set up yet: fall back to declared beds
        total_beds = int(db.session.query(func.coalesce(func.sum(PGProperty.total_beds), 0))
                         .filter(PGProperty.id.in_(pg_ids)).scalar() or 0)
    active_residents = ResidentProfile.query.filter(
        ResidentProfile.pg_id.in_(pg_ids), ResidentProfile.status == 'active',
        ResidentProfile.deleted_at.is_(None)).count()

    # This month billed vs collected (payments actually received).
    billed = float(db.session.query(func.coalesce(func.sum(RentInvoice.total_amount), 0)).filter(
        RentInvoice.pg_id.in_(pg_ids), RentInvoice.billing_month == today.month,
        RentInvoice.billing_year == today.year, RentInvoice.deleted_at.is_(None),
        RentInvoice.status.notin_(["cancelled", "waived"])).scalar() or 0)
    collected = float(db.session.query(func.coalesce(func.sum(RentPayment.amount_paid), 0)).filter(
        RentPayment.pg_id.in_(pg_ids), RentPayment.deleted_at.is_(None),
        func.extract('month', RentPayment.payment_date) == today.month,
        func.extract('year', RentPayment.payment_date) == today.year).scalar() or 0)

    tickets = MaintenanceRequest.query.filter(
        MaintenanceRequest.pg_id.in_(pg_ids),
        MaintenanceRequest.status.in_(OPEN_TICKETS),
        MaintenanceRequest.deleted_at.is_(None)).all()
    breached = [t for t in tickets if t.sla_breached()]

    meals = {}
    for meal in ("breakfast", "lunch", "dinner"):
        rows = MealToken.query.filter_by(date=today, meal_type=meal, deleted_at=None).filter(
            MealToken.pg_id.in_(pg_ids)).all()
        meals[meal] = {
            "expected": sum(1 for r in rows if r.status in ("pending", "claimed")),
            "claimed": sum(1 for r in rows if r.status == "claimed"),
            "skipped": sum(1 for r in rows if r.status == "cancelled"),
        }

    unpaid = RentInvoice.query.filter(
        RentInvoice.pg_id.in_(pg_ids), RentInvoice.status.in_(UNPAID),
        RentInvoice.deleted_at.is_(None)).all()
    due_today, overdue = [], []
    for inv in unpaid:
        balance, _ = _invoice_balance(inv)
        if balance <= 0:
            continue
        item = {**inv.to_dict(), "balance": balance}
        profile = ResidentProfile.query.get(inv.resident_id)
        ru = User.query.get(profile.user_id) if profile else None
        item["resident_name"] = ru.name if ru else "Unknown"
        if inv.due_date == today:
            due_today.append(item)
        elif inv.due_date < today:
            overdue.append(item)
    overdue.sort(key=lambda i: i["due_date"])

    visitors_inside = VisitorLog.query.filter(
        VisitorLog.pg_id.in_(pg_ids), VisitorLog.status == "checked_in",
        VisitorLog.deleted_at.is_(None)).count()
    staff_total = StaffProfile.query.filter(
        StaffProfile.pg_id.in_(pg_ids), StaffProfile.status == 'active',
        StaffProfile.deleted_at.is_(None)).count()
    staff_present = StaffAttendance.query.filter(
        StaffAttendance.pg_id.in_(pg_ids), StaffAttendance.attendance_date == today,
        StaffAttendance.status.in_(["present", "half_day"]),
        StaffAttendance.deleted_at.is_(None)).count()
    staff_marked = StaffAttendance.query.filter(
        StaffAttendance.pg_id.in_(pg_ids), StaffAttendance.attendance_date == today,
        StaffAttendance.deleted_at.is_(None)).count()

    approvals = {
        "gate_passes": GatePass.query.filter(
            GatePass.pg_id.in_(pg_ids), GatePass.status == "pending",
            GatePass.deleted_at.is_(None)).count(),
        "curfews": CurfewRequest.query.join(ResidentProfile).filter(
            ResidentProfile.pg_id.in_(pg_ids), CurfewRequest.status == "pending",
            CurfewRequest.deleted_at.is_(None)).count(),
        "guest_meals": GuestMealRequest.query.filter(
            GuestMealRequest.pg_id.in_(pg_ids), GuestMealRequest.status == "pending",
            GuestMealRequest.deleted_at.is_(None)).count(),
        "staff_leave": StaffLeave.query.filter(
            StaffLeave.pg_id.in_(pg_ids), StaffLeave.status == "pending",
            StaffLeave.deleted_at.is_(None)).count(),
        "sos_open": SosEvent.query.filter(
            SosEvent.pg_id.in_(pg_ids), SosEvent.status == "open",
            SosEvent.deleted_at.is_(None)).count(),
        "packages_waiting": PackageLog.query.filter(
            PackageLog.pg_id.in_(pg_ids), PackageLog.status == "received",
            PackageLog.deleted_at.is_(None)).count(),
    }
    activity = (AuditLog.query.filter(AuditLog.pg_id.in_(pg_ids))
                .order_by(AuditLog.created_at.desc()).limit(10).all())

    return success_response(data={
        "pg_name": pg.name if pg else "All Properties",
        "pg_id": pg.id if pg else None,
        "kpis": {
            "occupancy_rate": round(occupied / total_beds * 100) if total_beds else 0,
            "occupied_beds": occupied, "total_beds": total_beds,
            "active_residents": active_residents,
            "billed_this_month": billed, "collected_this_month": collected,
            "open_tickets": len(tickets), "breached_tickets": len(breached),
            "meals_today_expected": sum(m["expected"] for m in meals.values()),
            "meals_today_claimed": sum(m["claimed"] for m in meals.values()),
        },
        "meals": meals,
        "tickets": {"open": len(tickets), "breached": len(breached),
                    "breached_list": [t.to_dict() for t in breached[:5]],
                    "open_list": [t.to_dict() for t in
                                  sorted(tickets, key=lambda t: t.created_at, reverse=True)[:5]]},
        "visitors_inside": visitors_inside,
        "dues": {"due_today_count": len(due_today),
                 "due_today_amount": sum(i["balance"] for i in due_today),
                 "overdue_count": len(overdue),
                 "overdue_amount": sum(i["balance"] for i in overdue),
                 "overdue_list": overdue[:5]},
        "staff": {"present_today": staff_present, "marked_today": staff_marked,
                  "active_total": staff_total},
        "approvals": approvals,
        "recent_activity": [a.to_dict() for a in activity],
    })


# ------------------------------------------------------------ settings
def _settings_payload(pg):
    fin = FinancialSettings.query.filter_by(pg_id=pg.id, deleted_at=None).first()
    prop = PropertySettings.query.filter_by(pg_id=pg.id, deleted_at=None).first()
    trial_days_left = None
    if pg.subscription_end_date:
        trial_days_left = (pg.subscription_end_date.date() - _date.today()).days
    return {
        "property": pg.to_dict(),
        "rules": prop.rules if prop else None,
        "billing": {
            "default_rent_due_day": fin.default_rent_due_day if fin else 5,
            "late_fee_percent": float(fin.late_fee_percent) if fin else 0,
            "tax_percent": float(fin.tax_percent) if fin else 0,
            "owner_upi_id": fin.owner_upi_id if fin else None,
            "owner_upi_name": fin.owner_upi_name if fin else None,
            "grace_days": prop.grace_days if prop else 3,
            "electricity_rate": float(prop.electricity_rate) if prop else 0,
        },
        "meal_cutoffs": {
            "breakfast_cutoff": prop.breakfast_cutoff if prop else "21:00",
            "lunch_cutoff": prop.lunch_cutoff if prop else "09:00",
            "dinner_cutoff": prop.dinner_cutoff if prop else "15:00",
        },
        "subscription": {
            "plan": pg.subscription_plan,
            "start_date": pg.subscription_start_date.isoformat() if pg.subscription_start_date else None,
            "end_date": pg.subscription_end_date.isoformat() if pg.subscription_end_date else None,
            "days_left": trial_days_left,
            "billing_connected": False,
        },
    }


@operations_bp.route('/settings', methods=['GET'])
@pg_member_required
def get_settings():
    user = User.query.get(effective_user_id())
    if not user or not user.is_active:
        return error_response(message="User not found or inactive", status_code=403)
    pg_ids, pg, err = _scope_pg_ids(user, request.args.get('pg_id'))
    if err:
        return err
    if not pg:
        return error_response(message="Select a property first", status_code=400)
    return success_response(data=_settings_payload(pg))


@operations_bp.route('/settings', methods=['PUT'])
@role_required(["owner"])
def update_settings():
    """Owner-only. Writes PG fields, FinancialSettings (same table the
    financials settings API uses) and PropertySettings."""
    user = User.query.get(effective_user_id())
    data = request.get_json() or {}
    pg_ids, pg, err = _scope_pg_ids(user, data.get('pg_id') or request.args.get('pg_id'))
    if err:
        return err
    if not pg:
        return error_response(message="Select a property first", status_code=400)

    prop_in = data.get("property") or {}
    for field in ("name", "address", "city", "pincode"):
        if prop_in.get(field):
            setattr(pg, field, str(prop_in[field]).strip())
    if isinstance(prop_in.get("amenities"), list):
        pg.amenities = [str(a).strip() for a in prop_in["amenities"] if str(a).strip()]

    prop = PropertySettings.query.filter_by(pg_id=pg.id, deleted_at=None).first()
    if not prop:
        prop = PropertySettings(pg_id=pg.id)
        db.session.add(prop)
    if "rules" in data:
        prop.rules = (data.get("rules") or "").strip() or None
    billing = data.get("billing") or {}
    if "grace_days" in billing:
        prop.grace_days = max(0, min(31, int(billing["grace_days"] or 0)))
    if "electricity_rate" in billing:
        prop.electricity_rate = max(0, float(billing["electricity_rate"] or 0))
    cutoffs = data.get("meal_cutoffs") or {}
    for field in ("breakfast_cutoff", "lunch_cutoff", "dinner_cutoff"):
        if cutoffs.get(field):
            value = str(cutoffs[field]).strip()
            try:
                datetime.strptime(value, "%H:%M")
            except ValueError:
                return error_response(message=f"{field} must be HH:MM", status_code=400)
            setattr(prop, field, value)

    fin = FinancialSettings.query.filter_by(pg_id=pg.id, deleted_at=None).first()
    if not fin:
        fin = FinancialSettings(pg_id=pg.id)
        db.session.add(fin)
    if "default_rent_due_day" in billing:
        fin.default_rent_due_day = max(1, min(28, int(billing["default_rent_due_day"] or 5)))
    if "late_fee_percent" in billing:
        fin.late_fee_percent = max(0, float(billing["late_fee_percent"] or 0))
    if "tax_percent" in billing:
        fin.tax_percent = max(0, float(billing["tax_percent"] or 0))
    if "owner_upi_id" in billing:
        fin.owner_upi_id = (billing.get("owner_upi_id") or "").strip() or None
    if "owner_upi_name" in billing:
        fin.owner_upi_name = (billing.get("owner_upi_name") or "").strip() or None

    log_audit(user, "settings.updated", "property", pg.id,
              f"Settings updated for {pg.name}", pg_id=pg.id)
    db.session.commit()
    return success_response(data=_settings_payload(pg), message="Settings saved")

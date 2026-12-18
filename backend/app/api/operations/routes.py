from flask import Blueprint, request
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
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
    user_id = get_jwt_identity()
    claims = get_jwt()
    role = claims.get("role")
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
    staff_duty = [{"name": s.name, "role": s.role_title, "status": s.shift_status.lower()} for s in staff_records]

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
        "created_at": m.created_at.isoformat()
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
        "created_at": a.created_at.isoformat()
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
            meal_summary[m.meal_type]["expected"] += m.total_expected
            meal_summary[m.meal_type]["served"] += m.total_claimed

    # 8. Live Stocks
    grocery_items = GroceryItem.query.filter(
        GroceryItem.pg_id.in_(pg_ids),
        GroceryItem.deleted_at == None
    ).all()
    
    live_stocks = []
    for g in grocery_items:
        stock_val = float(g.current_stock)
        min_val = float(g.minimum_stock_alert)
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

from flask import Blueprint, request
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from sqlalchemy import func
from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.room import Room
from app.models.resident import ResidentProfile
from app.models.financials import RentInvoice, ExpenseRecord
from app.models.maintenance import MaintenanceRequest
from app.utils.responses import success_response, error_response
from app.utils.decorators import role_required
from datetime import datetime, timedelta

analytics_bp = Blueprint('analytics', __name__)

@analytics_bp.route('', methods=['GET'])
@analytics_bp.route('/', methods=['GET'])
@role_required(["owner", "staff"])
def get_analytics():
    """
    GET /api/analytics
    Fetches aggregated analytics for a specific PG or all PGs owned/managed by the user.
    """
    user_id = get_jwt_identity()
    claims = get_jwt()
    role = claims.get("role")
    pg_id = request.args.get('pg_id')
    
    # Fetch current user
    user = User.query.get(user_id)
    if not user or not user.is_active or user.deleted_at is not None:
        return error_response(message="User not found or inactive", status_code=403)
    
    # 1. Scope property query based on role
    if role == "owner":
        base_pg_query = PGProperty.query.filter_by(owner_id=user_id, deleted_at=None)
        if pg_id and pg_id != "all":
            pg = base_pg_query.filter_by(id=pg_id).first()
            if not pg:
                return error_response(message="PG Property not found or access denied", status_code=404)
            pg_ids = [pg.id]
        else:
            pgs = base_pg_query.all()
            pg_ids = [p.id for p in pgs]
    else: # role == "staff"
        if not user.pg_id:
            return error_response(message="Access forbidden: Staff user has no assigned property", status_code=403)
        pg_ids = [user.pg_id]
        
    if not pg_ids:
        # User has no PGs
        return success_response(data={
            "metrics": {
                "totalRooms": 0, "totalBeds": 0, "occupiedBeds": 0, "occupancyRate": 0,
                "maintenanceRooms": 0, "totalResidents": 0, "totalRevenue": 0
            },
            "chartData": [],
            "expensesBreakdown": [],
            "occupancyByRoomType": [],
            "rentStatus": [],
            "maintenanceStatus": []
        })

    # 2. Rooms Aggregation
    rooms_agg = db.session.query(
        func.count(Room.id).label('total_rooms'),
        func.sum(Room.total_beds).label('total_beds'),
        func.sum(Room.occupied_beds).label('occupied_beds')
    ).filter(Room.pg_id.in_(pg_ids), Room.deleted_at == None).first()
    
    maintenance_rooms = db.session.query(func.count(Room.id)).filter(
        Room.pg_id.in_(pg_ids), Room.status == 'maintenance', Room.deleted_at == None
    ).scalar() or 0
    
    total_rooms = rooms_agg.total_rooms or 0
    total_beds = rooms_agg.total_beds or 0
    occupied_beds = rooms_agg.occupied_beds or 0
    occupancy_rate = round((occupied_beds / total_beds * 100)) if total_beds > 0 else 0

    # 3. Residents Aggregation
    total_residents = db.session.query(func.count(ResidentProfile.id)).filter(
        ResidentProfile.pg_id.in_(pg_ids), ResidentProfile.status == 'active', ResidentProfile.deleted_at == None
    ).scalar() or 0

    # 4. Financials Aggregation (Paid Rent Invoices)
    total_revenue = db.session.query(func.sum(RentInvoice.total_amount)).filter(
        RentInvoice.pg_id.in_(pg_ids), RentInvoice.status == 'paid', RentInvoice.deleted_at == None
    ).scalar() or 0
    total_revenue = float(total_revenue) if total_revenue else 0.0

    # 5. Overheads Aggregation
    total_expenses = db.session.query(func.sum(ExpenseRecord.amount)).filter(
        ExpenseRecord.pg_id.in_(pg_ids), ExpenseRecord.deleted_at == None
    ).scalar() or 0
    total_expenses = float(total_expenses) if total_expenses else 0.0

    # 6. Dynamic Monthly Revenue & Expense trends (Last 6 Months)
    current_date = datetime.utcnow()
    months_list = []
    for i in range(5, -1, -1):
        target_month_date = current_date - timedelta(days=30 * i)
        target_month_date = target_month_date.replace(day=1)
        months_list.append((target_month_date.year, target_month_date.month, target_month_date.strftime("%b")))

    chart_data = []
    for year, month, name in months_list:
        rev = db.session.query(func.sum(RentInvoice.total_amount)).filter(
            RentInvoice.pg_id.in_(pg_ids),
            RentInvoice.billing_month == month,
            RentInvoice.billing_year == year,
            RentInvoice.status == 'paid',
            RentInvoice.deleted_at == None
        ).scalar() or 0.0

        start_date = datetime(year, month, 1).date()
        if month == 12:
            end_date = datetime(year + 1, 1, 1).date()
        else:
            end_date = datetime(year, month + 1, 1).date()

        exp = db.session.query(func.sum(ExpenseRecord.amount)).filter(
            ExpenseRecord.pg_id.in_(pg_ids),
            ExpenseRecord.expense_date >= start_date,
            ExpenseRecord.expense_date < end_date,
            ExpenseRecord.deleted_at == None
        ).scalar() or 0.0

        rev_val = float(rev)
        exp_val = float(exp)
        profit_val = max(0.0, rev_val - exp_val)
        chart_data.append({
            "month": name,
            "Revenue": rev_val,
            "Overhead": exp_val,
            "Profit": profit_val
        })

    # 7. Expense Breakdown (All Time or Current Month, doing All Time for better visualization initially if data is sparse)
    expense_breakdown = db.session.query(
        ExpenseRecord.category,
        func.sum(ExpenseRecord.amount).label('total')
    ).filter(
        ExpenseRecord.pg_id.in_(pg_ids),
        ExpenseRecord.deleted_at == None
    ).group_by(ExpenseRecord.category).all()
    expenses_data = [{"name": e.category.capitalize(), "value": float(e.total)} for e in expense_breakdown]

    # 8. Occupancy by Room Type
    room_occupancy = db.session.query(
        Room.room_type,
        func.sum(Room.total_beds).label('total'),
        func.sum(Room.occupied_beds).label('occupied')
    ).filter(
        Room.pg_id.in_(pg_ids),
        Room.deleted_at == None
    ).group_by(Room.room_type).all()
    room_type_data = [{"name": r.room_type.capitalize(), "Total": int(r.total or 0), "Occupied": int(r.occupied or 0)} for r in room_occupancy]

    # 9. Rent Collection Status (Current Month)
    current_month = current_date.month
    current_year = current_date.year
    rent_status = db.session.query(
        RentInvoice.status,
        func.count(RentInvoice.id).label('count')
    ).filter(
        RentInvoice.pg_id.in_(pg_ids),
        RentInvoice.billing_month == current_month,
        RentInvoice.billing_year == current_year,
        RentInvoice.deleted_at == None
    ).group_by(RentInvoice.status).all()
    rent_status_data = [{"name": r.status.capitalize(), "value": int(r.count)} for r in rent_status]

    # 10. Maintenance Request Status
    maintenance_status = db.session.query(
        MaintenanceRequest.status,
        func.count(MaintenanceRequest.id).label('count')
    ).filter(
        MaintenanceRequest.pg_id.in_(pg_ids),
        MaintenanceRequest.deleted_at == None
    ).group_by(MaintenanceRequest.status).all()
    maintenance_status_data = [{"name": m.status.capitalize(), "value": int(m.count)} for m in maintenance_status]

    metrics = {
        "totalRooms": total_rooms,
        "totalBeds": total_beds,
        "occupiedBeds": occupied_beds,
        "occupancyRate": occupancy_rate,
        "maintenanceRooms": maintenance_rooms,
        "totalResidents": total_residents,
        "totalRevenue": total_revenue
    }

    return success_response(
        data={
            "metrics": metrics, 
            "chartData": chart_data,
            "expensesBreakdown": expenses_data,
            "occupancyByRoomType": room_type_data,
            "rentStatus": rent_status_data,
            "maintenanceStatus": maintenance_status_data
        },
        message="Analytics retrieved successfully"
    )

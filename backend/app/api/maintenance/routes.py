import os
import uuid
import datetime
from flask import Blueprint, request
from flask_jwt_extended import jwt_required
from marshmallow import ValidationError
from sqlalchemy import extract, and_, or_, func

from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.room import Room
from app.models.resident import ResidentProfile
from app.models.staff import StaffProfile
from app.models.maintenance import (
    MaintenanceRequest,
    MaintenanceComment,
    MaintenanceStatusLog,
    VendorContact,
    RoomElectricityBill,
    CleaningSchedule,
    WeeklyCleaningSchedule
)
from app.api.maintenance.schemas import (
    MaintenanceRequestSchema,
    CreateRequestSchema,
    UpdateRequestSchema,
    AssignRequestSchema,
    UpdateStatusSchema,
    MaintenanceCommentSchema,
    CreateCommentSchema,
    VendorContactSchema,
    CreateVendorSchema,
    RateRequestSchema
)
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import pg_member_required, role_required
from app.utils.audit import log_audit
from app.utils.context import effective_user_id

maintenance_bp = Blueprint("maintenance", __name__)

def get_current_user_and_pg():
    user_id = effective_user_id()
    user = User.query.get(user_id)
    if not user or user.deleted_at is not None or not user.is_active:
        return None, None
    return user, user.pg_id

CATEGORIES = ("plumbing", "electrical", "carpentry", "cleaning", "appliance",
              "pest_control", "painting", "internet", "security", "other")
PRIORITIES = ("low", "medium", "high", "urgent")


def _enrich(req):
    data = req.to_dict()
    data["resident_name"] = req.resident.name if req.resident else "Unknown"
    data["assigned_staff_name"] = (
        req.assigned_staff.name if req.assigned_staff
        else (f"{req.vendor_name} (vendor)" if req.vendor_name else "Unassigned"))
    data["room"] = req.room.room_number if req.room else None
    return data


def _get_ticket(request_id, pg_id):
    return MaintenanceRequest.query.filter(
        MaintenanceRequest.id == request_id,
        MaintenanceRequest.pg_id == pg_id,
        MaintenanceRequest.deleted_at.is_(None)).first()


# ==========================================
# MAINTENANCE REQUESTS
# ==========================================

@maintenance_bp.route("/requests", methods=["GET"])
@pg_member_required
def get_requests():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    status = request.args.get("status", "").strip()
    priority = request.args.get("priority", "").strip()
    category = request.args.get("category", "").strip()
    assigned_to = request.args.get("assigned_to", "").strip()
    room_id = request.args.get("room_id", "").strip()
    resident_id = request.args.get("resident_id", "").strip()
    search = request.args.get("search", "").strip()
    sort_by = request.args.get("sort_by", "created_at").strip()
    sort_order = request.args.get("sort_order", "desc").strip()

    query = db.session.query(MaintenanceRequest).filter(
        MaintenanceRequest.pg_id == pg_id,
        MaintenanceRequest.deleted_at.is_(None)
    )

    if status and status != "all":
        query = query.filter(MaintenanceRequest.status == status)
    if priority and priority != "all":
        query = query.filter(MaintenanceRequest.priority == priority)
    if category and category != "all":
        query = query.filter(MaintenanceRequest.category == category)
    if assigned_to:
        if assigned_to == "unassigned":
            query = query.filter(MaintenanceRequest.assigned_to.is_(None))
        else:
            query = query.filter(MaintenanceRequest.assigned_to == assigned_to)
    if room_id:
        query = query.filter(MaintenanceRequest.room_id == room_id)
    if resident_id:
        query = query.filter(MaintenanceRequest.resident_id == resident_id)
    
    # Residents can only see their own requests unless they are owner/staff
    if user.role == "resident":
        query = query.filter(MaintenanceRequest.resident_id == user.id)

    if search:
        query = query.filter(or_(
            MaintenanceRequest.title.ilike(f"%{search}%"),
            MaintenanceRequest.description.ilike(f"%{search}%")
        ))

    # Apply sorting
    order_col = getattr(MaintenanceRequest, sort_by, MaintenanceRequest.created_at)
    if sort_order == "asc":
        query = query.order_by(order_col.asc())
    else:
        query = query.order_by(order_col.desc())

    paginated = query.paginate(page=page, per_page=per_page, error_out=False)
    results = []
    
    for req in paginated.items:
        res_user = req.resident
        staff_user = req.assigned_staff
        room_obj = req.room
        
        results.append(_enrich(req))

    return success_response(data={
        "requests": results,
        "total": paginated.total,
        "page": paginated.page,
        "pages": paginated.pages
    }, message="Maintenance requests loaded successfully")


@maintenance_bp.route("/requests", methods=["POST"])
@pg_member_required
def create_request():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = CreateRequestSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    if data["category"] not in CATEGORIES:
        return error_response(message=f"category must be one of {list(CATEGORIES)}", status_code=400)
    if data["priority"] not in PRIORITIES:
        return error_response(message=f"priority must be one of {list(PRIORITIES)}", status_code=400)

    # Owner/staff may file on behalf of a resident in this PG.
    resident_id = user.id
    body = request.get_json() or {}
    if user.role in ("owner", "staff") and body.get("resident_id"):
        target = User.query.filter_by(id=body["resident_id"], pg_id=pg_id, role="resident").first()
        if not target:
            return error_response(message="Resident not found in this PG", status_code=404)
        resident_id = target.id

    # If resident, set room_id automatically from profile
    room_id = data.get("room_id")
    if user.role == "resident" or resident_id != user.id:
        res_profile = ResidentProfile.query.filter(ResidentProfile.user_id == resident_id).first()
        if res_profile and res_profile.room_id:
            room_id = res_profile.room_id

    req = MaintenanceRequest(
        pg_id=pg_id,
        resident_id=resident_id,
        room_id=room_id,
        category=data["category"],
        title=data["title"],
        description=data["description"],
        priority=data["priority"],
        status="open",
        images=data.get("images", [])
    )
    db.session.add(req)
    db.session.flush()

    # Log initial status log
    log = MaintenanceStatusLog(
        request_id=req.id,
        changed_by=user.id,
        old_status="none",
        new_status="open",
        note="Request created"
    )
    db.session.add(log)
    log_audit(user, "ticket_created", "maintenance_request", req.id,
              f"Ticket created: {req.title} ({req.category}, {req.priority} priority)",
              pg_id=pg_id)
    db.session.commit()

    return created_response(data=_enrich(req), message="Maintenance request filed successfully")


@maintenance_bp.route("/requests/<request_id>", methods=["GET"])
@pg_member_required
def get_request_detail(request_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    req = MaintenanceRequest.query.filter(
        MaintenanceRequest.id == request_id,
        MaintenanceRequest.pg_id == pg_id,
        MaintenanceRequest.deleted_at.is_(None)
    ).first()

    if not req:
        return error_response(message="Maintenance request not found", status_code=404)

    # Resident protection
    if user.role == "resident" and req.resident_id != user.id:
        return error_response(message="Access forbidden", status_code=403)

    # Fetch comments, status logs
    comments = req.comments_list.order_by(MaintenanceComment.created_at.asc()).all()
    history = req.status_history.order_by(MaintenanceStatusLog.created_at.desc()).all()

    req_data = req.to_dict()
    req_data["resident_name"] = req.resident.name if req.resident else "Unknown"
    req_data["assigned_staff_name"] = req.assigned_staff.name if req.assigned_staff else "Unassigned"
    req_data["room"] = req.room.room_number if req.room else "—"
    
    req_data["comments"] = []
    for c in comments:
        c_data = c.to_dict()
        c_data["user_name"] = c.user.name if c.user else "System"
        c_data["role"] = c.user.role if c.user else "staff"
        req_data["comments"].append(c_data)

    req_data["history"] = []
    for log in history:
        log_data = log.to_dict()
        log_data["changed_by_name"] = log.operator.name if log.operator else "System"
        req_data["history"].append(log_data)

    return success_response(data=req_data, message="Request details loaded")


@maintenance_bp.route("/requests/<request_id>", methods=["PUT"])
@pg_member_required
def update_request(request_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    req = MaintenanceRequest.query.filter(
        MaintenanceRequest.id == request_id,
        MaintenanceRequest.pg_id == pg_id,
        MaintenanceRequest.deleted_at.is_(None)
    ).first()

    if not req:
        return error_response(message="Request not found", status_code=404)

    if user.role == "resident":
        if req.resident_id != user.id:
            return error_response(message="Forbidden", status_code=403)
        if req.status != "open":
            return error_response(message="Cannot edit request after assignment or resolution", status_code=400)

    schema = UpdateRequestSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    for field in ["title", "description", "category", "priority", "images"]:
        if field in data:
            setattr(req, field, data[field])

    db.session.commit()
    return success_response(data=req.to_dict(), message="Request updated successfully")


@maintenance_bp.route("/requests/<request_id>/assign", methods=["POST"])
@role_required(["owner", "staff"])
def assign_request(request_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    req = MaintenanceRequest.query.filter(
        MaintenanceRequest.id == request_id,
        MaintenanceRequest.pg_id == pg_id,
        MaintenanceRequest.deleted_at.is_(None)
    ).first()

    if not req:
        return error_response(message="Request not found", status_code=404)

    schema = AssignRequestSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    if req.status in ("closed", "cancelled", "resolved"):
        return error_response(message=f"Cannot assign a {req.status} ticket", status_code=409)
    old_status = req.status
    assignee_label = None
    if data.get("vendor_id"):
        vendor = VendorContact.query.filter_by(id=data["vendor_id"], pg_id=pg_id).first()
        if not vendor:
            return error_response(message="Vendor not found in this PG", status_code=404)
        req.assigned_to = None
        req.vendor_name = vendor.name
        req.vendor_phone = vendor.phone
        assignee_label = f"{vendor.name} (vendor)"
    elif data.get("assigned_to"):
        assignee = User.query.filter_by(id=data["assigned_to"], pg_id=pg_id).first()
        if not assignee or assignee.role not in ("owner", "staff"):
            return error_response(message="Assignee must be an owner/staff member of this PG", status_code=400)
        req.assigned_to = assignee.id
        req.vendor_name = None
        req.vendor_phone = None
        assignee_label = assignee.name
    else:
        return error_response(message="Provide assigned_to (staff) or vendor_id", status_code=400)
    # Assignment moves Open -> Assigned; later states keep their status.
    if req.status == "open":
        req.status = "assigned"
    if "due_date" in data and data["due_date"]:
        req.due_date = data["due_date"]
    if "estimated_cost" in data and data["estimated_cost"] is not None:
        req.estimated_cost = data["estimated_cost"]
    db.session.add(MaintenanceStatusLog(
        request_id=req.id, changed_by=user.id, old_status=old_status,
        new_status=req.status,
        note=data.get("note") or f"Assigned to {assignee_label}"))
    log_audit(user, "ticket_assigned", "maintenance_request", req.id,
              f"Ticket '{req.title}' assigned to {assignee_label}", pg_id=pg_id)
    db.session.commit()

    return success_response(data=_enrich(req), message="Ticket assigned successfully")


@maintenance_bp.route("/requests/<request_id>/status", methods=["POST"])
@role_required(["owner", "staff"])
def update_request_status(request_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    req = MaintenanceRequest.query.filter(
        MaintenanceRequest.id == request_id,
        MaintenanceRequest.pg_id == pg_id,
        MaintenanceRequest.deleted_at.is_(None)
    ).first()

    if not req:
        return error_response(message="Request not found", status_code=404)

    schema = UpdateStatusSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    new_status = data["new_status"]
    old_status = req.status

    # Strict workflow for every role: Open -> Assigned -> In Progress ->
    # Resolved -> Closed (on_hold/cancelled side exits, terminal states locked).
    allowed = MaintenanceRequest.TRANSITIONS.get(old_status, ())
    if new_status not in allowed:
        return error_response(
            message=(f"Invalid transition from '{old_status}' to '{new_status}'. "
                     f"Allowed next states: {', '.join(allowed) or 'none (terminal)'}"),
            status_code=409)

    req.status = new_status
    if new_status == "resolved":
        req.resolved_at = datetime.datetime.utcnow()
        req.resolved_by = user.id
        for field in ("actual_cost", "vendor_name", "vendor_phone", "resolution_notes"):
            if data.get(field) is not None:
                setattr(req, field, data[field])
    db.session.add(MaintenanceStatusLog(
        request_id=req.id, changed_by=user.id, old_status=old_status,
        new_status=new_status,
        note=data.get("note") or f"Status changed to {new_status}"))
    log_audit(user, "ticket_status_changed", "maintenance_request", req.id,
              f"Ticket '{req.title}' moved {old_status} -> {new_status}", pg_id=pg_id)
    db.session.commit()

    return success_response(data=_enrich(req), message="Status updated successfully")


@maintenance_bp.route("/requests/<request_id>/comments", methods=["POST"])
@pg_member_required
def add_comment(request_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    req = MaintenanceRequest.query.filter(
        MaintenanceRequest.id == request_id,
        MaintenanceRequest.pg_id == pg_id,
        MaintenanceRequest.deleted_at.is_(None)
    ).first()

    if not req:
        return error_response(message="Request not found", status_code=404)
    if user.role == "resident" and req.resident_id != user.id:
        return error_response(message="Access forbidden", status_code=403)

    schema = CreateCommentSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    comment = MaintenanceComment(
        request_id=req.id,
        user_id=user.id,
        comment=data["comment"],
        images=data.get("images", [])
    )
    db.session.add(comment)
    db.session.commit()

    return created_response(data=comment.to_dict(), message="Comment posted successfully")


@maintenance_bp.route("/requests/<request_id>/rate", methods=["POST"])
@pg_member_required
def rate_request(request_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    req = MaintenanceRequest.query.filter(
        MaintenanceRequest.id == request_id,
        MaintenanceRequest.pg_id == pg_id,
        MaintenanceRequest.deleted_at.is_(None)
    ).first()

    if not req:
        return error_response(message="Request not found", status_code=404)

    if req.resident_id != user.id:
        return error_response(message="Only the raising resident can rate their experience", status_code=403)

    schema = RateRequestSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    req.resident_rating = data["rating"]
    req.resident_feedback = data.get("feedback", "")
    db.session.commit()

    return success_response(data=req.to_dict(), message="Rating submitted successfully")


@maintenance_bp.route("/stats", methods=["GET"])
@pg_member_required
def get_stats():
    """Real computed KPIs + category analytics. Residents see only their own."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    q = MaintenanceRequest.query.filter(
        MaintenanceRequest.pg_id == pg_id,
        MaintenanceRequest.deleted_at.is_(None))
    if user.role == "resident":
        q = q.filter(MaintenanceRequest.resident_id == user.id)
    tickets = q.all()
    now = datetime.datetime.utcnow()
    by_status = {}
    for t in tickets:
        by_status[t.status] = by_status.get(t.status, 0) + 1
    breached = [t for t in tickets if t.sla_breached(now) and t.status in MaintenanceRequest.OPEN_STATUSES]
    resolved = [t for t in tickets if t.resolved_at and t.created_at]
    resolution_hours = [(t.resolved_at - t.created_at).total_seconds() / 3600 for t in resolved]
    ratings = [t.resident_rating for t in tickets if t.resident_rating]
    by_category = {}
    for t in tickets:
        entry = by_category.setdefault(t.category, {
            "category": t.category, "count": 0, "open": 0, "_hours": []})
        entry["count"] += 1
        if t.status in MaintenanceRequest.OPEN_STATUSES:
            entry["open"] += 1
        if t.resolved_at and t.created_at:
            entry["_hours"].append((t.resolved_at - t.created_at).total_seconds() / 3600)
    category_analytics = []
    for entry in sorted(by_category.values(), key=lambda e: -e["count"]):
        hours = entry.pop("_hours")
        entry["avg_resolution_hours"] = round(sum(hours) / len(hours), 1) if hours else None
        entry["resolved"] = len(hours)
        category_analytics.append(entry)
    by_priority = {}
    for t in tickets:
        by_priority[t.priority] = by_priority.get(t.priority, 0) + 1
    return success_response(data={
        "total": len(tickets),
        "open_count": by_status.get("open", 0),
        "assigned_count": by_status.get("assigned", 0),
        "in_progress_count": by_status.get("in_progress", 0),
        "on_hold_count": by_status.get("on_hold", 0),
        "resolved_count": by_status.get("resolved", 0),
        "closed_count": by_status.get("closed", 0),
        "active_count": sum(by_status.get(st, 0) for st in MaintenanceRequest.OPEN_STATUSES),
        "sla_breached_count": len(breached),
        "overdue_count": len(breached),
        "avg_resolution_hours": round(sum(resolution_hours) / len(resolution_hours), 1) if resolution_hours else None,
        "resolved_total": len(resolved),
        "avg_resident_rating": round(sum(ratings) / len(ratings), 1) if ratings else None,
        "by_category": {e["category"]: e["count"] for e in category_analytics},
        "category_analytics": category_analytics,
        "by_priority": by_priority,
        "by_status": by_status,
        "sla_hours": MaintenanceRequest.SLA_HOURS,
    }, message="Stats computed from live tickets")


# ==========================================
# VENDORS
# ==========================================

@maintenance_bp.route("/vendors", methods=["GET"])
@pg_member_required
def get_vendors():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    q = VendorContact.query.filter(
        VendorContact.pg_id == pg_id,
        VendorContact.is_active == True
    )
    specialty = (request.args.get("specialty") or "").strip()
    search = (request.args.get("search") or "").strip()
    if specialty:
        q = q.filter(VendorContact.specialty == specialty)
    if search:
        q = q.filter(or_(VendorContact.name.ilike(f"%{search}%"),
                         VendorContact.phone.ilike(f"%{search}%")))
    vendors = q.order_by(VendorContact.name.asc()).all()

    return success_response(data=[v.to_dict() for v in vendors], message="Vendors loaded successfully")


@maintenance_bp.route("/vendors", methods=["POST"])
@role_required(["owner", "staff"])
def create_vendor():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = CreateVendorSchema()
    try:
        data = schema.load(request.json)
    except ValidationError as err:
        return error_response(message="Validation errors", errors=err.messages, status_code=400)

    vendor = VendorContact(
        pg_id=pg_id,
        name=data["name"],
        phone=data["phone"],
        specialty=data["specialty"],
        address=data.get("address", ""),
        notes=data.get("notes", ""),
        is_active=data.get("is_active", True)
    )
    db.session.add(vendor)
    db.session.flush()
    log_audit(user, "vendor_created", "vendor", vendor.id,
              f"Vendor added: {vendor.name} ({vendor.specialty})", pg_id=pg_id)
    db.session.commit()

    return created_response(data=vendor.to_dict(), message="Vendor contact added successfully")


@maintenance_bp.route("/vendors/<vendor_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_vendor(vendor_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    vendor = VendorContact.query.filter(
        VendorContact.id == vendor_id,
        VendorContact.pg_id == pg_id
    ).first()

    if not vendor:
        return error_response(message="Vendor not found", status_code=404)

    req_data = request.json
    for field in ["name", "phone", "specialty", "address", "notes", "is_active"]:
        if field in req_data:
            setattr(vendor, field, req_data[field])

    db.session.commit()
    return success_response(data=vendor.to_dict(), message="Vendor updated successfully")


@maintenance_bp.route("/vendors/<vendor_id>", methods=["DELETE"])
@role_required(["owner"])
def delete_vendor(vendor_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    vendor = VendorContact.query.filter(
        VendorContact.id == vendor_id,
        VendorContact.pg_id == pg_id
    ).first()

    if not vendor:
        return error_response(message="Vendor not found", status_code=404)

    db.session.delete(vendor)
    db.session.commit()

    return success_response(message="Vendor contact deleted permanently")


# ==========================================
# UTILITY/ELECTRICITY BILLS
# ==========================================

@maintenance_bp.route("/electricity", methods=["GET"])
@pg_member_required
def get_electricity_bills():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    month = request.args.get("month", datetime.datetime.now().month, type=int)
    year = request.args.get("year", datetime.datetime.now().year, type=int)

    # Get all active rooms in this PG
    rooms = Room.query.filter(Room.pg_id == pg_id, Room.deleted_at.is_(None)).all()
    
    # Get any saved electricity bills for this month/year
    bills = {b.room_id: b for b in RoomElectricityBill.query.filter(
        RoomElectricityBill.pg_id == pg_id,
        RoomElectricityBill.billing_month == month,
        RoomElectricityBill.billing_year == year
    ).all()}

    results = []
    total_common_area_bill = 0.0
    
    for room in rooms:
        bill = bills.get(room.id)
        if bill:
            total_common_area_bill = float(bill.common_amount) * len(rooms)  # Estimated total common bill
            results.append({
                "room_id": room.id,
                "room_number": room.room_number,
                "floor": room.floor,
                "room_type": room.room_type,
                "has_bill": True,
                "bill_id": bill.id,
                "previous_reading": float(bill.previous_reading),
                "current_reading": float(bill.current_reading),
                "rate_per_unit": float(bill.rate_per_unit),
                "room_amount": float(bill.room_amount),
                "common_amount": float(bill.common_amount),
                "total_amount": float(bill.total_amount),
                "is_paid": bill.is_paid
            })
        else:
            # Return template with default previous reading from last month's bill
            last_bill = RoomElectricityBill.query.filter(
                RoomElectricityBill.room_id == room.id,
                RoomElectricityBill.pg_id == pg_id
            ).order_by(RoomElectricityBill.billing_year.desc(), RoomElectricityBill.billing_month.desc()).first()
            
            prev_reading = float(last_bill.current_reading) if last_bill else 0.0
            
            results.append({
                "room_id": room.id,
                "room_number": room.room_number,
                "floor": room.floor,
                "room_type": room.room_type,
                "has_bill": False,
                "bill_id": None,
                "previous_reading": prev_reading,
                "current_reading": prev_reading, # default
                "rate_per_unit": 10.0, # default ₹10/unit
                "room_amount": 0.0,
                "common_amount": 0.0,
                "total_amount": 0.0,
                "is_paid": False
            })

    # Sort results by floor and room_number
    results.sort(key=lambda r: (r["floor"], r["room_number"]))

    return success_response(data={
        "month": month,
        "year": year,
        "common_space_bill": total_common_area_bill,
        "rooms": results
    }, message="Electricity bills loaded successfully")


@maintenance_bp.route("/electricity", methods=["POST"])
@role_required(["owner", "staff"])
def save_electricity_bills():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    req_data = request.json
    month = req_data.get("month", datetime.datetime.now().month)
    year = req_data.get("year", datetime.datetime.now().year)
    rooms_readings = req_data.get("rooms", [])

    for r_data in rooms_readings:
        room_id = r_data["room_id"]
        
        # Check if bill exists
        bill = RoomElectricityBill.query.filter(
            RoomElectricityBill.pg_id == pg_id,
            RoomElectricityBill.room_id == room_id,
            RoomElectricityBill.billing_month == month,
            RoomElectricityBill.billing_year == year
        ).first()

        if not bill:
            bill = RoomElectricityBill(
                pg_id=pg_id,
                room_id=room_id,
                billing_month=month,
                billing_year=year
            )
            db.session.add(bill)

        bill.previous_reading = r_data.get("previous_reading", 0.0)
        bill.current_reading = r_data.get("current_reading", 0.0)
        bill.rate_per_unit = r_data.get("rate_per_unit", 10.0)
        bill.room_amount = r_data.get("room_amount", 0.0)
        bill.common_amount = r_data.get("common_amount", 0.0)
        bill.total_amount = r_data.get("total_amount", 0.0)
        bill.is_paid = r_data.get("is_paid", False)

    db.session.commit()
    return success_response(message="Electricity bills saved successfully")


@maintenance_bp.route("/electricity/history/<room_id>", methods=["GET"])
@pg_member_required
def get_room_electricity_history(room_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    history = RoomElectricityBill.query.filter(
        RoomElectricityBill.pg_id == pg_id,
        RoomElectricityBill.room_id == room_id
    ).order_by(RoomElectricityBill.billing_year.desc(), RoomElectricityBill.billing_month.desc()).all()

    results = []
    for bill in history:
        results.append({
            "id": bill.id,
            "billing_month": bill.billing_month,
            "billing_year": bill.billing_year,
            "previous_reading": float(bill.previous_reading),
            "current_reading": float(bill.current_reading),
            "rate_per_unit": float(bill.rate_per_unit),
            "room_amount": float(bill.room_amount),
            "common_amount": float(bill.common_amount),
            "total_amount": float(bill.total_amount),
            "is_paid": bill.is_paid,
            "created_at": bill.created_at.isoformat() if bill.created_at else None
        })

    return success_response(data=results, message="Room electricity history loaded successfully")


# ==========================================
# CLEANING SCHEDULES
# ==========================================

@maintenance_bp.route("/cleaning", methods=["GET"])
@pg_member_required
def get_cleaning_schedules():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    query = db.session.query(CleaningSchedule).filter(CleaningSchedule.pg_id == pg_id)

    status = request.args.get("status", "").strip()
    if status and status != "all":
        query = query.filter(CleaningSchedule.status == status)

    room_id = request.args.get("room_id", "").strip()
    if room_id:
        query = query.filter(CleaningSchedule.room_id == room_id)

    # Apply sorting by date
    query = query.order_by(CleaningSchedule.scheduled_date.asc())

    tasks = query.all()
    results = []
    for task in tasks:
        t_data = task.to_dict()
        t_data["room_number"] = task.room.room_number if task.room else None
        
        cleaner_name = "Unassigned"
        if task.assigned_staff_id:
            staff_profile = StaffProfile.query.get(task.assigned_staff_id)
            if staff_profile:
                cleaner_name = staff_profile.name
            else:
                staff_user = User.query.get(task.assigned_staff_id)
                if staff_user:
                    cleaner_name = staff_user.name
                else:
                    vendor = VendorContact.query.get(task.assigned_staff_id)
                    if vendor:
                        cleaner_name = f"{vendor.name} (Vendor)"
        t_data["staff_name"] = cleaner_name
        results.append(t_data)

    return success_response(data=results, message="Cleaning schedule loaded successfully")


@maintenance_bp.route("/cleaning", methods=["POST"])
@role_required(["owner", "staff"])
def create_cleaning_task():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    req_data = request.json
    scheduled_date_str = req_data.get("scheduled_date")
    try:
        scheduled_date = datetime.datetime.strptime(scheduled_date_str, "%Y-%m-%d").date()
    except Exception:
        scheduled_date = datetime.date.today()

    task = CleaningSchedule(
        pg_id=pg_id,
        room_id=req_data.get("room_id"),
        common_area=req_data.get("common_area"),
        assigned_staff_id=req_data.get("assigned_staff_id"),
        scheduled_date=scheduled_date,
        time_slot=req_data.get("time_slot", "Morning (9AM-12PM)"),
        priority=req_data.get("priority", "medium"),
        status="scheduled"
    )
    db.session.add(task)
    db.session.commit()

    return created_response(data=task.to_dict(), message="Cleaning task scheduled successfully")


@maintenance_bp.route("/cleaning/<task_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_cleaning_task(task_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    task = CleaningSchedule.query.filter(
        CleaningSchedule.id == task_id,
        CleaningSchedule.pg_id == pg_id
    ).first()

    if not task:
        return error_response(message="Cleaning task not found", status_code=404)

    req_data = request.json
    for field in ["status", "priority", "time_slot", "assigned_staff_id"]:
        if field in req_data:
            setattr(task, field, req_data[field])

    if "scheduled_date" in req_data:
        try:
            task.scheduled_date = datetime.datetime.strptime(req_data["scheduled_date"], "%Y-%m-%d").date()
        except Exception:
            pass

    db.session.commit()
    return success_response(data=task.to_dict(), message="Cleaning task updated successfully")


@maintenance_bp.route("/cleaning/<task_id>", methods=["DELETE"])
@role_required(["owner", "staff"])
def delete_cleaning_task(task_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    task = CleaningSchedule.query.filter(
        CleaningSchedule.id == task_id,
        CleaningSchedule.pg_id == pg_id
    ).first()

    if not task:
        return error_response(message="Cleaning task not found", status_code=404)

    db.session.delete(task)
    db.session.commit()

    return success_response(message="Cleaning task deleted successfully")


@maintenance_bp.route("/cleaning/weekly", methods=["GET"])
@pg_member_required
def get_weekly_cleaning_schedules():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schedules = WeeklyCleaningSchedule.query.filter(WeeklyCleaningSchedule.pg_id == pg_id).all()
    results = []
    for s in schedules:
        s_data = s.to_dict()
        
        cleaner_name = "Unassigned"
        if s.assigned_staff_id:
            staff_profile = StaffProfile.query.get(s.assigned_staff_id)
            if staff_profile:
                cleaner_name = staff_profile.name
            else:
                staff_user = User.query.get(s.assigned_staff_id)
                if staff_user:
                    cleaner_name = staff_user.name
                else:
                    vendor = VendorContact.query.get(s.assigned_staff_id)
                    if vendor:
                        cleaner_name = f"{vendor.name} (Vendor)"
        s_data["staff_name"] = cleaner_name
        results.append(s_data)

    return success_response(data=results, message="Weekly floor cleaning schedules loaded successfully")


@maintenance_bp.route("/cleaning/weekly", methods=["POST"])
@role_required(["owner", "staff"])
def create_weekly_cleaning_schedule():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    req_data = request.json
    floor = req_data.get("floor")
    days_of_week = req_data.get("days_of_week", "")
    assigned_staff_id = req_data.get("assigned_staff_id")
    time_slot = req_data.get("time_slot", "Morning (9AM-12PM)")

    if floor is None or not days_of_week:
        return error_response(message="Floor and Days of week are required", status_code=400)

    schedule = WeeklyCleaningSchedule(
        pg_id=pg_id,
        floor=int(floor),
        days_of_week=days_of_week,
        assigned_staff_id=assigned_staff_id or None,
        time_slot=time_slot
    )
    db.session.add(schedule)
    db.session.commit()

    # Automatically generate individual tasks for the upcoming 14 days
    try:
        days_list = [d.strip() for d in days_of_week.split(",") if d.strip()]
        today = datetime.date.today()
        
        for i in range(14):
            day_date = today + datetime.timedelta(days=i)
            day_name = day_date.strftime("%A")
            if day_name in days_list:
                common_area_label = f"Floor {floor} Common Area"
                existing = CleaningSchedule.query.filter(
                    CleaningSchedule.pg_id == pg_id,
                    CleaningSchedule.common_area == common_area_label,
                    CleaningSchedule.scheduled_date == day_date,
                    CleaningSchedule.time_slot == time_slot
                ).first()
                
                if not existing:
                    task = CleaningSchedule(
                        pg_id=pg_id,
                        common_area=common_area_label,
                        assigned_staff_id=assigned_staff_id or None,
                        scheduled_date=day_date,
                        time_slot=time_slot,
                        priority="medium",
                        status="scheduled"
                    )
                    db.session.add(task)
        db.session.commit()
    except Exception as e:
        print(f"Error auto-populating tasks: {e}")

    return created_response(data=schedule.to_dict(), message="Weekly cleaning schedule created successfully")


@maintenance_bp.route("/cleaning/weekly/<schedule_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_weekly_cleaning_schedule(schedule_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schedule = WeeklyCleaningSchedule.query.filter(
        WeeklyCleaningSchedule.id == schedule_id,
        WeeklyCleaningSchedule.pg_id == pg_id
    ).first()

    if not schedule:
        return error_response(message="Weekly schedule not found", status_code=404)

    req_data = request.json
    if "floor" in req_data:
        schedule.floor = int(req_data["floor"])
    if "days_of_week" in req_data:
        schedule.days_of_week = req_data["days_of_week"]
    if "assigned_staff_id" in req_data:
        schedule.assigned_staff_id = req_data["assigned_staff_id"] or None
    if "time_slot" in req_data:
        schedule.time_slot = req_data["time_slot"]

    db.session.commit()
    return success_response(data=schedule.to_dict(), message="Weekly schedule updated successfully")


@maintenance_bp.route("/cleaning/weekly/<schedule_id>", methods=["DELETE"])
@role_required(["owner", "staff"])
def delete_weekly_cleaning_schedule(schedule_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schedule = WeeklyCleaningSchedule.query.filter(
        WeeklyCleaningSchedule.id == schedule_id,
        WeeklyCleaningSchedule.pg_id == pg_id
    ).first()

    if not schedule:
        return error_response(message="Weekly schedule not found", status_code=404)

    db.session.delete(schedule)
    db.session.commit()
    return success_response(message="Weekly cleaning schedule deleted successfully")


# ==========================================
# ASSIGNEE PICKER + BULK ACTIONS (industrial rebuild)
# ==========================================

@maintenance_bp.route("/assignees", methods=["GET"])
@role_required(["owner", "staff"])
def list_assignees():
    """Staff/owner users + active vendors available for assignment."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    staff = User.query.filter(
        User.pg_id == pg_id, User.role.in_(("owner", "staff")),
        User.deleted_at.is_(None), User.is_active == True).all()
    vendors = VendorContact.query.filter_by(pg_id=pg_id, is_active=True) \
        .order_by(VendorContact.name.asc()).all()
    return success_response(data={
        "staff": [{"id": u.id, "name": u.name, "role": u.role} for u in staff],
        "vendors": [v.to_dict() for v in vendors],
    }, message="Assignees loaded")


@maintenance_bp.route("/requests/bulk", methods=["POST"])
@role_required(["owner", "staff"])
def bulk_ticket_action():
    """Bulk assign or bulk status change. Each ticket is validated against
    the state machine; invalid ones are reported, not silently applied.
    Body: {ids: [...], action: 'assign'|'status', assigned_to?, vendor_id?, new_status?, note?}"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    body = request.get_json() or {}
    ids = body.get("ids") or []
    action = (body.get("action") or "").strip().lower()
    if not isinstance(ids, list) or not ids:
        return error_response(message="ids list is required", status_code=400)
    if action not in ("assign", "status"):
        return error_response(message="action must be 'assign' or 'status'", status_code=400)

    assignee = vendor = None
    if action == "assign":
        if body.get("vendor_id"):
            vendor = VendorContact.query.filter_by(id=body["vendor_id"], pg_id=pg_id).first()
            if not vendor:
                return error_response(message="Vendor not found in this PG", status_code=404)
        elif body.get("assigned_to"):
            assignee = User.query.filter_by(id=body["assigned_to"], pg_id=pg_id).first()
            if not assignee or assignee.role not in ("owner", "staff"):
                return error_response(message="Assignee must be an owner/staff member of this PG", status_code=400)
        else:
            return error_response(message="Provide assigned_to (staff) or vendor_id", status_code=400)
    new_status = (body.get("new_status") or "").strip().lower()
    if action == "status" and not new_status:
        return error_response(message="new_status is required", status_code=400)

    updated, skipped = [], []
    for ticket_id in ids[:200]:
        req = _get_ticket(ticket_id, pg_id)
        if not req:
            skipped.append({"id": ticket_id, "reason": "not found"})
            continue
        old_status = req.status
        if action == "assign":
            if req.status in ("closed", "cancelled", "resolved"):
                skipped.append({"id": ticket_id, "reason": f"cannot assign a {req.status} ticket"})
                continue
            if vendor:
                req.assigned_to = None
                req.vendor_name, req.vendor_phone = vendor.name, vendor.phone
                label = f"{vendor.name} (vendor)"
            else:
                req.assigned_to = assignee.id
                req.vendor_name = req.vendor_phone = None
                label = assignee.name
            if req.status == "open":
                req.status = "assigned"
            note = body.get("note") or f"Bulk assigned to {label}"
            audit_action, desc = "ticket_assigned", f"Ticket '{req.title}' assigned to {label} (bulk)"
        else:
            allowed = MaintenanceRequest.TRANSITIONS.get(old_status, ())
            if new_status not in allowed:
                skipped.append({"id": ticket_id,
                                "reason": f"invalid transition {old_status} -> {new_status}"})
                continue
            req.status = new_status
            if new_status == "resolved":
                req.resolved_at = datetime.datetime.utcnow()
                req.resolved_by = user.id
            note = body.get("note") or f"Bulk status change to {new_status}"
            audit_action = "ticket_status_changed"
            desc = f"Ticket '{req.title}' moved {old_status} -> {new_status} (bulk)"
        db.session.add(MaintenanceStatusLog(
            request_id=req.id, changed_by=user.id, old_status=old_status,
            new_status=req.status, note=note))
        log_audit(user, audit_action, "maintenance_request", req.id, desc, pg_id=pg_id)
        updated.append(req.id)
    db.session.commit()
    return success_response(data={"updated": updated, "skipped": skipped},
                            message=f"{len(updated)} ticket(s) updated, {len(skipped)} skipped")

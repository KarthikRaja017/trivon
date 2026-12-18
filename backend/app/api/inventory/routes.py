from flask import Blueprint, request
from flask_jwt_extended import jwt_required
from marshmallow import ValidationError
from datetime import datetime, date

from app.extensions import db
from app.models.user import User
from app.models.room import Room
from app.models.inventory import InventoryItem, InventoryAllocation, ProcurementRequest, InventoryDocument, StockLedgerEntry
from app.api.inventory.schemas import (
    CreateInventoryItemSchema,
    UpdateInventoryItemSchema,
    CreateInventoryAllocationSchema,
    CreateProcurementRequestSchema
)
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import pg_member_required, role_required
from app.utils.storage import upload_file_to_supabase, delete_file_from_supabase
from app.utils.audit import log_audit
from app.utils.context import effective_user_id

inventory_bp = Blueprint("inventory", __name__)

# Helper to load current user and verify active status
def get_current_user_and_pg():
    user_id = effective_user_id()
    user = User.query.get(user_id)
    if not user or user.deleted_at is not None or not user.is_active:
        return None, None
    return user, user.pg_id

@inventory_bp.route("/status", methods=["GET"])
def status():
    return success_response(
        data={"module": "Inventory & Asset Management", "status": "operational"},
        message="Inventory API is fully loaded and operational"
    )

# ==========================================
# ASSET CATALOG ENDPOINTS
# ==========================================

@inventory_bp.route("/items", methods=["GET"])
@role_required(["owner", "staff"])
def get_items():
    """
    GET /api/inventory/items
    Retrieves all active inventory items in the PG property, with search and filtering.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()
    status = request.args.get("status", "").strip()
    item_type = request.args.get("item_type", "").strip()

    query = InventoryItem.query.filter(
        InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)
    )

    if search:
        query = query.filter(InventoryItem.name.ilike(f"%{search}%"))

    if category and category != "all":
        query = query.filter(InventoryItem.category == category)
    if item_type and item_type != "all":
        query = query.filter(InventoryItem.item_type == item_type)

    items = query.all()
    serialized = []
    
    for item in items:
        data = item.to_dict()
        active = item.allocations.filter(InventoryAllocation.status == "active",
                                         InventoryAllocation.deleted_at.is_(None)).all()
        data["allocations"] = [a.to_dict() for a in active]
        data["allocated_rooms"] = sorted({a.to_dict()["room_number"] for a in active})
        data["stock_value"] = item.total_quantity * (item.unit_price or 0)
        # Filter status if requested (status is computed on model)
        if status and status != "all" and data["status"] != status:
            continue
        serialized.append(data)

    return success_response(data=serialized, message="Inventory items retrieved successfully")


@inventory_bp.route("/items", methods=["POST"])
@role_required(["owner", "staff"])
def add_item():
    """
    POST /api/inventory/items
    Adds a new inventory item to the property.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = CreateInventoryItemSchema()
    try:
        payload = schema.load(request.json or {})
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    # Check for duplicate item name in property
    existing = InventoryItem.query.filter(
        InventoryItem.pg_id == pg_id,
        InventoryItem.name.ilike(payload["name"]),
        InventoryItem.deleted_at.is_(None)
    ).first()

    if existing:
        return error_response(message=f"An asset named '{payload['name']}' already exists.", status_code=400)

    new_item = InventoryItem(
        pg_id=pg_id,
        name=payload["name"],
        category=payload["category"],
        total_quantity=payload["total_quantity"],
        in_use_quantity=0,
        maintenance_quantity=0,
        location=payload.get("location"),
        unit_price=payload.get("unit_price", 0),
        min_threshold=payload.get("min_threshold", 5),
        item_type=payload.get("item_type") or "asset",
        asset_tag=payload.get("asset_tag"),
        condition=payload.get("condition") or "good",
        unit=payload.get("unit") or "pcs"
    )

    db.session.add(new_item)
    db.session.flush()
    log_audit(user, "inventory_item_created", "inventory_item", new_item.id,
              f"Added {new_item.item_type} '{new_item.name}' (qty {new_item.total_quantity})", pg_id=pg_id)
    db.session.commit()

    return created_response(data=new_item.to_dict(), message="Inventory item onboarded successfully")


@inventory_bp.route("/items/<string:item_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_item(item_id):
    """
    PUT /api/inventory/items/<item_id>
    Modifies inventory item specifications.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    item = InventoryItem.query.filter(
        InventoryItem.id == item_id,
        InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)
    ).first()

    if not item:
        return error_response(message="Inventory item not found", status_code=404)

    schema = UpdateInventoryItemSchema()
    try:
        payload = schema.load(request.json or {})
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    if "name" in payload:
        # Check name uniqueness
        existing = InventoryItem.query.filter(
            InventoryItem.pg_id == pg_id,
            InventoryItem.name.ilike(payload["name"]),
            InventoryItem.id != item_id,
            InventoryItem.deleted_at.is_(None)
        ).first()
        if existing:
            return error_response(message=f"Another asset named '{payload['name']}' already exists.", status_code=400)
        item.name = payload["name"]

    if "category" in payload:
        item.category = payload["category"]
    
    if "total_quantity" in payload:
        # Ensure new total quantity is not less than currently allocated + maintenance
        min_allowed = item.in_use_quantity + item.maintenance_quantity
        if payload["total_quantity"] < min_allowed:
            return error_response(
                message=f"Total quantity cannot be reduced below active items: {min_allowed} (in-use: {item.in_use_quantity}, maintenance: {item.maintenance_quantity})",
                status_code=400
            )
        item.total_quantity = payload["total_quantity"]

    if "location" in payload:
        item.location = payload["location"]
    if "unit_price" in payload:
        item.unit_price = payload["unit_price"]
    if "min_threshold" in payload:
        item.min_threshold = payload["min_threshold"]
    for f in ("item_type", "asset_tag", "condition", "unit"):
        if f in payload and payload[f] is not None:
            setattr(item, f, payload[f])

    db.session.commit()
    return success_response(data=item.to_dict(), message="Inventory item updated successfully")


@inventory_bp.route("/items/<string:item_id>", methods=["DELETE"])
@role_required(["owner", "staff"])
def delete_item(item_id):
    """
    DELETE /api/inventory/items/<item_id>
    Soft deletes an asset. Blocks deletion if any items are actively allocated or in maintenance.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    item = InventoryItem.query.filter(
        InventoryItem.id == item_id,
        InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)
    ).first()

    if not item:
        return error_response(message="Inventory item not found", status_code=404)

    if item.in_use_quantity > 0:
        return error_response(
            message="Cannot delete inventory item: Some units are actively allocated to rooms. Deallocate them first.",
            status_code=400
        )

    if item.maintenance_quantity > 0:
        return error_response(
            message="Cannot delete inventory item: Some units are currently in maintenance. Resolve their repairs first.",
            status_code=400
        )

    item.soft_delete()
    return success_response(message="Inventory item deleted successfully")


# ==========================================
# ALLOCATION ENDPOINTS
# ==========================================

@inventory_bp.route("/allocations", methods=["GET"])
@role_required(["owner", "staff"])
def get_allocations():
    """
    GET /api/inventory/allocations
    Retrieves all active inventory allocations in the PG property.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    status_filter = request.args.get("status", "active").strip()
    query = InventoryAllocation.query.join(InventoryItem).filter(
        InventoryItem.pg_id == pg_id,
        InventoryAllocation.deleted_at.is_(None)
    )
    if status_filter and status_filter != "all":
        query = query.filter(InventoryAllocation.status == status_filter)
    allocations = query.order_by(InventoryAllocation.created_at.desc()).all()

    return success_response(data=[alloc.to_dict() for alloc in allocations], message="Allocations retrieved successfully")


@inventory_bp.route("/allocate", methods=["POST"])
@role_required(["owner", "staff"])
def allocate_item():
    """
    POST /api/inventory/allocate
    Allocates stock quantity of an asset to a room or common space.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = CreateInventoryAllocationSchema()
    try:
        payload = schema.load(request.json or {})
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    # 1. Fetch Item
    item = InventoryItem.query.filter(
        InventoryItem.id == payload["inventory_item_id"],
        InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)
    ).first()

    if not item:
        return error_response(message="Inventory item not found", status_code=404)

    # 2. Check stock availability
    if payload["quantity"] > item.available_quantity:
        return error_response(
            message=f"Insufficient stock. Available: {item.available_quantity}, Requested: {payload['quantity']}",
            status_code=400
        )

    # 3. Check Room association if provided
    room_id = payload.get("room_id")
    if room_id:
        room = Room.query.filter(Room.id == room_id, Room.pg_id == pg_id, Room.deleted_at.is_(None)).first()
        if not room:
            return error_response(message="Room not found in this property", status_code=404)

    # 4. Check if allocation already exists for this item + room combination
    existing_alloc = InventoryAllocation.query.filter(
        InventoryAllocation.inventory_item_id == item.id,
        InventoryAllocation.room_id == room_id,
        InventoryAllocation.status == "active",
        InventoryAllocation.deleted_at.is_(None)
    ).first()

    if existing_alloc:
        existing_alloc.quantity += payload["quantity"]
        if payload.get("notes"):
            existing_alloc.notes = payload["notes"]
        alloc = existing_alloc
    else:
        alloc = InventoryAllocation(
            inventory_item_id=item.id,
            room_id=room_id,
            quantity=payload["quantity"],
            notes=payload.get("notes"),
            allocated_to=payload.get("allocated_to"),
            status="active"
        )
        db.session.add(alloc)

    if payload.get("allocated_to"):
        alloc.allocated_to = payload["allocated_to"]
    # 5. Increment item in_use_quantity
    item.in_use_quantity += payload["quantity"]
    db.session.flush()
    log_audit(user, "asset_allocated", "inventory_item", item.id,
              f"Allocated {payload['quantity']} × {item.name} to {alloc.to_dict()['room_number']}"
              + (f" ({alloc.allocated_to})" if alloc.allocated_to else ""), pg_id=pg_id)
    db.session.commit()
    return success_response(data=alloc.to_dict(), message="Assets allocated successfully")


@inventory_bp.route("/deallocate", methods=["POST"])
@role_required(["owner", "staff"])
def deallocate_item():
    """
    POST /api/inventory/deallocate
    Deallocates stock quantity of an asset returning it to storage.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = CreateInventoryAllocationSchema()
    try:
        payload = schema.load(request.json or {})
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    # 1. Fetch Allocation
    alloc = InventoryAllocation.query.filter(
        InventoryAllocation.inventory_item_id == payload["inventory_item_id"],
        InventoryAllocation.room_id == payload.get("room_id"),
        InventoryAllocation.status == "active",
        InventoryAllocation.deleted_at.is_(None)
    ).first()

    if not alloc:
        return error_response(message="No such allocation found", status_code=404)

    # 2. Check deallocation capacity
    if payload["quantity"] > alloc.quantity:
        return error_response(
            message=f"Cannot deallocate {payload['quantity']} items. Only {alloc.quantity} are currently allocated.",
            status_code=400
        )

    # 3. Retrieve Inventory Item
    item = InventoryItem.query.get(payload["inventory_item_id"])

    # 4. Decrease allocation, keep a returned-history row
    room_label = alloc.to_dict()["room_number"]
    if payload["quantity"] == alloc.quantity:
        alloc.status = "returned"
        alloc.returned_at = datetime.utcnow()
    else:
        alloc.quantity -= payload["quantity"]
        db.session.add(InventoryAllocation(
            inventory_item_id=item.id, room_id=alloc.room_id,
            quantity=payload["quantity"], notes=payload.get("notes"),
            allocated_to=alloc.allocated_to, status="returned",
            returned_at=datetime.utcnow()))
    item.in_use_quantity -= payload["quantity"]
    log_audit(user, "asset_returned", "inventory_item", item.id,
              f"Returned {payload['quantity']} × {item.name} from {room_label}", pg_id=pg_id)
    db.session.commit()
    return success_response(message="Assets successfully deallocated back to storage")


# ==========================================
# DAMAGE & REPAIR ENDPOINTS
# ==========================================

@inventory_bp.route("/damage", methods=["POST"])
@role_required(["owner", "staff"])
def log_damage():
    """
    POST /api/inventory/damage
    Logs asset quantity as damaged / under maintenance.
    Supports logging damage either from a specific Room (decreases its allocation) or from general Storage.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = CreateInventoryAllocationSchema()  # Reuse allocation schema for damage logistics
    try:
        payload = schema.load(request.json or {})
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    item = InventoryItem.query.filter(
        InventoryItem.id == payload["inventory_item_id"],
        InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)
    ).first()

    if not item:
        return error_response(message="Inventory item not found", status_code=404)

    room_id = payload.get("room_id")
    if room_id:
        # Damage occurring in a room -> decrease room allocation, move quantity to maintenance
        alloc = InventoryAllocation.query.filter(
            InventoryAllocation.inventory_item_id == item.id,
            InventoryAllocation.room_id == room_id,
            InventoryAllocation.status == "active",
            InventoryAllocation.deleted_at.is_(None)
        ).first()

        if not alloc or alloc.quantity < payload["quantity"]:
            return error_response(
                message=f"Insufficient allocated units in room to mark as damaged. Available: {alloc.quantity if alloc else 0}",
                status_code=400
            )

        if payload["quantity"] == alloc.quantity:
            alloc.status = "returned"
            alloc.returned_at = datetime.utcnow()
        else:
            alloc.quantity -= payload["quantity"]
        item.in_use_quantity -= payload["quantity"]
    else:
        # Damage occurring in storage -> validates available quantity
        if payload["quantity"] > item.available_quantity:
            return error_response(
                message=f"Insufficient available units in storage to mark as damaged. Available: {item.available_quantity}",
                status_code=400
            )

    # Increment maintenance quantity
    item.maintenance_quantity += payload["quantity"]
    item.condition = "damaged"
    log_audit(user, "asset_damaged", "inventory_item", item.id,
              f"Damage logged: {payload['quantity']} × {item.name} moved to maintenance"
              + (f" — {payload['notes']}" if payload.get("notes") else ""), pg_id=pg_id)
    db.session.commit()
    return success_response(data=item.to_dict(), message="Damage logged successfully. Stock moved to maintenance.")


@inventory_bp.route("/repair", methods=["POST"])
@role_required(["owner", "staff"])
def complete_repair():
    """
    POST /api/inventory/repair
    Completes repair for a quantity of items, returning them to available storage.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    item_id = request.json.get("inventory_item_id")
    quantity = request.json.get("quantity", 1)

    if not item_id or quantity <= 0:
        return error_response(message="Invalid parameters", status_code=400)

    item = InventoryItem.query.filter(
        InventoryItem.id == item_id,
        InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)
    ).first()

    if not item:
        return error_response(message="Inventory item not found", status_code=404)

    if quantity > item.maintenance_quantity:
        return error_response(
            message=f"Quantity to repair ({quantity}) exceeds currently damaged units ({item.maintenance_quantity}).",
            status_code=400
        )

    # Decrement maintenance, restoring available capacity
    item.maintenance_quantity -= quantity
    if item.maintenance_quantity == 0:
        item.condition = "good"
    log_audit(user, "asset_repaired", "inventory_item", item.id,
              f"Repair completed: {quantity} × {item.name} back in storage", pg_id=pg_id)
    db.session.commit()

    return success_response(data=item.to_dict(), message="Repairs logged. Items returned to available storage.")


@inventory_bp.route("/scrap", methods=["POST"])
@role_required(["owner", "staff"])
def scrap_item():
    """
    POST /api/inventory/scrap
    Discards broken / non-repairable units permanently from inventory.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    item_id = request.json.get("inventory_item_id")
    quantity = request.json.get("quantity", 1)

    if not item_id or quantity <= 0:
        return error_response(message="Invalid parameters", status_code=400)

    item = InventoryItem.query.filter(
        InventoryItem.id == item_id,
        InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)
    ).first()

    if not item:
        return error_response(message="Inventory item not found", status_code=404)

    if quantity > item.maintenance_quantity:
        return error_response(
            message=f"Quantity to scrap ({quantity}) exceeds currently damaged units ({item.maintenance_quantity}).",
            status_code=400
        )

    # Decrement maintenance and decrement total count permanently
    item.maintenance_quantity -= quantity
    item.total_quantity -= quantity
    log_audit(user, "asset_scrapped", "inventory_item", item.id,
              f"Scrapped {quantity} × {item.name}", pg_id=pg_id)
    db.session.commit()

    return success_response(data=item.to_dict(), message="Items scrapped and removed from active inventory registry.")


# ==========================================
# PROCUREMENT & REORDER ENDPOINTS
# ==========================================

@inventory_bp.route("/procurement", methods=["GET"])
@role_required(["owner", "staff"])
def get_procurements():
    """
    GET /api/inventory/procurement
    Retrieves all procurement reorder logs in the property.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    logs = ProcurementRequest.query.join(InventoryItem).filter(
        InventoryItem.pg_id == pg_id,
        ProcurementRequest.deleted_at.is_(None)
    ).order_by(ProcurementRequest.created_at.desc()).all()

    return success_response(data=[log.to_dict() for log in logs], message="Procurement logs retrieved successfully")


@inventory_bp.route("/procurement", methods=["POST"])
@role_required(["owner", "staff"])
def create_procurement():
    """
    POST /api/inventory/procurement
    Creates a new procurement request reorder.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    schema = CreateProcurementRequestSchema()
    try:
        payload = schema.load(request.json or {})
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    # Verify inventory item exists in the property
    item = InventoryItem.query.filter(
        InventoryItem.id == payload["inventory_item_id"],
        InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)
    ).first()

    if not item:
        return error_response(message="Inventory item not found", status_code=404)

    raw = request.json or {}
    expected = None
    if raw.get("expected_date"):
        try:
            expected = date.fromisoformat(str(raw["expected_date"])[:10])
        except ValueError:
            return error_response(message="expected_date must be YYYY-MM-DD", status_code=400)
    req = ProcurementRequest(
        inventory_item_id=item.id,
        quantity=payload["quantity"],
        unit_price=payload["unit_price"],
        status="requested",
        notes=payload.get("notes") or raw.get("notes"),
        vendor_name=(raw.get("vendor_name") or "").strip() or None,
        requested_by=user.id,
        expected_date=expected,
    )

    db.session.add(req)
    db.session.flush()
    log_audit(user, "purchase_requested", "procurement_request", req.id,
              f"Purchase requested: {req.quantity} × {item.name} @ ₹{req.unit_price}", pg_id=pg_id)
    db.session.commit()

    return created_response(data=req.to_dict(), message="Procurement request created successfully")


@inventory_bp.route("/procurement/<string:req_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_procurement_status(req_id):
    """Workflow: requested -> approved -> ordered -> received (adds stock).
    Legacy pending/completed are accepted and normalised."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    payload = request.json or {}
    status = {"pending": "requested", "completed": "received"}.get(
        (payload.get("status") or "").strip(), (payload.get("status") or "").strip())
    notes = payload.get("notes")
    if status not in ["requested", "approved", "ordered", "received", "rejected", "cancelled"]:
        return error_response(message="Invalid status parameter", status_code=400)

    req = ProcurementRequest.query.join(InventoryItem).filter(
        ProcurementRequest.id == req_id,
        InventoryItem.pg_id == pg_id,
        ProcurementRequest.deleted_at.is_(None)
    ).first()
    if not req:
        return error_response(message="Procurement request not found", status_code=404)

    old = {"pending": "requested", "completed": "received"}.get(req.status, req.status)
    allowed = {
        "requested": ["approved", "rejected", "cancelled"],
        "approved": ["ordered", "cancelled"],
        "ordered": ["received", "cancelled"],
        "received": [], "rejected": [], "cancelled": [],
    }
    if status != old and status not in allowed.get(old, []):
        return error_response(
            message=f"Cannot move a purchase from '{old}' to '{status}'", status_code=400)

    req.status = status
    if notes:
        req.notes = notes
    if payload.get("vendor_name"):
        req.vendor_name = str(payload["vendor_name"]).strip()
    item = InventoryItem.query.get(req.inventory_item_id)
    if status == "approved":
        req.approved_by = user.id
    if status == "ordered":
        req.ordered_at = datetime.utcnow()
    if status == "received" and old != "received":
        req.received_at = datetime.utcnow()
        if item:
            item.total_quantity += req.quantity
            db.session.add(StockLedgerEntry(
                pg_id=pg_id, inventory_item_id=item.id, entry_type="purchase_received",
                quantity=req.quantity, reason=f"Purchase received"
                + (f" from {req.vendor_name}" if req.vendor_name else ""),
                unit_cost=req.unit_price, balance_after=item.total_quantity,
                created_by=user.id, created_by_name=user.name))
    log_audit(user, f"purchase_{status}", "procurement_request", req.id,
              f"Purchase for {item.name if item else 'item'} moved {old} → {status}", pg_id=pg_id)
    db.session.commit()
    return success_response(data=req.to_dict(), message=f"Procurement request status updated to '{status}'")


# ==========================================
# SUMMARY / DETAIL / STOCK LEDGER / WASTAGE
# ==========================================

@inventory_bp.route("/summary", methods=["GET"])
@role_required(["owner", "staff"])
def inventory_summary():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    items = InventoryItem.query.filter(InventoryItem.pg_id == pg_id,
                                       InventoryItem.deleted_at.is_(None)).all()
    assets = [i for i in items if (i.item_type or "asset") == "asset"]
    consumables = [i for i in items if i.item_type == "consumable"]
    now = datetime.utcnow()
    wastage = StockLedgerEntry.query.filter(
        StockLedgerEntry.pg_id == pg_id, StockLedgerEntry.entry_type == "wastage",
        StockLedgerEntry.deleted_at.is_(None)).all()
    month_wastage = [w for w in wastage if w.created_at and
                     w.created_at.year == now.year and w.created_at.month == now.month]
    pending_purchases = ProcurementRequest.query.join(InventoryItem).filter(
        InventoryItem.pg_id == pg_id, ProcurementRequest.deleted_at.is_(None),
        ProcurementRequest.status.in_(["requested", "pending", "approved", "ordered"])).count()
    return success_response(data={
        "total_assets": sum(i.total_quantity for i in assets),
        "asset_types": len(assets),
        "in_rooms": sum(i.in_use_quantity for i in assets),
        "in_maintenance": sum(i.maintenance_quantity for i in items),
        "consumable_types": len(consumables),
        "low_stock_items": sum(1 for i in items if i.status in ("low_stock", "out_of_stock")),
        "stock_value": sum(i.total_quantity * (i.unit_price or 0) for i in items),
        "pending_purchases": pending_purchases,
        "wastage_month_cost": sum(w.total_cost for w in month_wastage),
    }, message="Inventory summary retrieved")


@inventory_bp.route("/items/<string:item_id>", methods=["GET"])
@role_required(["owner", "staff"])
def get_item_detail(item_id):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    item = InventoryItem.query.filter(InventoryItem.id == item_id, InventoryItem.pg_id == pg_id,
                                      InventoryItem.deleted_at.is_(None)).first()
    if not item:
        return error_response(message="Inventory item not found", status_code=404)
    data = item.to_dict()
    data["allocations"] = [a.to_dict() for a in item.allocations.filter(
        InventoryAllocation.deleted_at.is_(None))
        .order_by(InventoryAllocation.created_at.desc()).all()]
    data["ledger"] = [e.to_dict() for e in item.stock_ledger.filter(
        StockLedgerEntry.deleted_at.is_(None))
        .order_by(StockLedgerEntry.created_at.desc()).limit(50).all()]
    data["stock_value"] = item.total_quantity * (item.unit_price or 0)
    return success_response(data=data, message="Inventory item retrieved")


def _adjust_stock(user, pg_id, item, entry_type, quantity, reason, unit_cost=None):
    """Apply a signed stock delta + ledger row. Returns error string or None."""
    if quantity == 0:
        return "Quantity must not be zero"
    new_total = item.total_quantity + quantity
    if new_total < item.in_use_quantity + item.maintenance_quantity:
        return (f"Stock cannot go below {item.in_use_quantity + item.maintenance_quantity} "
                f"(in use / maintenance). On hand: {item.total_quantity}")
    item.total_quantity = new_total
    db.session.add(StockLedgerEntry(
        pg_id=pg_id, inventory_item_id=item.id, entry_type=entry_type,
        quantity=quantity, reason=reason,
        unit_cost=item.unit_price if unit_cost is None else unit_cost,
        balance_after=new_total, created_by=user.id, created_by_name=user.name))
    return None


@inventory_bp.route("/items/<string:item_id>/adjust-stock", methods=["POST"])
@role_required(["owner", "staff"])
def adjust_stock(item_id):
    """Stock in/out for consumables with a reason (ledger-backed)."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    item = InventoryItem.query.filter(InventoryItem.id == item_id, InventoryItem.pg_id == pg_id,
                                      InventoryItem.deleted_at.is_(None)).first()
    if not item:
        return error_response(message="Inventory item not found", status_code=404)
    payload = request.json or {}
    direction = (payload.get("direction") or "").strip()  # in | out
    try:
        qty = int(payload.get("quantity") or 0)
    except (TypeError, ValueError):
        return error_response(message="Quantity must be a whole number", status_code=400)
    reason = (payload.get("reason") or "").strip()
    if direction not in ("in", "out") or qty <= 0:
        return error_response(message="Direction (in/out) and a positive quantity are required", status_code=400)
    if not reason:
        return error_response(message="A reason is required for every stock movement", status_code=400)
    delta = qty if direction == "in" else -qty
    err = _adjust_stock(user, pg_id, item, "stock_in" if direction == "in" else "stock_out",
                        delta, reason, payload.get("unit_cost"))
    if err:
        db.session.rollback()
        return error_response(message=err, status_code=400)
    log_audit(user, "stock_adjusted", "inventory_item", item.id,
              f"Stock {direction}: {qty} {item.unit} of {item.name} — {reason} "
              f"(balance {item.total_quantity})", pg_id=pg_id)
    db.session.commit()
    data = item.to_dict()
    data["low_stock"] = item.status in ("low_stock", "out_of_stock")
    return success_response(data=data, message=f"Stock {direction} recorded for {item.name}")


@inventory_bp.route("/stock-ledger", methods=["GET"])
@role_required(["owner", "staff"])
def get_stock_ledger():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    query = StockLedgerEntry.query.filter(StockLedgerEntry.pg_id == pg_id,
                                          StockLedgerEntry.deleted_at.is_(None))
    if request.args.get("item_id"):
        query = query.filter(StockLedgerEntry.inventory_item_id == request.args["item_id"])
    if request.args.get("entry_type"):
        query = query.filter(StockLedgerEntry.entry_type == request.args["entry_type"])
    entries = query.order_by(StockLedgerEntry.created_at.desc()).limit(200).all()
    return success_response(data=[e.to_dict() for e in entries], message="Stock ledger retrieved")


@inventory_bp.route("/wastage", methods=["GET"])
@role_required(["owner", "staff"])
def get_wastage():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    now = datetime.utcnow()
    try:
        month = int(request.args.get("month") or now.month)
        year = int(request.args.get("year") or now.year)
    except ValueError:
        return error_response(message="month/year must be numbers", status_code=400)
    entries = StockLedgerEntry.query.filter(
        StockLedgerEntry.pg_id == pg_id, StockLedgerEntry.entry_type == "wastage",
        StockLedgerEntry.deleted_at.is_(None)).order_by(StockLedgerEntry.created_at.desc()).all()
    month_entries = [e for e in entries if e.created_at and
                     e.created_at.month == month and e.created_at.year == year]
    return success_response(data={
        "entries": [e.to_dict() for e in entries[:200]],
        "month": month, "year": year,
        "month_total_cost": sum(e.total_cost for e in month_entries),
        "month_entries": len(month_entries),
    }, message="Wastage log retrieved")


@inventory_bp.route("/wastage", methods=["POST"])
@role_required(["owner", "staff"])
def log_wastage():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    payload = request.json or {}
    item = InventoryItem.query.filter(
        InventoryItem.id == payload.get("inventory_item_id"), InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)).first()
    if not item:
        return error_response(message="Inventory item not found", status_code=404)
    try:
        qty = int(payload.get("quantity") or 0)
    except (TypeError, ValueError):
        return error_response(message="Quantity must be a whole number", status_code=400)
    reason = (payload.get("reason") or "").strip()
    if qty <= 0 or not reason:
        return error_response(message="Positive quantity and a reason are required", status_code=400)
    err = _adjust_stock(user, pg_id, item, "wastage", -qty, reason, payload.get("unit_cost"))
    if err:
        db.session.rollback()
        return error_response(message=err, status_code=400)
    log_audit(user, "wastage_logged", "inventory_item", item.id,
              f"Wastage: {qty} {item.unit} of {item.name} — {reason}", pg_id=pg_id)
    db.session.commit()
    return created_response(data=item.to_dict(), message="Wastage logged and stock reduced")


# ==========================================
# DOCUMENT UPLOADS & MANAGEMENT
# ==========================================

@inventory_bp.route("/items/<string:item_id>/documents", methods=["POST"])
@role_required(["owner", "staff"])
def upload_item_document(item_id):
    """
    POST /api/inventory/items/<item_id>/documents
    Uploads a document (invoice, warranty, manual) to Supabase for an inventory item.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    item = InventoryItem.query.filter(
        InventoryItem.id == item_id,
        InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)
    ).first()

    if not item:
        return error_response(message="Inventory item not found", status_code=404)

    if "file" not in request.files:
        return error_response(message="No file uploaded", status_code=400)

    file = request.files["file"]
    doc_type = request.form.get("document_type", "invoice")
    notes = request.form.get("notes", "")

    if file.filename == "":
        return error_response(message="Empty filename", status_code=400)

    try:
        import os
        # Determine size
        file.seek(0, os.SEEK_END)
        file_size = file.tell()
        file.seek(0)

        mime = file.mimetype or "application/octet-stream"

        # Upload to Supabase bucket -> inventory/{item_id}/filename
        folder_path = f"inventory/{item_id}"
        public_url = upload_file_to_supabase(file, folder_path)

        # Database record
        new_doc = InventoryDocument(
            inventory_item_id=item.id,
            document_type=doc_type,
            file_path=public_url,
            file_name=file.filename,
            file_size=file_size,
            mime_type=mime,
            notes=notes
        )
        db.session.add(new_doc)
        db.session.commit()

        return success_response(data=new_doc.to_dict(), message="Document uploaded successfully", status_code=201)

    except Exception as e:
        return error_response(message=f"File saving failed: {str(e)}", status_code=500)


@inventory_bp.route("/items/<string:item_id>/documents/<string:doc_id>", methods=["DELETE"])
@role_required(["owner", "staff"])
def delete_item_document(item_id, doc_id):
    """
    DELETE /api/inventory/items/<item_id>/documents/<doc_id>
    Deletes an uploaded document from Supabase and database.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    item = InventoryItem.query.filter(
        InventoryItem.id == item_id,
        InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)
    ).first()

    if not item:
        return error_response(message="Inventory item not found", status_code=404)

    doc = InventoryDocument.query.filter(
        InventoryDocument.id == doc_id,
        InventoryDocument.inventory_item_id == item_id,
        InventoryDocument.deleted_at.is_(None)
    ).first()

    if not doc:
        return error_response(message="Document not found", status_code=404)

    try:
        # Delete from Supabase
        delete_file_from_supabase(doc.file_path)

        # Soft delete
        doc.soft_delete()
        
        return success_response(message="Document deleted successfully")
    except Exception as e:
        return error_response(message=f"Failed to delete document: {str(e)}", status_code=500)


@inventory_bp.route("/rooms", methods=["GET"])
@role_required(["owner", "staff"])
def list_rooms_for_allocation():
    """Room list for allocation dropdowns (rooms module list is owner-only)."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    rooms = Room.query.filter(Room.pg_id == pg_id, Room.deleted_at.is_(None)) \
        .order_by(Room.floor.asc(), Room.room_number.asc()).all()
    return success_response(data=[{"id": r.id, "room_number": r.room_number,
                                   "floor": r.floor, "room_type": r.room_type}
                                  for r in rooms], message="Rooms retrieved")

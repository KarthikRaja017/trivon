from flask import Blueprint, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from marshmallow import ValidationError
from datetime import datetime

from app.extensions import db
from app.models.user import User
from app.models.room import Room
from app.models.inventory import InventoryItem, InventoryAllocation, ProcurementRequest, InventoryDocument
from app.api.inventory.schemas import (
    CreateInventoryItemSchema,
    UpdateInventoryItemSchema,
    CreateInventoryAllocationSchema,
    CreateProcurementRequestSchema
)
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import pg_member_required, role_required
from app.utils.storage import upload_file_to_supabase, delete_file_from_supabase

inventory_bp = Blueprint("inventory", __name__)

# Helper to load current user and verify active status
def get_current_user_and_pg():
    user_id = get_jwt_identity()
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
@pg_member_required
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

    query = InventoryItem.query.filter(
        InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)
    )

    if search:
        query = query.filter(InventoryItem.name.ilike(f"%{search}%"))

    if category and category != "all":
        query = query.filter(InventoryItem.category == category)

    items = query.all()
    serialized = []
    
    for item in items:
        data = item.to_dict()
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
        return error_response(message="Validation failed", data=err.messages, status_code=400)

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
        min_threshold=payload.get("min_threshold", 5)
    )

    db.session.add(new_item)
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
        return error_response(message="Validation failed", data=err.messages, status_code=400)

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
@pg_member_required
def get_allocations():
    """
    GET /api/inventory/allocations
    Retrieves all active inventory allocations in the PG property.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    allocations = InventoryAllocation.query.join(InventoryItem).filter(
        InventoryItem.pg_id == pg_id,
        InventoryAllocation.deleted_at.is_(None)
    ).all()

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
        return error_response(message="Validation failed", data=err.messages, status_code=400)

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
            notes=payload.get("notes")
        )
        db.session.add(alloc)

    # 5. Increment item in_use_quantity
    item.in_use_quantity += payload["quantity"]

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
        return error_response(message="Validation failed", data=err.messages, status_code=400)

    # 1. Fetch Allocation
    alloc = InventoryAllocation.query.filter(
        InventoryAllocation.inventory_item_id == payload["inventory_item_id"],
        InventoryAllocation.room_id == payload.get("room_id"),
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

    # 4. Decrease allocation and decrement item in_use_quantity
    alloc.quantity -= payload["quantity"]
    item.in_use_quantity -= payload["quantity"]

    if alloc.quantity == 0:
        db.session.delete(alloc)
    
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
        return error_response(message="Validation failed", data=err.messages, status_code=400)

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
            InventoryAllocation.deleted_at.is_(None)
        ).first()

        if not alloc or alloc.quantity < payload["quantity"]:
            return error_response(
                message=f"Insufficient allocated units in room to mark as damaged. Available: {alloc.quantity if alloc else 0}",
                status_code=400
            )

        alloc.quantity -= payload["quantity"]
        item.in_use_quantity -= payload["quantity"]
        if alloc.quantity == 0:
            db.session.delete(alloc)
    else:
        # Damage occurring in storage -> validates available quantity
        if payload["quantity"] > item.available_quantity:
            return error_response(
                message=f"Insufficient available units in storage to mark as damaged. Available: {item.available_quantity}",
                status_code=400
            )

    # Increment maintenance quantity
    item.maintenance_quantity += payload["quantity"]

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
    db.session.commit()

    return success_response(data=item.to_dict(), message="Items scrapped and removed from active inventory registry.")


# ==========================================
# PROCUREMENT & REORDER ENDPOINTS
# ==========================================

@inventory_bp.route("/procurement", methods=["GET"])
@pg_member_required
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
        return error_response(message="Validation failed", data=err.messages, status_code=400)

    # Verify inventory item exists in the property
    item = InventoryItem.query.filter(
        InventoryItem.id == payload["inventory_item_id"],
        InventoryItem.pg_id == pg_id,
        InventoryItem.deleted_at.is_(None)
    ).first()

    if not item:
        return error_response(message="Inventory item not found", status_code=404)

    req = ProcurementRequest(
        inventory_item_id=item.id,
        quantity=payload["quantity"],
        unit_price=payload["unit_price"],
        status="pending",
        notes=payload.get("notes")
    )

    db.session.add(req)
    db.session.commit()

    return created_response(data=req.to_dict(), message="Procurement request created successfully")


@inventory_bp.route("/procurement/<string:req_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_procurement_status(req_id):
    """
    PUT /api/inventory/procurement/<req_id>
    Updates reorder request status (e.g. pending -> approved -> completed).
    If updated to completed, automatically increments total_quantity in inventory items!
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    status = request.json.get("status")
    notes = request.json.get("notes")

    if not status or status not in ["pending", "approved", "completed", "cancelled"]:
        return error_response(message="Invalid status parameter", status_code=400)

    req = ProcurementRequest.query.join(InventoryItem).filter(
        ProcurementRequest.id == req_id,
        InventoryItem.pg_id == pg_id,
        ProcurementRequest.deleted_at.is_(None)
    ).first()

    if not req:
        return error_response(message="Procurement request not found", status_code=404)

    old_status = req.status
    if old_status == "completed":
        return error_response(message="Completed procurement orders cannot be modified.", status_code=400)

    # Update status
    req.status = status
    if notes:
        req.notes = notes

    # Automated inventory adjustment if completed!
    if status == "completed" and old_status != "completed":
        item = InventoryItem.query.get(req.inventory_item_id)
        if item:
            item.total_quantity += req.quantity

    db.session.commit()
    return success_response(data=req.to_dict(), message=f"Procurement request status updated to '{status}'")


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

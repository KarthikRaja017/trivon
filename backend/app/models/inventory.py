from app.extensions import db
from app.models.base import BaseModel

class InventoryItem(BaseModel):
    """
    InventoryItem representing physical assets in a PG property.
    """
    __tablename__ = "inventory_items"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    category = db.Column(db.String(50), nullable=False)  # Furniture, Appliances, Electronics, Electricals, Linen, Plumbing, Utility, Other
    total_quantity = db.Column(db.Integer, nullable=False, default=0)
    in_use_quantity = db.Column(db.Integer, nullable=False, default=0)
    maintenance_quantity = db.Column(db.Integer, nullable=False, default=0)
    location = db.Column(db.String(100), nullable=True)  # Storage room / storage depot location
    unit_price = db.Column(db.Integer, nullable=False, default=0)
    min_threshold = db.Column(db.Integer, nullable=False, default=5)
    # Industrial rebuild: durable assets vs consumable stock
    item_type = db.Column(db.String(20), nullable=False, default="asset")  # asset | consumable
    asset_tag = db.Column(db.String(50), nullable=True)  # e.g. TRV-AST-0042 (assets)
    condition = db.Column(db.String(30), nullable=False, default="good")  # good | fair | damaged | under_repair
    unit = db.Column(db.String(20), nullable=False, default="pcs")  # pcs | kg | litre | pack | set

    # Relationships
    pg_property = db.relationship("PGProperty", backref=db.backref("inventory_items", lazy="dynamic", cascade="all, delete-orphan"))
    documents = db.relationship("InventoryDocument", backref=db.backref("inventory_item", lazy=True), cascade="all, delete-orphan", lazy="dynamic")

    @property
    def available_quantity(self) -> int:
        return self.total_quantity - self.in_use_quantity - self.maintenance_quantity

    @property
    def status(self) -> str:
        avail = self.available_quantity
        if avail <= 0:
            return "out_of_stock"
        elif avail <= self.min_threshold:
            return "low_stock"
        return "in_stock"

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["available_quantity"] = self.available_quantity
        data["status"] = self.status
        data["documents"] = [d.to_dict() for d in self.documents.filter(InventoryDocument.deleted_at.is_(None)).all()] if hasattr(self, "documents") else []
        return data


class InventoryAllocation(BaseModel):
    """
    Represents physical assets allocated/assigned to rooms or common spaces.
    """
    __tablename__ = "inventory_allocations"

    inventory_item_id = db.Column(db.String(36), db.ForeignKey("inventory_items.id", ondelete="CASCADE"), nullable=False)
    room_id = db.Column(db.String(36), db.ForeignKey("rooms.id", ondelete="SET NULL"), nullable=True)  # None = Common Area
    quantity = db.Column(db.Integer, nullable=False, default=1)
    notes = db.Column(db.String(255), nullable=True)
    allocated_to = db.Column(db.String(100), nullable=True)  # person/area label, e.g. resident name
    status = db.Column(db.String(20), nullable=False, default="active")  # active | returned
    returned_at = db.Column(db.DateTime, nullable=True)

    # Relationships
    inventory_item = db.relationship("InventoryItem", backref=db.backref("allocations", lazy="dynamic", cascade="all, delete-orphan"))
    room = db.relationship("Room", backref=db.backref("inventory_allocations", lazy="dynamic"))

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["item_name"] = self.inventory_item.name if self.inventory_item else "Unknown Item"
        if self.returned_at:
            data["returned_at"] = self.returned_at.isoformat()
        if self.room:
            data["room_number"] = self.room.room_number
            data["floor"] = self.room.floor
        else:
            data["room_number"] = "Common Area"
            data["floor"] = None
        return data


class ProcurementRequest(BaseModel):
    """
    Procurement requests representing stock re-orders.
    """
    __tablename__ = "procurement_requests"

    inventory_item_id = db.Column(db.String(36), db.ForeignKey("inventory_items.id", ondelete="CASCADE"), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    unit_price = db.Column(db.Integer, nullable=False)
    # requested -> approved -> ordered -> received (legacy pending/completed normalised in API)
    status = db.Column(db.String(30), nullable=False, default="requested")
    notes = db.Column(db.String(255), nullable=True)
    vendor_name = db.Column(db.String(120), nullable=True)
    requested_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    approved_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    expected_date = db.Column(db.Date, nullable=True)
    ordered_at = db.Column(db.DateTime, nullable=True)
    received_at = db.Column(db.DateTime, nullable=True)

    # Relationships
    inventory_item = db.relationship("InventoryItem", backref=db.backref("procurement_requests", lazy="dynamic", cascade="all, delete-orphan"))

    @property
    def total_price(self) -> int:
        return self.quantity * self.unit_price

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["total_price"] = self.total_price
        data["item_name"] = self.inventory_item.name if self.inventory_item else "Unknown Item"
        if self.expected_date:
            data["expected_date"] = self.expected_date.isoformat()
        return data


class InventoryDocument(BaseModel):
    """
    Documents associated with an inventory catalog item (e.g. invoice, manual, warranty).
    """
    __tablename__ = "inventory_documents"

    inventory_item_id = db.Column(db.String(36), db.ForeignKey("inventory_items.id", ondelete="CASCADE"), nullable=False)
    document_type = db.Column(db.String(50), nullable=False, default="invoice")  # invoice, receipt, warranty, manual, other
    file_path = db.Column(db.String(255), nullable=False)
    file_name = db.Column(db.String(100), nullable=False)
    file_size = db.Column(db.Integer, nullable=False)
    mime_type = db.Column(db.String(100), nullable=False)
    notes = db.Column(db.String(255), nullable=True)

    def to_dict(self) -> dict:
        return super().to_dict()


class StockLedgerEntry(BaseModel):
    """Append-only stock movement ledger for consumables (and purchase receipts).
    Wastage is entry_type='wastage' with a cost, so one ledger powers both tabs."""
    __tablename__ = "stock_ledger_entries"

    pg_id = db.Column(db.String(36), db.ForeignKey("pg_properties.id", ondelete="CASCADE"), nullable=False)
    inventory_item_id = db.Column(db.String(36), db.ForeignKey("inventory_items.id", ondelete="CASCADE"), nullable=False)
    entry_type = db.Column(db.String(30), nullable=False)  # stock_in | stock_out | wastage | purchase_received | adjustment
    quantity = db.Column(db.Integer, nullable=False)  # signed delta applied to total_quantity
    reason = db.Column(db.String(255), nullable=True)
    unit_cost = db.Column(db.Integer, nullable=False, default=0)
    balance_after = db.Column(db.Integer, nullable=False, default=0)
    created_by = db.Column(db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_by_name = db.Column(db.String(100), nullable=True)

    inventory_item = db.relationship("InventoryItem", backref=db.backref("stock_ledger", lazy="dynamic", cascade="all, delete-orphan"))

    @property
    def total_cost(self) -> int:
        return abs(self.quantity) * (self.unit_cost or 0)

    def to_dict(self) -> dict:
        data = super().to_dict()
        data["item_name"] = self.inventory_item.name if self.inventory_item else "Unknown Item"
        data["unit"] = self.inventory_item.unit if self.inventory_item else "pcs"
        data["total_cost"] = self.total_cost
        return data

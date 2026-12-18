import uuid
from datetime import date, datetime, time
from decimal import Decimal
from app.extensions import db

class BaseModel(db.Model):
    """
    Abstract Base Model declaring standard columns, soft deletes, and dictionaries.
    """
    __abstract__ = True

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    deleted_at = db.Column(db.DateTime, nullable=True)

    def __init__(self, **kwargs):
        """Standard constructor forwarding kwargs up to SQLAlchemy's metadata."""
        super().__init__(**kwargs)

    @property
    def is_deleted(self) -> bool:
        """Helper checking whether this record is soft-deleted."""
        return self.deleted_at is not None

    def soft_delete(self):
        """Flag this record as soft-deleted."""
        self.deleted_at = datetime.utcnow()
        db.session.add(self)
        db.session.commit()

    def restore(self):
        """Restore a soft-deleted record."""
        self.deleted_at = None
        db.session.add(self)
        db.session.commit()

    def to_dict(self) -> dict:
        """Serializes base columns, excluding internal deleted_at parameters."""
        data = {}
        for column in self.__table__.columns:
            if column.name == "deleted_at":
                continue
            val = getattr(self, column.name)
            # Postgres returns Decimal/date/time objects that jsonify
            # cannot serialize (SQLite masks this by returning floats/str),
            # so normalise every non-JSON-native type here, once.
            if isinstance(val, (datetime, date, time)):
                data[column.name] = val.isoformat()
            elif isinstance(val, Decimal):
                data[column.name] = float(val)
            else:
                data[column.name] = val
        return data

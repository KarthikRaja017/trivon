import os
from flask import Flask
from dotenv import load_dotenv

# Load env values immediately to make sure they are available in app/config.py
load_dotenv()

# Import unbound extensions
from app.extensions import db, jwt, migrate, bcrypt, cors

# Import config factory
from app.config import config_by_name

def create_app(config_name=None):
    """
    Application factory pattern to create, configure, and boot the Flask app.
    """
    app = Flask(__name__)
    
    # Load configuration settings
    if not config_name:
        config_name = os.getenv("FLASK_ENV", "development")
        
    config_obj = config_by_name.get(config_name, config_by_name["development"])
    if isinstance(config_obj, type):
        config_obj = config_obj()  # ProductionConfig validates required env secrets
    app.config.from_object(config_obj)
    
    # Initialize CORS (origins from env; "*" only as local-dev default)
    origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
    cors.init_app(app, resources={r"/api/*": {"origins": origins}})
        
    # Initialize and bind extensions
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    bcrypt.init_app(app)
    
    # Import blueprints and register them
    # Import deferred to prevent circular dependency imports
    from app.api import register_blueprints
    register_blueprints(app)
    
    # Register models so they bind to metadata cleanly
    from app.models.user import User
    from app.models.pg_property import PGProperty
    from app.models.room import Room
    from app.models.resident import ResidentProfile
    from app.models.document import ResidentDocument
    from app.models.inventory import InventoryItem, InventoryAllocation, ProcurementRequest
    from app.models.security import VisitorLog, AccessLog, CurfewRequest
    from app.models.financials import RentInvoice, RentPayment, OtherCharge, ExpenseRecord, SecurityDeposit
    from app.models.audit import AuditLog
    from app.models.maintenance import MaintenanceRequest, MaintenanceComment, MaintenanceStatusLog, VendorContact, RoomElectricityBill, CleaningSchedule, WeeklyCleaningSchedule
    
    # Heartbeat endpoint
    @app.route("/health", methods=["GET"])
    def health_check():
        return {
            "success": True,
            "message": "Trivon Backend Auth API is healthy",
            "environment": config_name
        }, 200

    # Initialize background daily RSVP scheduler
    if config_name != "testing":
        from app.utils.scheduler import init_scheduler
        init_scheduler(app)

    return app


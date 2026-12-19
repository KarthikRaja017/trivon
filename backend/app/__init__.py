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
    
    # Initialize CORS from env (comma-separated exact origins, no trailing
    # slash). Local dev defaults to the Next.js dev server; production
    # refuses "*" / unset so the deployed API is never open to any site.
    origins = [o.strip().rstrip("/") for o in
               os.getenv("CORS_ORIGINS",
                         "http://localhost:3000,http://127.0.0.1:3000").split(",")
               if o.strip()]
    if config_name == "production" and (not origins or "*" in origins):
        raise RuntimeError(
            "Production requires CORS_ORIGINS set to the exact frontend "
            "origin(s), e.g. https://<your-app>.vercel.app (see DEPLOY.md)"
        )
    cors.init_app(app, resources={r"/api/*": {"origins": origins}},
                  allow_headers=["Authorization", "Content-Type",
                                 "X-View-As-Owner"])
        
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
    
    # Superadmin "view as owner": validate X-View-As-Owner up front so a
    # non-superadmin sending it gets 403 on every API route (even ones using
    # plain @jwt_required), and a bad owner id gets 404 instead of a 500.
    # /api/superadmin/* and token-issuing auth routes are exempt: the console
    # must keep working while the header is set, and refresh uses a refresh
    # token. Effective-user resolution itself lives in app.utils.context.
    from flask import request as _request
    from app.utils.context import ViewAsError, view_as_owner_id, view_as_target
    from app.utils.responses import error_response as _error_response

    _VIEW_AS_EXEMPT = ("/api/superadmin", "/api/auth/login",
                       "/api/auth/register", "/api/auth/refresh",
                       "/api/auth/logout")

    @app.before_request
    def _validate_view_as_header():
        if _request.method == "OPTIONS" or not _request.path.startswith("/api/"):
            return None
        if _request.path.startswith(_VIEW_AS_EXEMPT):
            return None
        if not view_as_owner_id() or not _request.headers.get("Authorization"):
            return None
        from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
        try:
            verify_jwt_in_request(optional=True)
        except Exception:
            return None  # malformed/expired token: route guard returns 401/422
        if not get_jwt_identity():
            return None
        try:
            view_as_target()
        except ViewAsError as exc:
            return _error_response(message=exc.message,
                                   status_code=exc.status_code)
        return None

    @app.errorhandler(ViewAsError)
    def _view_as_error(exc):
        return _error_response(message=exc.message, status_code=exc.status_code)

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


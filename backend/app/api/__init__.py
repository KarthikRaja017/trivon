from flask import Blueprint

# Import Auth Blueprint
from app.api.auth.routes import auth_bp

# Import all 9 feature module blueprints
from app.api.food.routes import food_bp
from app.api.billing.routes import billing_bp
from app.api.operations.routes import operations_bp
from app.api.resident_experience.routes import resident_exp_bp
from app.api.inventory.routes import inventory_bp
from app.api.security.routes import security_bp
from app.api.staff.routes import staff_bp
from app.api.analytics.routes import analytics_bp
from app.api.portfolio.routes import portfolio_bp
from app.api.residents.routes import residents_bp
from app.api.financials.routes import financials_bp
from app.api.maintenance.routes import maintenance_bp
from app.api.rooms.routes import rooms_bp
from app.api.superadmin.routes import superadmin_bp
from app.api.audit.routes import audit_bp

def register_blueprints(app):
    """
    Register all core blueprints with the Flask application instance.
    """
    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    
    # Feature Modules
    app.register_blueprint(residents_bp, url_prefix="/api/residents")
    app.register_blueprint(food_bp, url_prefix="/api/food")
    app.register_blueprint(billing_bp, url_prefix="/api/billing")
    app.register_blueprint(operations_bp, url_prefix="/api/operations")
    app.register_blueprint(resident_exp_bp, url_prefix="/api/resident-experience")
    app.register_blueprint(inventory_bp, url_prefix="/api/inventory")
    app.register_blueprint(security_bp, url_prefix="/api/security")
    app.register_blueprint(staff_bp, url_prefix="/api/staff")
    app.register_blueprint(analytics_bp, url_prefix="/api/analytics")
    app.register_blueprint(portfolio_bp, url_prefix="/api/portfolio")
    app.register_blueprint(rooms_bp, url_prefix="/api/rooms")
    app.register_blueprint(financials_bp, url_prefix="/api/financials")
    app.register_blueprint(maintenance_bp, url_prefix="/api/maintenance")
    app.register_blueprint(superadmin_bp, url_prefix="/api/superadmin")
    app.register_blueprint(audit_bp, url_prefix="/api/audit")

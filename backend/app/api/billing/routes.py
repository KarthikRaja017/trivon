from flask import Blueprint
from app.utils.responses import success_response

billing_bp = Blueprint('billing', __name__)

@billing_bp.route('/status', methods=['GET'])
def status():
    return success_response(
        data={"module": "Financials & Automated Billing", "status": "operational"},
        message="Billing API is fully loaded and operational"
    )

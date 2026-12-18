from flask import Blueprint
from app.utils.responses import success_response

resident_exp_bp = Blueprint('resident_experience', __name__)

@resident_exp_bp.route('/status', methods=['GET'])
def status():
    return success_response(
        data={"module": "Resident Experience & Community", "status": "operational"},
        message="Resident Experience API is fully loaded and operational"
    )

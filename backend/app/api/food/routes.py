import datetime
from decimal import Decimal
from flask import Blueprint, request
from flask_jwt_extended import jwt_required
from marshmallow import ValidationError
from sqlalchemy import func, extract

from app.extensions import db
from app.models.user import User
from app.models.food import (
    MealPlan,
    ResidentMealPlan,
    MealToken,
    MealAttendance,
    GroceryItem,
    GroceryPurchase,
    GroceryUsage,
    MealFeedback,
    WeeklyFoodMenu,
    GuestMealRequest
)
from app.models.notification import UserDeviceToken
from app.api.food.schemas import (
    MealPlanSchema,
    ResidentMealPlanSchema,
    MealTokenSchema,
    MealAttendanceSchema,
    GroceryItemSchema,
    GroceryPurchaseSchema,
    GroceryUsageSchema,
    MealFeedbackSchema,
    WeeklyFoodMenuSchema
)
from app.utils.responses import success_response, error_response, created_response
from app.utils.decorators import pg_member_required, role_required
from app.utils.audit import log_audit
from app.utils.context import effective_user_id

food_bp = Blueprint("food", __name__)

# Helper to load current user and verify active status
def get_current_user_and_pg():
    user_id = effective_user_id()
    user = User.query.get(user_id)
    if not user or user.deleted_at is not None or not user.is_active:
        return None, None
    return user, user.pg_id

# ==========================================
# MEAL PLAN CONFIGURATION (Owner only)
# ==========================================

@food_bp.route("/meal-plan", methods=["GET"])
@pg_member_required
def get_meal_plan():
    """GET /api/food/meal-plan"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    # Lazily create a default meal plan configuration if one does not exist
    meal_plan = MealPlan.query.filter_by(pg_id=pg_id).first()
    if not meal_plan:
        meal_plan = MealPlan(
            pg_id=pg_id,
            breakfast_enabled=True,
            lunch_enabled=True,
            dinner_enabled=True,
            breakfast_time=datetime.time(8, 0),
            lunch_time=datetime.time(13, 0),
            dinner_time=datetime.time(20, 0),
            monthly_meal_cost=3000.0,
            per_meal_cost=50.0,
            token_system_enabled=True
        )
        db.session.add(meal_plan)
        db.session.commit()

    schema = MealPlanSchema()
    return success_response(data=schema.dump(meal_plan), message="Meal plan loaded successfully")

@food_bp.route("/meal-plan", methods=["PUT"])
@role_required("owner")
def update_meal_plan():
    """PUT /api/food/meal-plan"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    meal_plan = MealPlan.query.filter_by(pg_id=pg_id).first()
    if not meal_plan:
        return error_response(message="Meal plan configuration not found", status_code=404)

    json_data = request.get_json() or {}
    schema = MealPlanSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    try:
        meal_plan.breakfast_enabled = data["breakfast_enabled"]
        meal_plan.lunch_enabled = data["lunch_enabled"]
        meal_plan.dinner_enabled = data["dinner_enabled"]
        
        if "breakfast_time" in data:
            meal_plan.breakfast_time = data["breakfast_time"]
        if "lunch_time" in data:
            meal_plan.lunch_time = data["lunch_time"]
        if "dinner_time" in data:
            meal_plan.dinner_time = data["dinner_time"]
            
        meal_plan.monthly_meal_cost = data["monthly_meal_cost"]
        meal_plan.per_meal_cost = data["per_meal_cost"]
        
        if "monthly_breakfast_fee" in data:
            meal_plan.monthly_breakfast_fee = data["monthly_breakfast_fee"]
        if "monthly_lunch_fee" in data:
            meal_plan.monthly_lunch_fee = data["monthly_lunch_fee"]
        if "monthly_dinner_fee" in data:
            meal_plan.monthly_dinner_fee = data["monthly_dinner_fee"]
        if "meal_combo_discount" in data:
            meal_plan.meal_combo_discount = data["meal_combo_discount"]
            
        meal_plan.token_system_enabled = data["token_system_enabled"]
        meal_plan.updated_at = datetime.datetime.utcnow()

        db.session.add(meal_plan)
        db.session.commit()
        return success_response(data=schema.dump(meal_plan), message="Meal plan updated successfully")
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to update meal plan", errors={"error": str(e)}, status_code=500)

@food_bp.route("/resident-plans", methods=["GET"])
@role_required(["owner", "staff"])
def get_resident_plans():
    """GET /api/food/resident-plans"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    # Fetch all residents belonging to the owner's PG
    residents = User.query.filter_by(pg_id=pg_id, role="resident", deleted_at=None).all()
    meal_plan = MealPlan.query.filter_by(pg_id=pg_id).first()
    if not meal_plan:
        return error_response(message="Configure the base PG meal plan first", status_code=400)

    plans_payload = []
    for resident in residents:
        plan = ResidentMealPlan.query.filter_by(resident_id=resident.id).first()
        if not plan:
            # Lazily seed default opted-in resident preference
            plan = ResidentMealPlan(
                resident_id=resident.id,
                pg_id=pg_id,
                meal_plan_id=meal_plan.id,
                breakfast_opted=True,
                lunch_opted=True,
                dinner_opted=True,
                is_active=True
            )
            db.session.add(plan)
            db.session.flush()
        plans_payload.append(plan)

    db.session.commit()
    schema = ResidentMealPlanSchema(many=True)
    return success_response(data=schema.dump(plans_payload), message="Resident preferences retrieved")

@food_bp.route("/resident-plans/<resident_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_resident_plan(resident_id):
    """PUT /api/food/resident-plans/<resident_id>"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    target_resident = User.query.filter_by(id=resident_id, pg_id=pg_id, role="resident").first()
    if not target_resident:
        return error_response(message="Resident not found in this PG", status_code=404)

    plan = ResidentMealPlan.query.filter_by(resident_id=resident_id).first()
    if not plan:
        return error_response(message="Preferences not found for resident", status_code=404)

    json_data = request.get_json() or {}
    schema = ResidentMealPlanSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    try:
        plan.breakfast_opted = data["breakfast_opted"]
        plan.lunch_opted = data["lunch_opted"]
        plan.dinner_opted = data["dinner_opted"]
        plan.is_active = data["is_active"]
        
        db.session.add(plan)
        db.session.commit()
        return success_response(data=schema.dump(plan), message="Resident preferences updated successfully")
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to update preference", errors={"error": str(e)}, status_code=500)

# ==========================================
# TOKEN MANAGEMENT
# ==========================================

@food_bp.route("/tokens/generate", methods=["POST"])
@role_required(["owner", "staff"])
def generate_tokens():
    """
    POST /api/food/tokens/generate
    Generates tokens for opted-in residents for given date + meal_type
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    date_str = json_data.get("date")
    meal_type = json_data.get("meal_type") # breakfast, lunch, dinner

    if not date_str or not meal_type:
        return error_response(message="Both 'date' (YYYY-MM-DD) and 'meal_type' are required", status_code=400)

    if meal_type not in ["breakfast", "lunch", "dinner"]:
        return error_response(message="Invalid meal type", status_code=400)

    try:
        target_date = datetime.datetime.strptime(date_str, "%Y-%m-%d").date()
    except ValueError:
        return error_response(message="Invalid date format. Use YYYY-MM-DD", status_code=400)

    # 1. Fetch active resident meal plans
    residents_pref = ResidentMealPlan.query.filter_by(pg_id=pg_id, is_active=True).all()
    tokens_created = 0

    try:
        for pref in residents_pref:
            # Check if resident opted in for this specific meal type
            is_opted = False
            if meal_type == "breakfast":
                is_opted = pref.breakfast_opted
            elif meal_type == "lunch":
                is_opted = pref.lunch_opted
            elif meal_type == "dinner":
                is_opted = pref.dinner_opted

            if not is_opted:
                continue

            # 2. Check if a token already exists for this resident, date, and meal
            existing_token = MealToken.query.filter_by(
                resident_id=pref.resident_id,
                date=target_date,
                meal_type=meal_type
            ).first()

            if not existing_token:
                # 3. Create a fresh secure token
                token_code = MealToken.generate_code()
                token = MealToken(
                    resident_id=pref.resident_id,
                    pg_id=pg_id,
                    date=target_date,
                    meal_type=meal_type,
                    status="pending",
                    token_code=token_code
                )
                db.session.add(token)
                tokens_created += 1

        db.session.commit()
        return created_response(
            data={"tokens_generated": tokens_created},
            message=f"Successfully generated {tokens_created} tokens for {meal_type} on {date_str}"
        )
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to generate tokens", errors={"error": str(e)}, status_code=500)

@food_bp.route("/tokens/today", methods=["GET"])
@pg_member_required
def get_today_tokens():
    """GET /api/food/tokens/today"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    today = datetime.datetime.utcnow().date()
    
    # Optional filters
    date_param = request.args.get("date")
    meal_param = request.args.get("meal_type")

    query_date = today
    if date_param:
        try:
            query_date = datetime.datetime.strptime(date_param, "%Y-%m-%d").date()
        except ValueError:
            return error_response(message="Invalid date parameter. Use YYYY-MM-DD", status_code=400)

    query = MealToken.query.filter_by(pg_id=pg_id, date=query_date)
    if meal_param and meal_param in ["breakfast", "lunch", "dinner"]:
        query = query.filter_by(meal_type=meal_param)

    # Role-based restriction: Residents can ONLY see their own tokens
    if user.role == "resident":
        query = query.filter_by(resident_id=user.id)

    tokens = query.all()
    schema = MealTokenSchema(many=True)
    return success_response(data=schema.dump(tokens), message="Tokens loaded successfully")

@food_bp.route("/tokens/claim", methods=["POST"])
@role_required(["owner", "staff"])
def claim_token():
    """
    POST /api/food/tokens/claim
    Staff scans or enters token_code to mark as claimed
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    token_code = json_data.get("token_code")

    if not token_code:
        return error_response(message="Token code is required", status_code=400)

    token = MealToken.query.filter_by(pg_id=pg_id, token_code=token_code.upper().strip()).first()
    if not token:
        return error_response(message="Invalid code. Token not found", status_code=404)

    if token.status == "claimed":
        return error_response(message=f"Duplicate claim rejected: token already claimed at {token.claimed_at.strftime('%H:%M') if token.claimed_at else 'N/A'}", status_code=409)

    if token.status == "cancelled":
        return error_response(message="Token cannot be claimed. This meal was cancelled by the resident", status_code=400)

    if token.status == "missed":
        return error_response(message="Token has expired and was flagged as missed", status_code=400)

    try:
        token.status = "claimed"
        token.claimed_at = datetime.datetime.utcnow()
        token.claimed_by_staff_id = user.id

        db.session.add(token)
        log_audit(user, "token_claimed", "meal_token", token.id,
                  f"{token.meal_type.capitalize()} token claimed for {token.resident.name if token.resident else 'Guest/Outsider'}",
                  pg_id=pg_id)
        db.session.commit()

        schema = MealTokenSchema()
        return success_response(
            data=schema.dump(token),
            message=f"Meal Token verification successful! Claimed for {token.resident.name if token.resident else 'Guest/Outsider'}"
        )
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to claim token", errors={"error": str(e)}, status_code=500)

@food_bp.route("/tokens/lookup-otp", methods=["POST"])
@role_required(["owner", "staff"])
def lookup_resident_by_otp():
    """
    POST /api/food/tokens/lookup-otp
    Stage 1: Given a 4-digit resident meal OTP, return the resident's name, room,
    meal preferences (breakfast/lunch/dinner opted), and any existing token status
    for today — without claiming anything yet.
    """
    from app.models.resident import ResidentProfile
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    otp = str(json_data.get("otp", "")).strip()

    if not otp or len(otp) != 4 or not otp.isdigit():
        return error_response(message="A valid 4-digit numeric OTP is required", status_code=400)

    # Look up resident profile in this PG by meal_otp
    profile = ResidentProfile.query.filter_by(meal_otp=otp, pg_id=pg_id).first()
    if not profile:
        return error_response(message="No resident found with this OTP in your PG", status_code=404)

    resident_user = profile.user
    if not resident_user or resident_user.deleted_at:
        return error_response(message="Resident account is inactive", status_code=400)

    # Get their meal plan opts
    from app.models.food import ResidentMealPlan
    meal_plan = ResidentMealPlan.query.filter_by(resident_id=resident_user.id).first()

    # Check today's token statuses
    today = datetime.datetime.utcnow().date()
    tokens_today = MealToken.query.filter_by(
        resident_id=resident_user.id,
        pg_id=pg_id,
        date=today
    ).all()

    token_map = {t.meal_type: {"status": t.status, "token_id": t.id, "token_code": t.token_code} for t in tokens_today}

    room_number = None
    if profile.room:
        room_number = profile.room.room_number

    return success_response(data={
        "resident_id": resident_user.id,
        "resident_name": resident_user.name,
        "room_number": room_number,
        "meal_otp": otp,
        "breakfast_opted": meal_plan.breakfast_opted if meal_plan else profile.breakfast_opted,
        "lunch_opted": meal_plan.lunch_opted if meal_plan else profile.lunch_opted,
        "dinner_opted": meal_plan.dinner_opted if meal_plan else profile.dinner_opted,
        "tokens_today": token_map
    }, message=f"Resident {resident_user.name} found")


@food_bp.route("/tokens/claim-by-otp", methods=["POST"])
@role_required(["owner", "staff"])
def claim_by_otp():
    """
    POST /api/food/tokens/claim-by-otp
    Stage 2: Given a 4-digit OTP and meal_type, claim (or auto-create + claim) the token.
    """
    from app.models.resident import ResidentProfile
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    otp = str(json_data.get("otp", "")).strip()
    meal_type = json_data.get("meal_type", "").strip().lower()

    if not otp or len(otp) != 4 or not otp.isdigit():
        return error_response(message="A valid 4-digit numeric OTP is required", status_code=400)

    if meal_type not in ["breakfast", "lunch", "dinner"]:
        return error_response(message="meal_type must be breakfast, lunch, or dinner", status_code=400)

    # Look up resident
    profile = ResidentProfile.query.filter_by(meal_otp=otp, pg_id=pg_id).first()
    if not profile:
        return error_response(message="No resident found with this OTP", status_code=404)

    resident_user = profile.user
    if not resident_user or resident_user.deleted_at:
        return error_response(message="Resident account is inactive", status_code=400)

    today = datetime.datetime.utcnow().date()

    # Find or create a token for this meal
    token = MealToken.query.filter_by(
        resident_id=resident_user.id,
        pg_id=pg_id,
        date=today,
        meal_type=meal_type
    ).first()

    try:
        if not token:
            # Auto-create a token if not yet generated
            token = MealToken(
                resident_id=resident_user.id,
                pg_id=pg_id,
                date=today,
                meal_type=meal_type,
                status="pending",
                token_code=MealToken.generate_code()
            )
            db.session.add(token)
            db.session.flush()

        if token.status == "claimed":
            return error_response(
                message=f"Already claimed at {token.claimed_at.strftime('%H:%M') if token.claimed_at else 'N/A'}",
                status_code=400
            )
        if token.status == "cancelled":
            return error_response(message="This meal token was cancelled by the resident", status_code=400)

        token.status = "claimed"
        token.claimed_at = datetime.datetime.utcnow()
        token.claimed_by_staff_id = user.id

        db.session.add(token)
        db.session.commit()

        schema = MealTokenSchema()
        return success_response(
            data={
                **schema.dump(token),
                "resident_name": resident_user.name,
                "room_number": profile.room.room_number if profile.room else None,
                "meal_otp": otp
            },
            message=f"{meal_type.capitalize()} claimed for {resident_user.name}"
        )
    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Failed to claim: {str(e)}", status_code=500)


@food_bp.route("/tokens/create-manual", methods=["POST"])
@role_required(["owner", "staff"])
def create_manual_token():
    """
    POST /api/food/tokens/create-manual
    Manually issue a meal token for a resident for a given date + meal type with a specific reason.
    Can search resident by 4-digit OTP or resident_id.
    """
    from app.models.resident import ResidentProfile
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    otp = str(json_data.get("otp", "")).strip()
    resident_id = json_data.get("resident_id")
    meal_type = json_data.get("meal_type", "").strip().lower()
    date_str = json_data.get("date", "").strip()
    notes = json_data.get("notes", "").strip()

    # OTP and resident_id are now completely optional (can be guest/outsider!)
    if meal_type not in ["breakfast", "lunch", "dinner"]:
        return error_response(message="meal_type must be breakfast, lunch, or dinner", status_code=400)

    if not notes:
        return error_response(message="A reason (notes) is required for manual token creation", status_code=400)

    # Resolve resident profile if provided
    profile = None
    resident_user = None
    if otp:
        profile = ResidentProfile.query.filter_by(meal_otp=otp, pg_id=pg_id).first()
        if not profile:
            return error_response(message="No resident found with this OTP in your PG", status_code=404)
        resident_user = profile.user
    elif resident_id:
        profile = ResidentProfile.query.filter_by(user_id=resident_id, pg_id=pg_id).first()
        if not profile:
            return error_response(message="Resident profile not found", status_code=404)
        resident_user = profile.user

    if resident_user and resident_user.deleted_at:
        return error_response(message="Resident account is inactive", status_code=400)

    # Determine target date
    target_date = datetime.datetime.utcnow().date()
    if date_str:
        try:
            target_date = datetime.datetime.strptime(date_str, "%Y-%m-%d").date()
        except ValueError:
            return error_response(message="Invalid date format. Use YYYY-MM-DD", status_code=400)

    # Check if a claimed token already exists for this resident, date, and meal type
    existing_token = None
    if resident_user:
        existing_token = MealToken.query.filter_by(
            resident_id=resident_user.id,
            pg_id=pg_id,
            date=target_date,
            meal_type=meal_type
        ).first()

    if existing_token and existing_token.status == "claimed":
        return error_response(message=f"Resident already claimed a {meal_type} token for this date.", status_code=400)

    try:
        if existing_token:
            token = existing_token
            token.status = "pending"
            token.notes = notes
            token.claimed_at = None
            token.claimed_by_staff_id = None
        else:
            token = MealToken(
                resident_id=resident_user.id if resident_user else None,
                pg_id=pg_id,
                date=target_date,
                meal_type=meal_type,
                status="pending",
                token_code=MealToken.generate_code(),
                notes=notes
            )
            db.session.add(token)

        db.session.commit()
        schema = MealTokenSchema()
        return success_response(
            data={
                **schema.dump(token),
                "resident_name": resident_user.name if resident_user else "Guest/Outsider",
                "room_number": profile.room.room_number if profile and profile.room else None,
                "meal_otp": profile.meal_otp if profile else None
            },
            message=f"Manually created {meal_type} token"
        )
    except Exception as e:
        db.session.rollback()
        return error_response(message=f"Failed to create manual token: {str(e)}", status_code=500)


@food_bp.route("/tokens/summary", methods=["GET"])
@role_required(["owner", "staff"])
def get_tokens_summary():
    """GET /api/food/tokens/summary"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    # Date-wise aggregated count summary
    results = db.session.query(
        MealToken.date,
        MealToken.meal_type,
        func.count(MealToken.id).label("total_expected"),
        func.sum(db.case((MealToken.status == "claimed", 1), else_=0)).label("total_claimed"),
        func.sum(db.case((MealToken.status == "missed", 1), else_=0)).label("total_missed"),
        func.sum(db.case((MealToken.status == "cancelled", 1), else_=0)).label("total_cancelled")
    ).filter(MealToken.pg_id == pg_id).group_by(MealToken.date, MealToken.meal_type).order_by(MealToken.date.desc()).all()

    summary_list = []
    for row in results:
        summary_list.append({
            "date": row.date.strftime("%Y-%m-%d"),
            "meal_type": row.meal_type,
            "total_expected": row.total_expected,
            "total_claimed": int(row.total_claimed or 0),
            "total_missed": int(row.total_missed or 0),
            "total_cancelled": int(row.total_cancelled or 0)
        })

    return success_response(data=summary_list, message="Tokens operational summaries loaded")

@food_bp.route("/tokens/<token_id>/cancel", methods=["DELETE"])
@role_required("resident")
def cancel_token(token_id):
    """
    DELETE /api/food/tokens/<token_id>/cancel
    Resident cancels their own upcoming token (must be 2hrs before meal start)
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    token = MealToken.query.filter_by(id=token_id, resident_id=user.id).first()
    if not token:
        return error_response(message="Token record not found or access denied", status_code=404)

    if token.status != "pending":
        return error_response(message=f"Cannot cancel a token with status: {token.status}", status_code=400)

    # Enforce 2-hour buffer window before meal time
    meal_plan = MealPlan.query.filter_by(pg_id=pg_id).first()
    if not meal_plan:
        return error_response(message="Meal Plan configurations missing for your PG", status_code=400)

    # Get target meal daily time
    meal_time = None
    if token.meal_type == "breakfast":
        meal_time = meal_plan.breakfast_time
    elif token.meal_type == "lunch":
        meal_time = meal_plan.lunch_time
    elif token.meal_type == "dinner":
        meal_time = meal_plan.dinner_time

    if not meal_time:
        meal_time = datetime.time(8, 0) # Fallback to standard 8:00 AM breakfast

    # Combine token date and meal time
    meal_start_dt = datetime.datetime.combine(token.date, meal_time)
    now_dt = datetime.datetime.utcnow()

    # Time delta validation
    time_diff = meal_start_dt - now_dt
    min_cancel_buffer = datetime.timedelta(hours=2)

    if time_diff < min_cancel_buffer:
        return error_response(
            message=f"Cancellation window closed. You can only cancel tokens up to 2 hours before the meal starts ({meal_time.strftime('%H:%M')}).",
            status_code=400
        )

    try:
        token.status = "cancelled"
        db.session.add(token)
        db.session.commit()
        return success_response(message="Meal token cancelled successfully. Keep up the clean food plans!")
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to cancel token", errors={"error": str(e)}, status_code=500)

@food_bp.route("/tokens/my-availability", methods=["POST"])
@pg_member_required
def toggle_my_availability():
    """
    POST /api/food/tokens/my-availability
    Allows a resident to toggle their availability for a meal on a specific date.
    If available=True: generates/reactivates a token.
    If available=False: cancels the token (if pending).
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    date_str = json_data.get("date")
    meal_type = json_data.get("meal_type")
    available = json_data.get("available") # boolean

    if not date_str or not meal_type or available is None:
        return error_response(message="'date' (YYYY-MM-DD), 'meal_type', and 'available' (boolean) are required", status_code=400)

    if meal_type not in ["breakfast", "lunch", "dinner"]:
        return error_response(message="Invalid meal type", status_code=400)

    try:
        target_date = datetime.datetime.strptime(date_str, "%Y-%m-%d").date()
    except ValueError:
        return error_response(message="Invalid date format. Use YYYY-MM-DD", status_code=400)

    # Find existing token for this user, date, and meal
    token = MealToken.query.filter_by(
        resident_id=user.id,
        date=target_date,
        meal_type=meal_type
    ).first()

    try:
        if available:
            if not token:
                # Create a fresh secure token
                token_code = MealToken.generate_code()
                token = MealToken(
                    resident_id=user.id,
                    pg_id=pg_id,
                    date=target_date,
                    meal_type=meal_type,
                    status="pending",
                    token_code=token_code
                )
                db.session.add(token)
                message = "Meal token successfully generated!"
            elif token.status == "cancelled":
                # Reactivate/Restore cancelled token
                token.status = "pending"
                token.token_code = MealToken.generate_code() # Generate a fresh PIN for security
                db.session.add(token)
                message = "Meal token reactivated successfully!"
            else:
                # Token already exists and is active (pending/claimed/missed)
                schema = MealTokenSchema()
                return success_response(data=schema.dump(token), message="Meal token already exists and is active.")
        else:
            if token:
                if token.status == "pending":
                    token.status = "cancelled"
                    db.session.add(token)
                    message = "Meal token cancelled successfully."
                elif token.status == "claimed":
                    return error_response(message="Cannot cancel a meal token that has already been claimed.", status_code=400)
                else:
                    message = "Token is already cancelled or expired."
            else:
                message = "No active token to cancel."

        db.session.commit()
        schema = MealTokenSchema()
        return success_response(data=schema.dump(token) if token else None, message=message)

    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to toggle availability", errors={"error": str(e)}, status_code=500)

# ==========================================
# ATTENDANCE MANAGEMENT
# ==========================================

@food_bp.route("/attendance", methods=["POST"])
@role_required(["owner", "staff"])
def submit_attendance():
    """
    POST /api/food/attendance
    Staff submits bulk attendance for a meal session.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    schema = MealAttendanceSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    try:
        # Check if record already exists for this date and meal
        attendance = MealAttendance.query.filter_by(
            pg_id=pg_id,
            date=data["date"],
            meal_type=data["meal_type"]
        ).first()

        if not attendance:
            attendance = MealAttendance(
                pg_id=pg_id,
                date=data["date"],
                meal_type=data["meal_type"]
            )

        attendance.total_expected = data["total_expected"]
        attendance.total_claimed = data["total_claimed"]
        attendance.total_missed = data["total_missed"]
        attendance.recorded_by = user.id
        attendance.notes = json_data.get("notes")

        # Auto-mark all pending tokens for this date and meal type as missed/claimed based on checklist status
        pending_tokens = MealToken.query.filter_by(
            pg_id=pg_id,
            date=data["date"],
            meal_type=data["meal_type"],
            status="pending"
        ).all()

        # Mark all residents omitted from the active checklists as missed
        claimed_ids = json_data.get("claimed_resident_ids", [])
        for token in pending_tokens:
            if token.resident_id in claimed_ids:
                token.status = "claimed"
                token.claimed_at = datetime.datetime.utcnow()
                token.claimed_by_staff_id = user.id
            else:
                token.status = "missed"
            db.session.add(token)

        db.session.add(attendance)
        db.session.commit()

        return created_response(data=schema.dump(attendance), message="Attendance submitted and token rosters closed")
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to record attendance", errors={"error": str(e)}, status_code=500)

@food_bp.route("/attendance/history", methods=["GET"])
@pg_member_required
def get_attendance_history():
    """GET /api/food/attendance/history"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 10, type=int)
    meal_type = request.args.get("meal_type")
    
    query = MealAttendance.query.filter_by(pg_id=pg_id)
    if meal_type and meal_type in ["breakfast", "lunch", "dinner"]:
        query = query.filter_by(meal_type=meal_type)

    paginated_data = query.order_by(MealAttendance.date.desc()).paginate(page=page, per_page=per_page, error_out=False)
    
    schema = MealAttendanceSchema(many=True)
    payload = {
        "attendance": schema.dump(paginated_data.items),
        "total": paginated_data.total,
        "page": paginated_data.page,
        "pages": paginated_data.pages
    }

    return success_response(data=payload, message="Attendance history loaded")

@food_bp.route("/attendance/analytics", methods=["GET"])
@role_required(["owner", "staff"])
def get_attendance_analytics():
    """GET /api/food/attendance/analytics"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    # Generate analytics showing average monthly meal claims per resident
    results = db.session.query(
        User.name.label("resident_name"),
        func.count(MealToken.id).label("total_allocated"),
        func.sum(db.case((MealToken.status == "claimed", 1), else_=0)).label("total_claimed")
    ).join(MealToken, User.id == MealToken.resident_id)\
     .filter(User.pg_id == pg_id, User.role == "resident")\
     .group_by(User.id).all()

    analytics = []
    for row in results:
        analytics.append({
            "resident_name": row.resident_name,
            "total_allocated": row.total_allocated,
            "total_claimed": int(row.total_claimed or 0),
            "claim_rate": round((float(row.total_claimed or 0) / row.total_allocated * 100), 1) if row.total_allocated > 0 else 0.0
        })

    return success_response(data=analytics, message="Attendance analytics calculated successfully")

# ==========================================
# GROCERY & INVENTORY
# ==========================================

@food_bp.route("/grocery", methods=["GET"])
@role_required(["owner", "staff"])
def get_grocery_items():
    """GET /api/food/grocery"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    items = GroceryItem.query.filter_by(pg_id=pg_id, deleted_at=None).order_by(GroceryItem.name.asc()).all()
    schema = GroceryItemSchema(many=True)
    return success_response(data=schema.dump(items), message="Grocery items retrieved successfully")

@food_bp.route("/grocery/all", methods=["DELETE"])
@role_required(["owner", "staff"])
def delete_all_grocery_items():
    """DELETE /api/food/grocery/all"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    try:
        items = GroceryItem.query.filter_by(pg_id=pg_id, deleted_at=None).all()
        for item in items:
            item.deleted_at = datetime.datetime.utcnow()
        
        db.session.commit()
        return success_response(message="All inventory items have been successfully cleared.")
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to clear inventory", errors={"error": str(e)}, status_code=500)

@food_bp.route("/grocery", methods=["POST"])
@role_required(["owner", "staff"])
def add_grocery_item():
    """POST /api/food/grocery"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    schema = GroceryItemSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    try:
        # Upsert logic based on name to support bulk Excel uploads
        item = GroceryItem.query.filter(
            func.lower(GroceryItem.name) == func.lower(data["name"]),
            GroceryItem.pg_id == pg_id,
            GroceryItem.deleted_at == None
        ).first()

        if item:
            item.category = data.get("category", item.category)
            item.unit = data["unit"]
            item.current_stock = data["current_stock"]
            item.minimum_stock_alert = data["minimum_stock_alert"]
            item.cost_per_unit = data["cost_per_unit"]
            message = f"Grocery Item '{item.name}' updated successfully"
        else:
            item = GroceryItem(
                pg_id=pg_id,
                name=data["name"],
                category=data.get("category", "Weekly"),
                unit=data["unit"],
                current_stock=data["current_stock"],
                minimum_stock_alert=data["minimum_stock_alert"],
                cost_per_unit=data["cost_per_unit"]
            )
            db.session.add(item)
            message = f"Grocery Item '{item.name}' added successfully"
            
        db.session.commit()
        return created_response(data=schema.dump(item), message=message)
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to add item", errors={"error": str(e)}, status_code=500)

@food_bp.route("/grocery/<item_id>", methods=["PUT"])
@role_required(["owner", "staff"])
def update_grocery_item(item_id):
    """PUT /api/food/grocery/<item_id>"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    item = GroceryItem.query.filter_by(id=item_id, pg_id=pg_id, deleted_at=None).first()
    if not item:
        return error_response(message="Grocery item not found", status_code=404)

    json_data = request.get_json() or {}
    schema = GroceryItemSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    try:
        if "name" in data:
            item.name = data["name"]
        if "category" in data:
            item.category = data["category"]
        if "unit" in data:
            item.unit = data["unit"]
        if "current_stock" in data:
            item.current_stock = data["current_stock"]
        if "minimum_stock_alert" in data:
            item.minimum_stock_alert = data["minimum_stock_alert"]
        if "cost_per_unit" in data:
            item.cost_per_unit = data["cost_per_unit"]
        item.last_restocked_at = datetime.datetime.utcnow()

        db.session.add(item)
        db.session.commit()
        return success_response(data=schema.dump(item), message="Grocery stock updated successfully")
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to update stock", errors={"error": str(e)}, status_code=500)

@food_bp.route("/grocery/purchase", methods=["POST"])
@role_required(["owner", "staff"])
def log_grocery_purchase():
    """
    POST /api/food/grocery/purchase
    Logs a grocery purchase and automatically increments targets current_stock!
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    schema = GroceryPurchaseSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    item = GroceryItem.query.filter_by(id=data["item_id"], pg_id=pg_id, deleted_at=None).first()
    if not item:
        return error_response(message="Target Grocery Item not found", status_code=404)

    try:
        total_cost = Decimal(str(data["quantity"])) * Decimal(str(data["cost_per_unit"]))
        purchase = GroceryPurchase(
            pg_id=pg_id,
            item_id=data["item_id"],
            quantity=data["quantity"],
            cost_per_unit=data["cost_per_unit"],
            total_cost=total_cost,
            purchased_by=user.id,
            invoice_photo=json_data.get("invoice_photo"),
            notes=json_data.get("notes")
        )

        # Automatically update main stock parameters in transaction
        item.current_stock += Decimal(str(data["quantity"]))
        item.cost_per_unit = Decimal(str(data["cost_per_unit"]))
        item.last_restocked_at = datetime.datetime.utcnow()

        db.session.add(purchase)
        db.session.add(item)
        db.session.commit()

        return created_response(data=schema.dump(purchase), message="Grocery purchase logged. Stock levels updated.")
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to log purchase", errors={"error": str(e)}, status_code=500)

@food_bp.route("/grocery/purchases", methods=["GET"])
@role_required(["owner", "staff"])
def get_purchase_history():
    """GET /api/food/grocery/purchases"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 10, type=int)

    query = GroceryPurchase.query.filter_by(pg_id=pg_id)
    paginated_data = query.order_by(GroceryPurchase.purchased_at.desc()).paginate(page=page, per_page=per_page, error_out=False)

    schema = GroceryPurchaseSchema(many=True)
    payload = {
        "purchases": schema.dump(paginated_data.items),
        "total": paginated_data.total,
        "page": paginated_data.page,
        "pages": paginated_data.pages
    }
    return success_response(data=payload, message="Purchase history loaded")

@food_bp.route("/grocery/low-stock", methods=["GET"])
@role_required(["owner", "staff"])
def get_low_stock():
    """GET /api/food/grocery/low-stock"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    # Filter items that fall below minimum alert stocks
    low_stock_items = GroceryItem.query.filter(
        GroceryItem.pg_id == pg_id,
        GroceryItem.current_stock <= GroceryItem.minimum_stock_alert,
        GroceryItem.deleted_at == None
    ).all()

    schema = GroceryItemSchema(many=True)
    return success_response(data=schema.dump(low_stock_items), message="Low stock items retrieved")

@food_bp.route("/grocery/usage", methods=["GET"])
@role_required(["owner", "staff"])
def get_grocery_usage():
    """GET /api/food/grocery/usage"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    usages = GroceryUsage.query.filter(
        GroceryUsage.pg_id == pg_id,
        GroceryUsage.deleted_at == None
    ).order_by(GroceryUsage.created_at.desc()).limit(100).all()

    schema = GroceryUsageSchema(many=True)
    return success_response(data=schema.dump(usages), message="Usage history retrieved")

@food_bp.route("/grocery/usage", methods=["POST"])
@role_required(["owner", "staff"])
def log_grocery_usage():
    """POST /api/food/grocery/usage"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    schema = GroceryUsageSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    item = GroceryItem.query.filter_by(id=data["item_id"], pg_id=pg_id, deleted_at=None).first()
    if not item:
        return error_response(message="Grocery item not found", status_code=404)

    qty = Decimal(str(data["quantity_used"]))
    if qty <= 0:
        return error_response(message="Quantity must be greater than zero", status_code=400)

    if item.current_stock < qty:
        return error_response(message="Insufficient stock to deduct", status_code=400)

    try:
        usage = GroceryUsage(
            pg_id=pg_id,
            item_id=item.id,
            quantity_used=qty,
            date=data["date"],
            logged_by=user.id,
            notes=json_data.get("notes")
        )
        
        # Deduct stock
        item.current_stock -= qty

        db.session.add(usage)
        db.session.commit()
        return created_response(data=schema.dump(usage), message=f"Logged usage of {qty} {item.unit} {item.name}")
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to log usage", errors={"error": str(e)}, status_code=500)

# ==========================================
# FEEDBACK SYSTEM
# ==========================================

@food_bp.route("/feedback", methods=["POST"])
@role_required("resident")
def submit_feedback():
    """POST /api/food/feedback"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    schema = MealFeedbackSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    try:
        feedback = MealFeedback(
            resident_id=user.id,
            pg_id=pg_id,
            date=data["date"],
            meal_type=data["meal_type"],
            rating=data["rating"],
            comment=json_data.get("comment")
        )
        db.session.add(feedback)
        db.session.commit()
        return created_response(data=schema.dump(feedback), message="Thank you! Your feedback has been recorded.")
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to submit feedback", errors={"error": str(e)}, status_code=500)

@food_bp.route("/feedback/summary", methods=["GET"])
@pg_member_required
def get_feedback_summary():
    """GET /api/food/feedback/summary"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    # Aggregated rating parameters
    feedbacks = MealFeedback.query.filter_by(pg_id=pg_id).order_by(MealFeedback.created_at.desc()).limit(30).all()
    
    # Calculate average scores per meal type
    stats_query = db.session.query(
        MealFeedback.meal_type,
        func.avg(MealFeedback.rating).label("avg_rating")
    ).filter(MealFeedback.pg_id == pg_id).group_by(MealFeedback.meal_type).all()

    avg_ratings = {
        "breakfast": 0.0,
        "lunch": 0.0,
        "dinner": 0.0
    }
    for row in stats_query:
        if row.meal_type in avg_ratings:
            avg_ratings[row.meal_type] = round(float(row.avg_rating or 0.0), 1)

    schema = MealFeedbackSchema(many=True)
    payload = {
        "avg_ratings": avg_ratings,
        "recent_feedback": schema.dump(feedbacks)
    }

    return success_response(data=payload, message="Feedback summary compiled")

# ==========================================
# WEEKLY FOOD MENU
# ==========================================

@food_bp.route("/menu", methods=["GET"])
@pg_member_required
def get_food_menu():
    """GET /api/food/menu"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    menus = WeeklyFoodMenu.query.filter_by(pg_id=pg_id, deleted_at=None).order_by(WeeklyFoodMenu.day_of_week.asc()).all()
    schema = WeeklyFoodMenuSchema(many=True)
    return success_response(data=schema.dump(menus), message="Food menu retrieved successfully")

@food_bp.route("/menu", methods=["POST", "PUT"])
@role_required(["owner", "staff"])
def save_food_menu():
    """POST /api/food/menu - Save/Update a specific day's menu"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    schema = WeeklyFoodMenuSchema()

    try:
        data = schema.load(json_data)
    except ValidationError as err:
        return error_response(message="Validation failed", errors=err.messages, status_code=400)

    try:
        target_day = data["day_of_week"]
        # check if exists
        menu = WeeklyFoodMenu.query.filter_by(pg_id=pg_id, day_of_week=target_day, deleted_at=None).first()
        if not menu:
            menu = WeeklyFoodMenu(pg_id=pg_id, day_of_week=target_day)

        menu.breakfast_items = data.get("breakfast_items")
        menu.lunch_items = data.get("lunch_items")
        menu.dinner_items = data.get("dinner_items")
        menu.breakfast_price = data.get("breakfast_price", 0.0)
        menu.lunch_price = data.get("lunch_price", 0.0)
        menu.dinner_price = data.get("dinner_price", 0.0)

        db.session.add(menu)
        db.session.commit()
        return success_response(data=schema.dump(menu), message="Food menu updated successfully")
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to save food menu", errors={"error": str(e)}, status_code=500)


# ==========================================
# FCM NOTIFICATIONS & SCHEDULER SETTINGS
# ==========================================

@food_bp.route("/notifications/register-token", methods=["POST"])
@pg_member_required
def register_device_token():
    """
    POST /api/food/notifications/register-token
    Register/Update the user's FCM device token for push notifications
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    fcm_token = json_data.get("fcm_token", "").strip()
    device_type = json_data.get("device_type", "web").strip()

    if not fcm_token:
        return error_response(message="fcm_token is required", status_code=400)

    try:
        # Check if this token is already registered to anyone
        existing = UserDeviceToken.query.filter_by(fcm_token=fcm_token).first()
        if existing:
            if existing.user_id != user.id:
                existing.user_id = user.id
                existing.device_type = device_type
                db.session.add(existing)
                db.session.commit()
            return success_response(message="FCM device token already registered")

        # Create new token mapping
        new_token = UserDeviceToken(
            user_id=user.id,
            fcm_token=fcm_token,
            device_type=device_type
        )
        db.session.add(new_token)
        db.session.commit()
        return success_response(message="FCM device token registered successfully")
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to register device token", errors={"error": str(e)}, status_code=500)


@food_bp.route("/settings/notification", methods=["GET"])
@role_required(["owner", "staff"])
def get_notification_settings():
    """
    GET /api/food/settings/notification
    Retrieve current PG daily menu notification dispatch timing
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    plan = MealPlan.query.filter_by(pg_id=pg_id).first()
    if not plan:
        return error_response(message="Meal Plan settings not configured for this PG", status_code=404)

    t_str = plan.menu_notification_time.strftime("%H:%M") if plan.menu_notification_time else "21:00"

    return success_response(
        data={"menu_notification_time": t_str},
        message="Notification settings retrieved"
    )


@food_bp.route("/settings/notification", methods=["POST"])
@role_required(["owner", "staff"])
def save_notification_settings():
    """
    POST /api/food/settings/notification
    Save/Update dynamic daily menu notification dispatch timing for PG
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    time_str = json_data.get("menu_notification_time", "").strip()

    if not time_str:
        return error_response(message="menu_notification_time is required", status_code=400)

    try:
        # Resolve dynamic HH:MM
        h, m = map(int, time_str.split(":"))
        time_obj = datetime.time(h, m)
    except Exception:
        return error_response(message="Invalid time format. Use HH:MM", status_code=400)

    try:
        plan = MealPlan.query.filter_by(pg_id=pg_id).first()
        if not plan:
            plan = MealPlan(pg_id=pg_id)

        plan.menu_notification_time = time_obj
        db.session.add(plan)
        db.session.commit()

        return success_response(
            data={"menu_notification_time": time_str},
            message="Daily menu RSVP dispatch timing updated successfully"
        )
    except Exception as e:
        db.session.rollback()
        return error_response(message="Failed to save notification settings", errors={"error": str(e)}, status_code=500)


@food_bp.route("/notifications/send-custom", methods=["POST"])
@role_required(["owner", "staff"])
def send_custom_notification():
    """
    POST /api/food/notifications/send-custom
    Send a custom push notification to all residents, a specific room, or a specific resident in the PG.
    """
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)

    json_data = request.get_json() or {}
    title = json_data.get("title", "").strip()
    body = json_data.get("body", "").strip()
    target_type = json_data.get("target_type", "all").strip().lower() # all, resident, room
    target_value = json_data.get("target_value", "").strip() # user_id or room_number

    if not title or not body:
        return error_response(message="Both 'title' and 'body' are required", status_code=400)

    try:
        from app.models.notification import UserDeviceToken
        from app.models.resident import ResidentProfile
        from app.models.user import User

        if target_type == "resident":
            if not target_value:
                return error_response(message="Resident ID is required for resident target", status_code=400)
            token_records = UserDeviceToken.query.filter_by(user_id=target_value).all()
        elif target_type == "room":
            if not target_value:
                return error_response(message="Room number is required for room target", status_code=400)
            # Find all active residents in this room
            residents = ResidentProfile.query.filter_by(pg_id=pg_id).all()
            room_user_ids = [r.user_id for r in residents if r.room and r.room.room_number.lower() == target_value.lower()]
            if not room_user_ids:
                return error_response(message=f"No residents found in room '{target_value}'", status_code=404)
            token_records = UserDeviceToken.query.filter(UserDeviceToken.user_id.in_(room_user_ids)).all()
        else:
            # Broadcast to all active residents in this PG
            all_users = User.query.filter_by(pg_id=pg_id, role="resident", deleted_at=None).all()
            all_user_ids = [u.id for u in all_users]
            if not all_user_ids:
                return error_response(message="No residents found in this PG", status_code=404)
            token_records = UserDeviceToken.query.filter(UserDeviceToken.user_id.in_(all_user_ids)).all()

        fcm_tokens = [t.fcm_token for t in token_records]
        if not fcm_tokens:
            return error_response(message="No registered FCM device tokens found for target recipients", status_code=404)

        # Trigger multicast Firebase push alert
        from app.utils.scheduler import init_firebase
        from firebase_admin import messaging
        from urllib.parse import quote

        if not init_firebase():
            return error_response(message="Firebase SDK could not be initialized", status_code=500)

        click_url = f"/dashboard?openNotifications=true&title={quote(title)}&body={quote(body)}"
        message = messaging.MulticastMessage(
            tokens=fcm_tokens,
            notification=messaging.Notification(
                title=title,
                body=body,
            ),
            data={
                "click_action": click_url,
                "type": "custom_broadcast"
            }
        )

        response = messaging.send_each_for_multicast(message)
        return success_response(data={
            "success_count": response.success_count,
            "failure_count": response.failure_count
        }, message=f"Custom push successfully sent! Success: {response.success_count}, Failed: {response.failure_count}")

    except Exception as e:
        return error_response(message="Failed to send custom notification", errors={"error": str(e)}, status_code=500)



# ==========================================
# DAILY OPERATIONS CONSOLE (industrial rebuild)
# Headcount board, confirmations register, guest meals,
# token verify, feedback log, cut-off settings, week menu.
# ==========================================

MEAL_TYPES = ("breakfast", "lunch", "dinner")
# MealToken.status -> register status shown to operators
REGISTER_STATUS = {"pending": "confirmed", "claimed": "claimed",
                   "cancelled": "skipped", "missed": "missed"}


def _ist_now():
    try:
        from zoneinfo import ZoneInfo
        return datetime.datetime.now(ZoneInfo("Asia/Kolkata")).replace(tzinfo=None)
    except Exception:
        return datetime.datetime.utcnow() + datetime.timedelta(hours=5, minutes=30)


def _parse_date(value, default=None):
    if not value:
        return default
    try:
        return datetime.datetime.strptime(value, "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return None


def _meal_plan_or_default(pg_id):
    plan = MealPlan.query.filter_by(pg_id=pg_id).first()
    if not plan:
        plan = MealPlan(pg_id=pg_id, breakfast_time=datetime.time(8, 0),
                        lunch_time=datetime.time(13, 0), dinner_time=datetime.time(20, 0),
                        monthly_meal_cost=3000.0, per_meal_cost=50.0)
        db.session.add(plan)
        db.session.commit()
    return plan


def _cutoff_for(plan, meal_type):
    """Configured cut-off, else meal time minus 2 hours."""
    cutoff = getattr(plan, f"{meal_type}_cutoff", None)
    if cutoff:
        return cutoff
    meal_time = getattr(plan, f"{meal_type}_time", None) or datetime.time(8, 0)
    base = datetime.datetime.combine(datetime.date.today(), meal_time)
    return (base - datetime.timedelta(hours=2)).time()


def _guest_unit_charge(plan):
    charge = float(plan.guest_meal_charge or 0)
    return charge if charge > 0 else float(plan.per_meal_cost or 0)


def _room_number_for(user_id):
    from app.models.resident import ResidentProfile
    profile = ResidentProfile.query.filter_by(user_id=user_id).first()
    return profile.room.room_number if profile and profile.room else None


@food_bp.route("/operations", methods=["GET"])
@pg_member_required
def get_operations_board():
    """Cook's live headcount board + KPI totals for one date (default today IST)."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    target = _parse_date(request.args.get("date"), _ist_now().date())
    if target is None:
        return error_response(message="Invalid date. Use YYYY-MM-DD", status_code=400)
    plan = _meal_plan_or_default(pg_id)
    now = _ist_now()
    meals = {}
    totals = {"confirmed": 0, "claimed": 0, "skipped": 0, "missed": 0,
              "guest_approved": 0, "guest_pending": 0, "remaining": 0}
    for meal in MEAL_TYPES:
        q = MealToken.query.filter_by(pg_id=pg_id, date=target, meal_type=meal)
        if user.role == "resident":
            q = q.filter_by(resident_id=user.id)
        counts = {st: q.filter_by(status=st).count()
                  for st in ("pending", "claimed", "cancelled", "missed")}
        gq = GuestMealRequest.query.filter_by(pg_id=pg_id, date=target, meal_type=meal)
        if user.role == "resident":
            gq = gq.filter_by(resident_id=user.id)
        guest_approved = sum(g.guest_count for g in gq.filter_by(status="approved").all())
        guest_pending = gq.filter_by(status="pending").count()
        cutoff = _cutoff_for(plan, meal)
        cutoff_dt = datetime.datetime.combine(target, cutoff)
        confirmed = counts["pending"] + counts["claimed"]
        meals[meal] = {
            "meal_type": meal,
            "enabled": bool(getattr(plan, f"{meal}_enabled", True)),
            "meal_time": (getattr(plan, f"{meal}_time").strftime("%H:%M")
                          if getattr(plan, f"{meal}_time", None) else None),
            "cutoff_time": cutoff.strftime("%H:%M"),
            "cutoff_state": "closed" if now >= cutoff_dt else "open",
            "confirmed": confirmed,
            "claimed": counts["claimed"],
            "remaining": counts["pending"],
            "skipped": counts["cancelled"],
            "missed": counts["missed"],
            "guest_approved": guest_approved,
            "guest_pending": guest_pending,
            # Plates the kitchen must still produce for this meal.
            "plates_to_prepare": counts["pending"] + guest_approved,
        }
        totals["confirmed"] += confirmed
        totals["claimed"] += counts["claimed"]
        totals["skipped"] += counts["cancelled"]
        totals["missed"] += counts["missed"]
        totals["guest_approved"] += guest_approved
        totals["guest_pending"] += guest_pending
        totals["remaining"] += counts["pending"]
    return success_response(data={
        "date": target.isoformat(), "meals": meals, "totals": totals,
        "guest_unit_charge": _guest_unit_charge(plan),
        "server_time_ist": now.strftime("%Y-%m-%d %H:%M"),
    }, message="Operations board loaded")


@food_bp.route("/confirmations", methods=["GET"])
@pg_member_required
def get_confirmations():
    """Meal confirmations register: tokens + approved guest meals.
    Filters: date / date_from / date_to, meal_type, status
    (confirmed|skipped|claimed|missed|guest), search. Paginated."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    page = max(request.args.get("page", 1, type=int), 1)
    per_page = min(max(request.args.get("per_page", 50, type=int), 1), 500)
    meal = (request.args.get("meal_type") or "").strip().lower()
    status = (request.args.get("status") or "").strip().lower()
    search = (request.args.get("search") or "").strip().lower()
    single = _parse_date(request.args.get("date"))
    date_from = _parse_date(request.args.get("date_from"), single)
    date_to = _parse_date(request.args.get("date_to"), single)
    if (request.args.get("date") and single is None) or \
       (request.args.get("date_from") and date_from is None) or \
       (request.args.get("date_to") and date_to is None):
        return error_response(message="Invalid date. Use YYYY-MM-DD", status_code=400)

    rows = []
    if status != "guest":
        q = MealToken.query.filter_by(pg_id=pg_id)
        if user.role == "resident":
            q = q.filter_by(resident_id=user.id)
        if date_from:
            q = q.filter(MealToken.date >= date_from)
        if date_to:
            q = q.filter(MealToken.date <= date_to)
        if meal in MEAL_TYPES:
            q = q.filter_by(meal_type=meal)
        token_status = {v: k for k, v in REGISTER_STATUS.items()}.get(status)
        if token_status:
            q = q.filter_by(status=token_status)
        for t in q.order_by(MealToken.date.desc(), MealToken.meal_type).limit(2000).all():
            name = t.resident.name if t.resident else "Guest/Outsider"
            if search and search not in name.lower() and search not in (t.token_code or ""):
                continue
            rows.append({
                "id": t.id, "kind": "token", "resident_id": t.resident_id,
                "resident_name": name, "room_number": _room_number_for(t.resident_id) if t.resident_id else None,
                "meal_type": t.meal_type, "date": t.date.isoformat(),
                "status": REGISTER_STATUS.get(t.status, t.status),
                "token_code": t.token_code,
                "claimed_at": t.claimed_at.isoformat() if t.claimed_at else None,
                "notes": t.notes, "guest_count": 0, "charge_amount": 0,
            })
    if status in ("", "guest"):
        gq = GuestMealRequest.query.filter_by(pg_id=pg_id, status="approved")
        if user.role == "resident":
            gq = gq.filter_by(resident_id=user.id)
        if date_from:
            gq = gq.filter(GuestMealRequest.date >= date_from)
        if date_to:
            gq = gq.filter(GuestMealRequest.date <= date_to)
        if meal in MEAL_TYPES:
            gq = gq.filter_by(meal_type=meal)
        for g in gq.order_by(GuestMealRequest.date.desc()).limit(500).all():
            name = g.resident.name if g.resident else "Unknown"
            if search and search not in name.lower() and search not in (g.guest_name or "").lower():
                continue
            rows.append({
                "id": g.id, "kind": "guest", "resident_id": g.resident_id,
                "resident_name": name, "room_number": _room_number_for(g.resident_id),
                "meal_type": g.meal_type, "date": g.date.isoformat(),
                "status": "guest", "token_code": None, "claimed_at": None,
                "notes": g.guest_name or g.notes, "guest_count": g.guest_count,
                "charge_amount": float(g.charge_amount or 0),
            })
    rows.sort(key=lambda r: (r["date"], r["meal_type"]), reverse=True)
    total = len(rows)
    start = (page - 1) * per_page
    return success_response(data={
        "items": rows[start:start + per_page], "total": total,
        "page": page, "pages": max(1, (total + per_page - 1) // per_page),
    }, message="Confirmations loaded")


@food_bp.route("/tokens/verify", methods=["POST"])
@role_required(["owner", "staff"])
def verify_token():
    """QR/code verify: enter or scan a token code -> marks claimed.
    Duplicate claims are rejected with 409."""
    return claim_token()


@food_bp.route("/guest-meals", methods=["GET"])
@pg_member_required
def list_guest_meals():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    q = GuestMealRequest.query.filter_by(pg_id=pg_id)
    if user.role == "resident":
        q = q.filter_by(resident_id=user.id)
    status = (request.args.get("status") or "").strip().lower()
    if status in ("pending", "approved", "rejected"):
        q = q.filter_by(status=status)
    rows = q.order_by(GuestMealRequest.date.desc(), GuestMealRequest.created_at.desc()).limit(300).all()
    out = []
    for g in rows:
        d = g.to_dict()
        d["room_number"] = _room_number_for(g.resident_id)
        out.append(d)
    return success_response(data=out, message="Guest meals loaded")


@food_bp.route("/guest-meals", methods=["POST"])
@pg_member_required
def create_guest_meal():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    data = request.get_json() or {}
    meal = (data.get("meal_type") or "").strip().lower()
    if meal not in MEAL_TYPES:
        return error_response(message="meal_type must be breakfast, lunch, or dinner", status_code=400)
    target = _parse_date(data.get("date"), _ist_now().date())
    if target is None:
        return error_response(message="Invalid date. Use YYYY-MM-DD", status_code=400)
    try:
        guest_count = int(data.get("guest_count") or 1)
    except (TypeError, ValueError):
        return error_response(message="guest_count must be a number", status_code=400)
    if guest_count < 1 or guest_count > 20:
        return error_response(message="guest_count must be between 1 and 20", status_code=400)
    resident_id = user.id
    if user.role in ("owner", "staff") and data.get("resident_id"):
        resident = User.query.filter_by(id=data["resident_id"], pg_id=pg_id, role="resident").first()
        if not resident:
            return error_response(message="Resident not found in this PG", status_code=404)
        resident_id = resident.id
    plan = _meal_plan_or_default(pg_id)
    guest = GuestMealRequest(
        pg_id=pg_id, resident_id=resident_id,
        guest_name=(data.get("guest_name") or "").strip() or None,
        meal_type=meal, date=target, guest_count=guest_count,
        charge_amount=Decimal(str(_guest_unit_charge(plan))) * guest_count,
        status="pending", notes=(data.get("notes") or "").strip() or None,
    )
    db.session.add(guest)
    db.session.flush()
    log_audit(user, "guest_meal_requested", "guest_meal", guest.id,
              f"Guest {meal} requested ({guest_count} guest(s)) for {target.isoformat()}",
              pg_id=pg_id)
    db.session.commit()
    return created_response(data=guest.to_dict(), message="Guest meal request submitted for approval")


def _decide_guest_meal(guest_id, approve):
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    guest = GuestMealRequest.query.filter_by(id=guest_id, pg_id=pg_id).first()
    if not guest:
        return error_response(message="Guest meal request not found", status_code=404)
    if guest.status != "pending":
        return error_response(
            message=f"Guest meal already {guest.status}; it cannot be decided again",
            status_code=409)
    guest.status = "approved" if approve else "rejected"
    guest.decided_by = user.id
    guest.decided_at = datetime.datetime.utcnow()
    charge = None
    if approve:
        from app.models.resident import ResidentProfile
        from app.models.financials import OtherCharge
        profile = ResidentProfile.query.filter_by(user_id=guest.resident_id, pg_id=pg_id).first()
        if not profile:
            db.session.rollback()
            return error_response(
                message="Resident profile not found; cannot post the guest charge",
                status_code=400)
        charge = OtherCharge(
            pg_id=pg_id, resident_id=profile.id, charge_type="guest_fee",
            description=(f"Guest {guest.meal_type} on {guest.date.isoformat()} "
                         f"({guest.guest_count} guest(s)"
                         f"{': ' + guest.guest_name if guest.guest_name else ''})"),
            amount=guest.charge_amount, charge_date=guest.date, is_recurring=False,
        )
        db.session.add(charge)
        db.session.flush()
        guest.other_charge_id = charge.id
    log_audit(user, "guest_meal_approved" if approve else "guest_meal_rejected",
              "guest_meal", guest.id,
              f"Guest {guest.meal_type} for {guest.resident.name if guest.resident else 'resident'} "
              f"{'approved' if approve else 'rejected'}"
              + (f"; charge ₹{float(guest.charge_amount):.0f} added" if approve else ""),
              pg_id=pg_id)
    db.session.commit()
    data = guest.to_dict()
    data["other_charge_id"] = charge.id if charge else guest.other_charge_id
    return success_response(data=data, message=(
        "Guest meal approved; charge added to the resident" if approve
        else "Guest meal rejected"))


@food_bp.route("/guest-meals/<guest_id>/approve", methods=["POST"])
@role_required(["owner", "staff"])
def approve_guest_meal(guest_id):
    return _decide_guest_meal(guest_id, approve=True)


@food_bp.route("/guest-meals/<guest_id>/reject", methods=["POST"])
@role_required(["owner", "staff"])
def reject_guest_meal(guest_id):
    return _decide_guest_meal(guest_id, approve=False)


@food_bp.route("/feedback", methods=["GET"])
@pg_member_required
def list_feedback():
    """Feedback log with real average rating. Residents see only their own."""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    q = MealFeedback.query.filter_by(pg_id=pg_id)
    if user.role == "resident":
        q = q.filter_by(resident_id=user.id)
    meal = (request.args.get("meal_type") or "").strip().lower()
    if meal in MEAL_TYPES:
        q = q.filter_by(meal_type=meal)
    page = max(request.args.get("page", 1, type=int), 1)
    per_page = min(max(request.args.get("per_page", 50, type=int), 1), 500)
    total = q.count()
    avg = db.session.query(func.avg(MealFeedback.rating)).filter(
        MealFeedback.pg_id == pg_id,
        *([MealFeedback.meal_type == meal] if meal in MEAL_TYPES else []),
        *([MealFeedback.resident_id == user.id] if user.role == "resident" else []),
    ).scalar()
    rows = q.order_by(MealFeedback.date.desc(), MealFeedback.created_at.desc()) \
            .offset((page - 1) * per_page).limit(per_page).all()
    items = [{
        "id": f.id, "resident_id": f.resident_id,
        "resident_name": f.resident.name if f.resident else "Unknown",
        "room_number": _room_number_for(f.resident_id),
        "date": f.date.isoformat(), "meal_type": f.meal_type,
        "rating": f.rating, "comment": f.comment,
        "created_at": f.created_at.isoformat() if f.created_at else None,
    } for f in rows]
    return success_response(data={
        "items": items, "total": total, "page": page,
        "average_rating": round(float(avg), 2) if avg is not None else None,
    }, message="Feedback loaded")


@food_bp.route("/settings/cutoffs", methods=["GET"])
@pg_member_required
def get_cutoff_settings():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    plan = _meal_plan_or_default(pg_id)
    return success_response(data={
        **{f"{m}_cutoff": _cutoff_for(plan, m).strftime("%H:%M") for m in MEAL_TYPES},
        **{f"{m}_time": (getattr(plan, f"{m}_time").strftime("%H:%M")
                         if getattr(plan, f"{m}_time", None) else None) for m in MEAL_TYPES},
        "guest_meal_charge": float(plan.guest_meal_charge or 0),
        "per_meal_cost": float(plan.per_meal_cost or 0),
        "effective_guest_charge": _guest_unit_charge(plan),
    }, message="Cut-off settings loaded")


@food_bp.route("/settings/cutoffs", methods=["PUT"])
@role_required(["owner", "staff"])
def update_cutoff_settings():
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    data = request.get_json() or {}
    plan = _meal_plan_or_default(pg_id)
    for meal in MEAL_TYPES:
        value = data.get(f"{meal}_cutoff")
        if value:
            try:
                parsed = datetime.datetime.strptime(str(value).strip(), "%H:%M").time()
            except ValueError:
                return error_response(message=f"{meal}_cutoff must be HH:MM", status_code=400)
            setattr(plan, f"{meal}_cutoff", parsed)
    if data.get("guest_meal_charge") is not None:
        try:
            charge = float(data["guest_meal_charge"])
        except (TypeError, ValueError):
            return error_response(message="guest_meal_charge must be a number", status_code=400)
        if charge < 0:
            return error_response(message="guest_meal_charge cannot be negative", status_code=400)
        plan.guest_meal_charge = charge
    log_audit(user, "cutoffs_updated", "meal_plan", plan.id,
              "Meal confirmation cut-off settings updated", pg_id=pg_id)
    db.session.commit()
    return get_cutoff_settings()


@food_bp.route("/menu/week", methods=["PUT"])
@role_required(["owner", "staff"])
def save_menu_week():
    """Save the full 7-day menu grid in one call: {days: [{day_of_week, ...}]}"""
    user, pg_id = get_current_user_and_pg()
    if not user or not pg_id:
        return error_response(message="Active PG association required", status_code=403)
    days = (request.get_json() or {}).get("days") or []
    if not isinstance(days, list) or not days:
        return error_response(message="days list is required", status_code=400)
    saved = []
    for entry in days:
        try:
            dow = int(entry.get("day_of_week"))
        except (TypeError, ValueError):
            return error_response(message="Each day needs day_of_week 0-6", status_code=400)
        if dow < 0 or dow > 6:
            return error_response(message="day_of_week must be 0 (Mon) to 6 (Sun)", status_code=400)
        menu = WeeklyFoodMenu.query.filter_by(
            pg_id=pg_id, day_of_week=dow, deleted_at=None).first()
        if not menu:
            menu = WeeklyFoodMenu(pg_id=pg_id, day_of_week=dow)
            db.session.add(menu)
        for field in ("breakfast_items", "lunch_items", "dinner_items"):
            if field in entry:
                setattr(menu, field, (entry.get(field) or "").strip() or None)
        saved.append(menu)
    log_audit(user, "menu_updated", "weekly_menu", pg_id,
              f"Weekly menu saved ({len(saved)} day(s))", pg_id=pg_id)
    db.session.commit()
    schema = WeeklyFoodMenuSchema(many=True)
    return success_response(data=schema.dump(saved), message="Weekly menu saved")

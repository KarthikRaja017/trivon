import os
import datetime
from apscheduler.schedulers.background import BackgroundScheduler
from firebase_admin import credentials, initialize_app, messaging

def init_firebase():
    """Initializes the Firebase Admin SDK if not already initialized."""
    try:
        from firebase_admin import get_app
        get_app()
        return True
    except ValueError:
        pass

    # Try loading from credentials environment variable or fallback file
    cred_json = os.getenv("FIREBASE_CREDENTIALS")
    if cred_json:
        try:
            import json
            cred_dict = json.loads(cred_json)
            cred = credentials.Certificate(cred_dict)
            initialize_app(cred)
            print("[OK] Firebase Admin initialized successfully from env variable.")
            return True
        except Exception as e:
            print(f"[ERROR] Failed to initialize Firebase from env variable: {e}")

    # Fallback to key file in instance/firebase-service-account.json
    service_account_path = os.path.join("instance", "firebase-service-account.json")
    if os.path.exists(service_account_path):
        try:
            cred = credentials.Certificate(service_account_path)
            initialize_app(cred)
            print(f"[OK] Firebase Admin initialized successfully from {service_account_path}")
            return True
        except Exception as e:
            print(f"[ERROR] Failed to initialize Firebase from key file: {e}")
            return False

    print("[WARN] Firebase credentials not found. Push notifications will be skipped.")
    return False

# Setup background scheduler instance
scheduler = BackgroundScheduler()

def init_scheduler(app):
    """Initializes and starts the background scheduler."""
    # Try initializing Firebase
    init_firebase()

    # Prevent duplicate active jobs on server hot-reloads
    if not scheduler.running:
        scheduler.add_job(
            func=check_and_send_daily_notifications,
            trigger="interval",
            minutes=1, # Polling every 1 minute!
            args=[app],
            id="daily_menu_notification_check",
            replace_existing=True
        )
        scheduler.start()
        print("[OK] Background Daily Scheduler started successfully!")

def check_and_send_daily_notifications(app):
    """
    Periodic cron job checking all PGs' menu notification settings.
    Dispatches push alerts to opted-in residents containing tomorrow's menu.
    """
    with app.app_context():
        now = datetime.datetime.now()
        current_time = now.time()
        
        # Imports are placed inside function to prevent circular dependency
        from app.models.food import MealPlan, WeeklyFoodMenu, ResidentMealPlan
        from app.models.notification import UserDeviceToken

        plans = MealPlan.query.all()
        for plan in plans:
            notif_time = plan.menu_notification_time
            if not notif_time:
                continue

            # Convert both to datetime on today's date to calculate time difference
            dummy_date = now.date()
            dt_now = datetime.datetime.combine(dummy_date, current_time)
            dt_plan = datetime.datetime.combine(dummy_date, notif_time)

            # Trigger if plan time falls in the current 1-minute window
            diff_seconds = (dt_now - dt_plan).total_seconds()
            if 0 <= diff_seconds < 60:
                print(f"[Cron] Triggering daily menu notification for PG {plan.pg_id}...")

                # Fetch tomorrow's date & weekday
                tomorrow = now + datetime.timedelta(days=1)
                tomorrow_weekday = tomorrow.weekday() # 0 = Monday, ..., 6 = Sunday
                tomorrow_date_str = tomorrow.strftime("%Y-%m-%d")

                # Fetch tomorrow's menu
                menu = WeeklyFoodMenu.query.filter_by(pg_id=plan.pg_id, day_of_week=tomorrow_weekday, deleted_at=None).first()
                if not menu:
                    print(f"[Cron] No menu configured for tomorrow (day {tomorrow_weekday}) in PG {plan.pg_id}. Skipping.")
                    continue

                breakfast = menu.breakfast_items or ""
                lunch = menu.lunch_items or ""

                if not breakfast and not lunch:
                    print(f"[Cron] Tomorrow's menu has no items in PG {plan.pg_id}. Skipping.")
                    continue

                # Formulate push body
                menu_parts = []
                if breakfast:
                    menu_parts.append(f"🌅 Breakfast: {breakfast}")
                if lunch:
                    menu_parts.append(f"☀️ Lunch: {lunch}")

                menu_summary = " · ".join(menu_parts)
                body_msg = f"{menu_summary}. Tap to Claim or Decline tomorrow's meal tokens!"

                # Fetch active opted-in residents
                residents = ResidentMealPlan.query.filter_by(pg_id=plan.pg_id, is_active=True).all()
                resident_ids = [r.resident_id for r in residents if (r.breakfast_opted or r.lunch_opted)]

                if not resident_ids:
                    print(f"[Cron] No active opted-in residents for tomorrow's meals in PG {plan.pg_id}.")
                    continue

                # Retrieve active FCM tokens
                token_records = UserDeviceToken.query.filter(UserDeviceToken.user_id.in_(resident_ids)).all()
                fcm_tokens = [t.fcm_token for t in token_records]

                if not fcm_tokens:
                    print(f"[Cron] No registered FCM device tokens for opted-in residents in PG {plan.pg_id}.")
                    continue

                # Send Firebase multicast push notification
                try:
                    if not init_firebase():
                        print("[Cron] Firebase SDK not initialized. Skipping broadcast.")
                        continue

                    from urllib.parse import quote
                    title_str = "Tomorrow's Co-living Menu is Out! 🍽️"
                    click_url = f"/dashboard?openNotifications=true&title={quote(title_str)}&body={quote(body_msg)}"
                    message = messaging.MulticastMessage(
                        tokens=fcm_tokens,
                        notification=messaging.Notification(
                            title=title_str,
                            body=body_msg,
                        ),
                        data={
                            "click_action": click_url,
                            "type": "meal_rsvp",
                            "date": tomorrow_date_str
                        },
                    )
                    response = messaging.send_each_for_multicast(message)
                    print(f"[Cron] Push alerts successfully dispatched! Success: {response.success_count}, Failed: {response.failure_count}")
                except Exception as e:
                    print(f"[Cron] [ERROR] Failed to send push alerts: {e}")

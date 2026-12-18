import sys
import os
sys.path.insert(0, r"d:\orynez\backend")

from app import create_app
from app.extensions import db
from sqlalchemy import text
from datetime import datetime

app = create_app()
with app.app_context():
    print("Altering pg_properties table...")
    try:
        db.session.execute(text("ALTER TABLE pg_properties ADD COLUMN subscription_plan VARCHAR(20) NOT NULL DEFAULT 'free'"))
        db.session.execute(text("ALTER TABLE pg_properties ADD COLUMN subscription_start_date DATETIME"))
        db.session.execute(text("ALTER TABLE pg_properties ADD COLUMN subscription_end_date DATETIME"))
        
        # Give existing active properties a default start date of now
        now = datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')
        db.session.execute(text(f"UPDATE pg_properties SET subscription_start_date = '{now}' WHERE approval_status = 'active'"))
        
        db.session.commit()
        print("Schema altered successfully.")
    except Exception as e:
        print("Error altering schema (maybe columns already exist?):", e)

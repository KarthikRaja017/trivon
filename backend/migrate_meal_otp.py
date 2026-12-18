"""
migrate_meal_otp.py
-------------------
Run this script once to:
1. Alter the resident_profiles table to add the meal_otp column (if not exists).
2. Backfill all existing residents who have no meal_otp with a unique 4-digit OTP.
3. Alter the meal_tokens table to change token_code from VARCHAR(6) to VARCHAR(4)
   (existing longer codes are truncated to 4 chars — you may want to regenerate tokens instead).

Usage:
    python migrate_meal_otp.py
"""
import random
import os
from app import create_app
from app.extensions import db


def generate_unique_otp(existing_otps: set) -> str:
    while True:
        otp = str(random.randint(1000, 9999))
        if otp not in existing_otps:
            return otp


def main():
    print("Initializing Flask App Context...")
    app = create_app("development")

    with app.app_context():
        print("\n[Step 1] Adding meal_otp column to resident_profiles (if not already present)...")
        try:
            db.session.execute(db.text("""
                ALTER TABLE resident_profiles
                ADD COLUMN IF NOT EXISTS meal_otp VARCHAR(4);
            """))
            db.session.commit()
            print("  [OK] meal_otp column ready.")
        except Exception as e:
            db.session.rollback()
            print(f"  [ERROR] Error altering table: {e}")
            return

        print("\n[Step 2] Adding index on meal_otp (if not already present)...")
        try:
            db.session.execute(db.text("""
                CREATE INDEX IF NOT EXISTS ix_resident_profiles_meal_otp
                ON resident_profiles (meal_otp);
            """))
            db.session.commit()
            print("  [OK] Index ready.")
        except Exception as e:
            db.session.rollback()
            print(f"  [ERROR] Error creating index: {e}")

        print("\n[Step 3] Backfilling meal_otp for residents who don't have one...")
        try:
            result = db.session.execute(db.text(
                "SELECT id, meal_otp FROM resident_profiles WHERE meal_otp IS NULL OR meal_otp = ''"
            ))
            rows = result.fetchall()
            if not rows:
                print("  [OK] All residents already have a meal_otp. Nothing to backfill.")
            else:
                # Collect all already-assigned OTPs to avoid collisions
                existing_result = db.session.execute(db.text(
                    "SELECT meal_otp FROM resident_profiles WHERE meal_otp IS NOT NULL AND meal_otp != ''"
                ))
                existing_otps = set(r[0] for r in existing_result.fetchall())

                count = 0
                for row in rows:
                    resident_id = row[0]
                    new_otp = generate_unique_otp(existing_otps)
                    existing_otps.add(new_otp)
                    db.session.execute(db.text(
                        "UPDATE resident_profiles SET meal_otp = :otp WHERE id = :id"
                    ), {"otp": new_otp, "id": resident_id})
                    count += 1

                db.session.commit()
                print(f"  [OK] Backfilled {count} resident(s) with unique meal OTPs.")
        except Exception as e:
            db.session.rollback()
            print(f"  [ERROR] Error backfilling OTPs: {e}")
            return

        print("\n[Step 4] Updating meal_tokens.token_code column to VARCHAR(4)...")
        try:
            db.session.execute(db.text("""
                ALTER TABLE meal_tokens
                ALTER COLUMN token_code TYPE VARCHAR(4) USING SUBSTRING(token_code, 1, 4);
            """))
            db.session.commit()
            print("  [OK] token_code column updated to VARCHAR(4).")
        except Exception as e:
            db.session.rollback()
            print(f"  [ERROR] Error altering token_code column (may already be 4 chars): {e}")

        print("\n[OK] Migration complete! All existing residents now have a permanent meal OTP.")
        print("   Restart the Flask server to apply the updated model definitions.")


if __name__ == "__main__":
    main()

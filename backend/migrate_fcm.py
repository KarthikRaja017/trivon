import os
import sqlite3
import psycopg2
from dotenv import load_dotenv

# Load env variables
load_dotenv()

# --- MIGRATION FOR POSTGRESQL (SUPABASE) ---
pg_url = os.getenv("DATABASE_URL")
if pg_url:
    print("Connecting to PostgreSQL database...")
    try:
        conn = psycopg2.connect(pg_url)
        conn.autocommit = True
        cursor = conn.cursor()
        
        print("Checking/Adding 'menu_notification_time' to 'meal_plans'...")
        cursor.execute("ALTER TABLE meal_plans ADD COLUMN IF NOT EXISTS menu_notification_time TIME DEFAULT '21:00:00' NOT NULL;")
        print("[OK] Column menu_notification_time added/verified successfully.")
        
        print("Creating table 'user_device_tokens'...")
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS user_device_tokens (
                id VARCHAR(36) PRIMARY KEY,
                user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                fcm_token TEXT UNIQUE NOT NULL,
                device_type VARCHAR(50) DEFAULT 'web' NOT NULL,
                created_at TIMESTAMP NOT NULL,
                updated_at TIMESTAMP NOT NULL,
                deleted_at TIMESTAMP
            );
        """)
        print("[OK] Table user_device_tokens created/verified successfully.")
        
        cursor.close()
        conn.close()
        print("PostgreSQL migration successfully completed!")
    except Exception as e:
        print(f"[ERROR] PostgreSQL Migration failed: {e}")
else:
    print("DATABASE_URL not found. Skipping PostgreSQL migration.")


# --- MIGRATION FOR SQLITE (DEVELOPMENT FALLBACK) ---
db_path = os.path.join("instance", "trivon.db")
if not os.path.exists(db_path):
    db_path = "trivon.db"

if os.path.exists(db_path):
    print(f"\nConnecting to SQLite database: {db_path}...")
    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # Check if column exists in SQLite
        cursor.execute("PRAGMA table_info(meal_plans)")
        columns = [c[1] for c in cursor.fetchall()]
        if "menu_notification_time" not in columns:
            cursor.execute("ALTER TABLE meal_plans ADD COLUMN menu_notification_time TIME DEFAULT '21:00:00' NOT NULL;")
            print("[OK] Column menu_notification_time added to SQLite meal_plans table.")
        else:
            print("[OK] SQLite column menu_notification_time already exists.")
            
        # Create SQLite user_device_tokens table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS user_device_tokens (
                id VARCHAR(36) PRIMARY KEY,
                user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                fcm_token TEXT UNIQUE NOT NULL,
                device_type VARCHAR(50) DEFAULT 'web' NOT NULL,
                created_at TIMESTAMP NOT NULL,
                updated_at TIMESTAMP NOT NULL,
                deleted_at TIMESTAMP
            );
        """)
        print("[OK] SQLite user_device_tokens table created/verified.")
        
        conn.commit()
        conn.close()
        print("SQLite migration successfully completed!")
    except Exception as e:
        print(f"[ERROR] SQLite Migration failed: {e}")
else:
    print("No SQLite database found. Skipping SQLite migration.")

import os
import psycopg2
from dotenv import load_dotenv

# Load .env file variables
load_dotenv()

db_url = os.getenv("DATABASE_URL")
if not db_url:
    print("Error: DATABASE_URL not found in .env file!")
    exit(1)

print("Connecting to PostgreSQL database...")
try:
    conn = psycopg2.connect(db_url)
    conn.autocommit = True
    cursor = conn.cursor()
    
    print("Altering table 'meal_tokens' to make 'resident_id' nullable...")
    cursor.execute("ALTER TABLE meal_tokens ALTER COLUMN resident_id DROP NOT NULL;")
    print("[OK] Altered column resident_id to be nullable.")
    
    print("Checking and adding column 'notes' to 'meal_tokens'...")
    cursor.execute("ALTER TABLE meal_tokens ADD COLUMN IF NOT EXISTS notes TEXT;")
    print("[OK] Column notes added/verified successfully.")
    
    print("Database migration completed successfully!")
    cursor.close()
    conn.close()
except Exception as e:
    print(f"[ERROR] Migration failed: {e}")
    exit(1)

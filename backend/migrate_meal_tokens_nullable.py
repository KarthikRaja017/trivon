import sqlite3
import os

db_path = os.path.join("instance", "trivon.db")
if not os.path.exists(db_path):
    db_path = "trivon.db"

print(f"Connecting to database: {db_path}")
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Check and restore if previous DDL crashed after renaming but before table creation
cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='meal_tokens'")
if not cursor.fetchone():
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='_meal_tokens_old'")
    if cursor.fetchone():
        print("Restoring _meal_tokens_old back to meal_tokens...")
        cursor.execute("ALTER TABLE _meal_tokens_old RENAME TO meal_tokens")
        conn.commit()

# Get existing schema
cursor.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='meal_tokens'")
old_sql = cursor.fetchone()[0]
print(f"Old SQL:\n{old_sql}\n")

# Disable foreign keys temporarily
cursor.execute("PRAGMA foreign_keys=OFF")

try:
    # Clean up any previously orphaned tables
    cursor.execute("DROP TABLE IF EXISTS _meal_tokens_old")
    
    # Rename old table
    cursor.execute("ALTER TABLE meal_tokens RENAME TO _meal_tokens_old")
    
    # Create new table with resident_id nullable and notes TEXT added
    new_sql = old_sql.replace("resident_id VARCHAR(36) NOT NULL", "resident_id VARCHAR(36)")
    new_sql = new_sql.replace("resident_id VARCHAR(36) not null", "resident_id VARCHAR(36)")
    
    # Add notes TEXT column if it is not already in the SQL schema
    if "notes" not in new_sql.lower():
        if "token_code VARCHAR(6) NOT NULL," in new_sql:
            new_sql = new_sql.replace("token_code VARCHAR(6) NOT NULL,", "token_code VARCHAR(6) NOT NULL,\n\tnotes TEXT,")
        elif "token_code VARCHAR(4) NOT NULL," in new_sql:
            new_sql = new_sql.replace("token_code VARCHAR(4) NOT NULL,", "token_code VARCHAR(4) NOT NULL,\n\tnotes TEXT,")
        else:
            new_sql = new_sql.replace("token_code VARCHAR(6) NOT NULL", "token_code VARCHAR(6) NOT NULL,\n\tnotes TEXT")
            new_sql = new_sql.replace("token_code VARCHAR(4) NOT NULL", "token_code VARCHAR(4) NOT NULL,\n\tnotes TEXT")
        select_notes = "NULL"
    else:
        select_notes = "notes"
        
    print(f"New SQL:\n{new_sql}\n")
    cursor.execute(new_sql)
    
    # Copy data
    cursor.execute(f"""
        INSERT INTO meal_tokens (id, resident_id, pg_id, date, meal_type, status, claimed_at, claimed_by_staff_id, token_code, notes, created_at, updated_at, deleted_at)
        SELECT id, resident_id, pg_id, date, meal_type, status, claimed_at, claimed_by_staff_id, token_code, {select_notes}, created_at, updated_at, deleted_at
        FROM _meal_tokens_old
    """)
    
    # Drop old table
    cursor.execute("DROP TABLE _meal_tokens_old")
    
    # Recreate index on date if it was dropped
    try:
        cursor.execute("CREATE INDEX ix_meal_tokens_date ON meal_tokens (date)")
    except Exception as e:
        print("Index date already recreated or failed:", e)

    # Recreate index on token_code if it was dropped
    try:
        cursor.execute("CREATE UNIQUE INDEX ix_meal_tokens_token_code ON meal_tokens (token_code)")
    except Exception as e:
        print("Index token_code already recreated or failed:", e)

    conn.commit()
    print("Database migration successfully completed!")
except Exception as e:
    conn.rollback()
    print("Database migration failed! Rolling back changes.")
    raise e
finally:
    cursor.execute("PRAGMA foreign_keys=ON")
    conn.close()

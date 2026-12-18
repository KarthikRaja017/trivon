import os
from app import create_app
from app.extensions import db
from app.models import *

def main():
    print("Initializing Flask App Context...")
    app = create_app("development")
    
    with app.app_context():
        print("Creating all database tables (including Financials and Maintenance)...")
        try:
            db.create_all()
            print("Successfully created all database tables!")
        except Exception as e:
            print(f"Error creating tables: {e}")

if __name__ == "__main__":
    main()

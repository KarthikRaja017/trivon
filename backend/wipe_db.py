import sys
import os

from app import create_app
from app.extensions import db
from app.models.user import User

app = create_app()
with app.app_context():
    print("WARNING: This will completely drop all data from the database.")
    print("Dropping all tables...")
    try:
        db.drop_all()
        print("All tables dropped successfully.")
    except Exception as e:
        print(f"Error dropping tables: {e}")
        print("If you see an error about the database being locked, please ensure the Flask backend is NOT running!")
        sys.exit(1)

    print("Recreating all tables in the new database...")
    db.create_all()
    
    print("Creating new Super Admin...")
    try:
        new_sa = User(
            name="System Administrator",
            email="superadmin@trivon.com",
            phone="9999999999",
            role="superadmin",
            is_active=True
        )
        new_sa.set_password("admin123")
        db.session.add(new_sa)
        db.session.commit()
        print("Successfully created Super Admin!")
        print("Email: superadmin@trivon.com")
        print("Password: admin123")
    except Exception as e:
        print("Error creating Super Admin:", e)

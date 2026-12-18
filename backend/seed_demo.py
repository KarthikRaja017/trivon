"""Development-only demo seed.

Usage (PowerShell):
  $env:FLASK_ENV="development"; $env:SEED_DEMO="true"; $env:SEED_DEMO_PASSWORD="choose-a-password"
  python seed_demo.py

Creates clearly-labelled DEMO owner/staff/resident + one demo PG with rooms.
Refuses to run in production or without SEED_DEMO_PASSWORD.
"""
import os, sys
from datetime import date

if os.getenv("FLASK_ENV", "development") == "production":
    sys.exit("Refusing to seed demo data in production.")
if os.getenv("SEED_DEMO", "").lower() != "true":
    sys.exit('Set SEED_DEMO=true to seed demo data (development only).')
PASSWORD = os.getenv("SEED_DEMO_PASSWORD", "")
if len(PASSWORD) < 8:
    sys.exit("Set SEED_DEMO_PASSWORD (min 8 chars) — no default demo password exists.")

from app import create_app
from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.room import Room
from app.models.resident import ResidentProfile

app = create_app("development")
with app.app_context():
    db.create_all()
    def user(name, email, phone, role):
        u = User.query.filter_by(email=email).first()
        if not u:
            u = User(name=name, email=email, phone=phone, role=role, is_active=True, is_verified=True)
            u.set_password(PASSWORD)
            db.session.add(u); db.session.flush()
        return u
    owner = user("Demo Owner", "owner@demo.trivon.in", "9000000001", "owner")
    pg = PGProperty.query.filter_by(owner_id=owner.id, name="Demo PG (sample data)").first()
    if not pg:
        pg = PGProperty(name="Demo PG (sample data)", address="1 Demo Street", city="Chennai",
                        pincode="600001", owner_id=owner.id, total_floors=2, total_rooms=3,
                        total_beds=6, amenities=["WiFi", "Food", "AC"], approval_status="active",
                        subscription_plan="professional")
        db.session.add(pg); db.session.flush()
    owner.pg_id = pg.id
    staff = user("Demo Staff", "staff@demo.trivon.in", "9000000002", "staff"); staff.pg_id = pg.id
    resident = user("Demo Resident", "resident@demo.trivon.in", "9000000003", "resident"); resident.pg_id = pg.id
    rooms = {}
    for num, floor, rtype, beds, rent in [("101",1,"double",2,8500),("102",1,"triple",3,6500),("201",2,"single",1,12000)]:
        r = Room.query.filter_by(pg_id=pg.id, room_number=num).first()
        if not r:
            r = Room(pg_id=pg.id, room_number=num, floor=floor, room_type=rtype, total_beds=beds,
                     occupied_beds=0, monthly_rent=rent, amenities=["WiFi"], status="available")
            db.session.add(r); db.session.flush()
        rooms[num] = r
    if not ResidentProfile.query.filter_by(user_id=resident.id).first():
        db.session.add(ResidentProfile(
            user_id=resident.id, pg_id=pg.id, room_id=rooms["101"].id, bed_number="A",
            check_in_date=date.today(), monthly_rent=8500, security_deposit=17000, rent_due_date=5,
            status="active", purpose_of_stay="Work", permanent_address="Demo address",
            city_of_origin="Chennai", state_of_origin="Tamil Nadu", id_proof_type="Aadhaar",
            id_proof_number="DEMO-0000", emergency_contact_name="Demo Contact",
            emergency_contact_phone="9000000009", emergency_contact_relation="Family"))
        rooms["101"].occupied_beds = 1
    db.session.commit()
    print("Demo seed complete: owner@demo.trivon.in / staff@demo.trivon.in / resident@demo.trivon.in")
    print("Password = your SEED_DEMO_PASSWORD. Demo data only — never use in production.")

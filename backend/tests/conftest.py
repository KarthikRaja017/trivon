import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import pytest
from datetime import date
from app import create_app
from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.room import Room
from app.models.resident import ResidentProfile

@pytest.fixture()
def app():
    app = create_app("testing")
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove(); db.drop_all()

@pytest.fixture()
def client(app):
    return app.test_client()

def make_user(email, phone, role, pg_id=None, password="test-pass-123"):
    u = User(name=email.split("@")[0], email=email, phone=phone, role=role,
             pg_id=pg_id, is_active=True, is_verified=True)
    u.set_password(password); db.session.add(u); db.session.flush()
    return u

def make_pg(owner, name="PG One"):
    pg = PGProperty(name=name, address="1 St", city="Chennai", pincode="600001",
                    owner_id=owner.id, total_floors=1, total_rooms=1, total_beds=2,
                    amenities=[], approval_status="active")
    db.session.add(pg); db.session.flush(); owner.pg_id = pg.id
    return pg

@pytest.fixture()
def world(app):
    """Owner+PG+room+resident, second owner+PG (isolation), staff."""
    with app.app_context():
        owner = make_user("owner@test.in", "9000000011", "owner")
        pg = make_pg(owner)
        room = Room(pg_id=pg.id, room_number="101", floor=1, room_type="double",
                    total_beds=2, occupied_beds=1, monthly_rent=8000, amenities=[], status="available")
        db.session.add(room); db.session.flush()
        resident = make_user("res@test.in", "9000000012", "resident", pg.id)
        profile = ResidentProfile(user_id=resident.id, pg_id=pg.id, room_id=room.id, bed_number="A",
            check_in_date=date.today(), monthly_rent=8000, security_deposit=16000, rent_due_date=5,
            status="active", purpose_of_stay="Work", permanent_address="X", city_of_origin="Chennai",
            state_of_origin="TN", id_proof_type="Aadhaar", id_proof_number="T1",
            emergency_contact_name="E", emergency_contact_phone="9000000019",
            emergency_contact_relation="Family")
        db.session.add(profile)
        staff = make_user("staff@test.in", "9000000013", "staff", pg.id)
        owner2 = make_user("owner2@test.in", "9000000014", "owner")
        pg2 = make_pg(owner2, "PG Two")
        db.session.commit()
        return {"pg_id": pg.id, "pg2_id": pg2.id, "room_id": room.id, "profile_id": profile.id}

def login(client, email, password="test-pass-123"):
    r = client.post("/api/auth/login", json={"email_or_phone": email, "password": password})
    assert r.status_code == 200, r.get_json()
    data = r.get_json()["data"]
    return {"Authorization": f"Bearer {data['access_token']}"}

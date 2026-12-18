"""Resident views + portfolio isolation (industrial rebuild).

Uses conftest fixtures: world = owner+PG+room+resident+staff, owner2+PG2.
"""
from datetime import date, timedelta

from conftest import login, make_user
from app.extensions import db
from app.models.financials import RentInvoice, RentPayment
from app.models.resident import ResidentProfile


def _invoice(pg_id, profile_id, number, total=8000, due=None, status="sent"):
    inv = RentInvoice(
        pg_id=pg_id, resident_id=profile_id, invoice_number=number,
        billing_month=date.today().month, billing_year=date.today().year,
        rent_amount=total, total_amount=total,
        due_date=due or (date.today() + timedelta(days=3)), status=status)
    db.session.add(inv)
    db.session.flush()
    return inv


def _second_resident(app, world):
    with app.app_context():
        user = make_user("res2@test.in", "9000000022", "resident", world["pg_id"])
        profile = ResidentProfile(
            user_id=user.id, pg_id=world["pg_id"], room_id=world["room_id"],
            bed_number="B", check_in_date=date.today(), monthly_rent=8000,
            security_deposit=0, rent_due_date=5, status="active",
            purpose_of_stay="Work", permanent_address="X", city_of_origin="Chennai",
            state_of_origin="TN", id_proof_type="Aadhaar", id_proof_number="T2",
            emergency_contact_name="E", emergency_contact_phone="9000000019",
            emergency_contact_relation="Family")
        db.session.add(profile)
        db.session.commit()
        return profile.id


def test_resident_sees_only_own_bills(app, client, world):
    other_profile = _second_resident(app, world)
    with app.app_context():
        mine = _invoice(world["pg_id"], world["profile_id"], "INV-MINE")
        theirs = _invoice(world["pg_id"], other_profile, "INV-THEIRS")
        db.session.add(RentPayment(
            pg_id=world["pg_id"], invoice_id=mine.id, resident_id=world["profile_id"],
            amount_paid=3000, payment_date=date.today(), payment_method="upi",
            receipt_number="RCPT-1"))
        db.session.commit()
        mine_id, theirs_id = mine.id, theirs.id

    headers = login(client, "res@test.in")
    r = client.get("/api/resident-experience/my-bills", headers=headers)
    assert r.status_code == 200, r.get_json()
    data = r.get_json()["data"]
    assert [i["invoice_number"] for i in data["invoices"]] == ["INV-MINE"]
    assert data["invoices"][0]["balance"] == 5000
    assert data["online_payment_connected"] is False

    assert client.get(f"/api/resident-experience/my-bills/{mine_id}",
                      headers=headers).status_code == 200
    assert client.get(f"/api/resident-experience/my-bills/{theirs_id}",
                      headers=headers).status_code == 404

    home = client.get("/api/resident-experience/home", headers=headers).get_json()["data"]
    assert home["due"]["total_balance"] == 5000
    assert home["due"]["next_due"]["invoice_number"] == "INV-MINE"


def test_notices_scoped_to_pg(app, client, world):
    owner = login(client, "owner@test.in")
    owner2 = login(client, "owner2@test.in")
    r = client.post("/api/resident-experience/notices", headers=owner,
                    json={"title": "Water cut", "body": "Tomorrow 10am"})
    assert r.status_code == 201, r.get_json()
    r = client.post("/api/resident-experience/notices", headers=owner2,
                    json={"title": "Other PG notice", "body": "Not for PG One"})
    assert r.status_code == 201, r.get_json()

    resident = login(client, "res@test.in")
    titles = [n["title"] for n in
              client.get("/api/resident-experience/notices", headers=resident).get_json()["data"]]
    assert titles == ["Water cut"]
    # Residents cannot post notices.
    assert client.post("/api/resident-experience/notices", headers=resident,
                       json={"title": "x", "body": "y"}).status_code == 403


def test_poll_vote_once(client, world):
    owner = login(client, "owner@test.in")
    poll = client.post("/api/resident-experience/polls", headers=owner, json={
        "question": "Sunday lunch?", "options": ["Biryani", "Meals"]}).get_json()["data"]

    resident = login(client, "res@test.in")
    r = client.post(f"/api/resident-experience/polls/{poll['id']}/vote",
                    headers=resident, json={"option_index": 0})
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["data"]["results"][0]["votes"] == 1
    assert r.get_json()["data"]["my_vote"] == 0

    r = client.post(f"/api/resident-experience/polls/{poll['id']}/vote",
                    headers=resident, json={"option_index": 1})
    assert r.status_code == 409


def test_package_collect_flow(app, client, world):
    other_profile = _second_resident(app, world)
    staff = login(client, "staff@test.in")
    pkg = client.post("/api/resident-experience/packages", headers=staff, json={
        "resident_id": world["profile_id"], "description": "Amazon box",
        "courier": "Amazon"}).get_json()["data"]
    assert pkg["status"] == "received"

    resident = login(client, "res@test.in")
    mine = client.get("/api/resident-experience/packages", headers=resident).get_json()["data"]
    assert [p["id"] for p in mine] == [pkg["id"]]

    # Another resident cannot collect it.
    other = login(client, "res2@test.in")
    assert client.post(f"/api/resident-experience/packages/{pkg['id']}/collect",
                       headers=other).status_code == 404

    r = client.post(f"/api/resident-experience/packages/{pkg['id']}/collect", headers=resident)
    assert r.status_code == 200 and r.get_json()["data"]["status"] == "collected"
    assert client.post(f"/api/resident-experience/packages/{pkg['id']}/collect",
                       headers=resident).status_code == 409


def test_gate_pass_and_sos(app, client, world):
    resident = login(client, "res@test.in")
    r = client.post("/api/resident-experience/gate-passes", headers=resident, json={
        "visitor_name": "Guest", "purpose": "Visit",
        "visit_date": (date.today() + timedelta(days=1)).isoformat(),
        "expected_time": "18:00"})
    assert r.status_code == 201, r.get_json()
    gp_id = r.get_json()["data"]["id"]

    owner = login(client, "owner@test.in")
    pending = client.get("/api/resident-experience/gate-passes", headers=owner).get_json()["data"]
    assert any(p["id"] == gp_id and p["status"] == "pending" for p in pending)
    r = client.put(f"/api/resident-experience/gate-passes/{gp_id}",
                   headers=owner, json={"status": "approved"})
    assert r.get_json()["data"]["status"] == "approved"

    r = client.post("/api/resident-experience/sos", headers=resident,
                    json={"message": "Help", "location": "Room 101"})
    assert r.status_code == 201
    assert r.get_json()["data"]["external_dispatch_connected"] is False
    today = client.get("/api/operations/today", headers=owner).get_json()["data"]
    assert today["approvals"]["sos_open"] == 1


def test_complaint_creates_maintenance_ticket(client, world):
    resident = login(client, "res@test.in")
    r = client.post("/api/resident-experience/complaints", headers=resident, json={
        "title": "Tap leaking", "description": "Bathroom tap", "category": "plumbing",
        "priority": "high"})
    assert r.status_code == 201, r.get_json()
    assert r.get_json()["data"]["status"] == "open"
    home = client.get("/api/resident-experience/home", headers=resident).get_json()["data"]
    assert len(home["open_complaints"]) == 1


def test_portfolio_isolation(client, world):
    owner = login(client, "owner@test.in")
    summary = client.get("/api/portfolio/summary", headers=owner).get_json()["data"]
    assert summary["totals"]["properties"] == 1
    assert [p["id"] for p in summary["properties"]] == [world["pg_id"]]
    # Owner A cannot drill into owner B's property.
    assert client.get(f"/api/portfolio/{world['pg2_id']}/summary",
                      headers=owner).status_code == 404
    assert client.get(f"/api/portfolio/{world['pg_id']}/summary",
                      headers=owner).status_code == 200
    # Nor select it.
    assert client.post("/api/portfolio/select", headers=owner,
                       json={"pg_id": world["pg2_id"]}).status_code == 403
    # Resident cannot use portfolio at all.
    resident = login(client, "res@test.in")
    assert client.get("/api/portfolio/summary", headers=resident).status_code == 403


def test_create_property_with_rooms(client, world):
    owner = login(client, "owner@test.in")
    r = client.post("/api/portfolio", headers=owner, json={
        "name": "PG Three", "address": "2 St", "city": "Chennai", "pincode": "600002",
        "total_floors": 2, "total_rooms": 4, "total_beds": 8,
        "generate_rooms": True, "default_monthly_rent": 7000})
    assert r.status_code == 201, r.get_json()
    new_id = r.get_json()["data"]["id"]
    summary = client.get(f"/api/portfolio/{new_id}/summary", headers=owner).get_json()["data"]
    assert summary["rooms_count"] == 4
    assert summary["beds"] == 8


def test_settings_persist_and_owner_only_write(client, world):
    owner = login(client, "owner@test.in")
    r = client.put("/api/operations/settings", headers=owner, json={
        "property": {"name": "PG One Renamed", "amenities": ["WiFi", "Food"]},
        "rules": "Gate closes 10pm",
        "billing": {"default_rent_due_day": 7, "late_fee_percent": 2,
                    "grace_days": 5, "electricity_rate": 9.5},
        "meal_cutoffs": {"dinner_cutoff": "16:00"}})
    assert r.status_code == 200, r.get_json()
    data = client.get("/api/operations/settings", headers=owner).get_json()["data"]
    assert data["property"]["name"] == "PG One Renamed"
    assert data["rules"] == "Gate closes 10pm"
    assert data["billing"]["default_rent_due_day"] == 7
    assert data["billing"]["grace_days"] == 5
    assert data["billing"]["electricity_rate"] == 9.5
    assert data["meal_cutoffs"]["dinner_cutoff"] == "16:00"
    assert data["subscription"]["billing_connected"] is False

    staff = login(client, "staff@test.in")
    assert client.put("/api/operations/settings", headers=staff,
                      json={"rules": "nope"}).status_code == 403
    # Owner B's settings are their own property, not owner A's.
    owner2 = login(client, "owner2@test.in")
    other = client.get("/api/operations/settings", headers=owner2).get_json()["data"]
    assert other["property"]["id"] == world["pg2_id"]
    assert client.get(f"/api/operations/settings?pg_id={world['pg_id']}",
                      headers=owner2).status_code == 404


def test_notifications_audit_derived_and_mark_read(client, world):
    owner = login(client, "owner@test.in")
    client.post("/api/resident-experience/notices", headers=owner,
                json={"title": "Hello", "body": "World"})
    data = client.get("/api/resident-experience/notifications",
                      headers=owner).get_json()["data"]
    assert data["push_connected"] is False
    assert any("Hello" in i["description"] for i in data["items"])
    assert data["unread"] >= 1
    client.post("/api/resident-experience/notifications/read", headers=owner,
                json={"all": True})
    data = client.get("/api/resident-experience/notifications",
                      headers=owner).get_json()["data"]
    assert data["unread"] == 0

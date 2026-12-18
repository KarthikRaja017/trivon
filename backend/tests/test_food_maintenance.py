"""Food + Maintenance industrial rebuild tests.

Covers: ticket state machine (invalid transition rejected, incl. for owner),
SLA breach/escalation flag, guest-meal approval creating an OtherCharge,
meal-token double-claim rejection, and resident isolation.
"""
import datetime

from conftest import login, make_user
from app.extensions import db
from app.models.food import MealToken, GuestMealRequest
from app.models.financials import OtherCharge
from app.models.maintenance import MaintenanceRequest
from app.models.user import User


def _ids(world):
    owner = User.query.filter_by(email="owner@test.in").first()
    staff = User.query.filter_by(email="staff@test.in").first()
    resident = User.query.filter_by(email="res@test.in").first()
    return owner, staff, resident


def _make_ticket(client, headers, priority="high"):
    r = client.post("/api/maintenance/requests", headers=headers, json={
        "category": "plumbing", "title": "Leaking tap",
        "description": "Bathroom tap leaks", "priority": priority})
    assert r.status_code == 201, r.get_json()
    return r.get_json()["data"]["id"]


def test_ticket_state_machine_rejects_invalid_transition(client, world):
    owner_h = login(client, "owner@test.in")
    res_h = login(client, "res@test.in")
    tid = _make_ticket(client, res_h)

    # open -> resolved skips assignment/in-progress: rejected even for owner
    r = client.post(f"/api/maintenance/requests/{tid}/status",
                    headers=owner_h, json={"new_status": "resolved"})
    assert r.status_code == 409, r.get_json()
    assert "Invalid transition" in r.get_json()["message"]

    # open -> closed also invalid
    r = client.post(f"/api/maintenance/requests/{tid}/status",
                    headers=owner_h, json={"new_status": "closed"})
    assert r.status_code == 409

    # Legal path: assign -> in_progress -> resolved -> closed
    staff = User.query.filter_by(email="staff@test.in").first()
    r = client.post(f"/api/maintenance/requests/{tid}/assign",
                    headers=owner_h, json={"assigned_to": staff.id})
    assert r.status_code == 200 and r.get_json()["data"]["status"] == "assigned"
    for nxt in ("in_progress", "resolved", "closed"):
        r = client.post(f"/api/maintenance/requests/{tid}/status",
                        headers=owner_h, json={"new_status": nxt})
        assert r.status_code == 200, (nxt, r.get_json())
        assert r.get_json()["data"]["status"] == nxt

    # closed is terminal
    r = client.post(f"/api/maintenance/requests/{tid}/status",
                    headers=owner_h, json={"new_status": "in_progress"})
    assert r.status_code == 409


def test_sla_breach_flag_and_stats(client, world):
    owner_h = login(client, "owner@test.in")
    res_h = login(client, "res@test.in")
    tid = _make_ticket(client, res_h, priority="urgent")  # 4h SLA

    ticket = MaintenanceRequest.query.get(tid)
    assert ticket.sla_hours == 4
    assert ticket.sla_breached() is False

    # Backdate creation beyond the SLA window.
    ticket.created_at = datetime.datetime.utcnow() - datetime.timedelta(hours=10)
    db.session.commit()

    r = client.get("/api/maintenance/requests", headers=owner_h)
    row = next(t for t in r.get_json()["data"]["requests"] if t["id"] == tid)
    assert row["sla_breached"] is True
    assert row["escalated"] is True
    assert row["sla_hours_remaining"] < 0

    stats = client.get("/api/maintenance/stats", headers=owner_h).get_json()["data"]
    assert stats["sla_breached_count"] == 1
    assert stats["avg_resolution_hours"] is None  # honest: nothing resolved yet
    assert stats["category_analytics"][0]["category"] == "plumbing"


def test_guest_approval_creates_other_charge(client, world):
    owner_h = login(client, "owner@test.in")
    res_h = login(client, "res@test.in")
    # Configure a known guest charge via cut-off settings.
    r = client.put("/api/food/settings/cutoffs", headers=owner_h, json={
        "breakfast_cutoff": "06:30", "guest_meal_charge": 120})
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["data"]["breakfast_cutoff"] == "06:30"

    r = client.post("/api/food/guest-meals", headers=res_h, json={
        "meal_type": "dinner", "guest_name": "Cousin", "guest_count": 2,
        "date": datetime.date.today().isoformat()})
    assert r.status_code == 201, r.get_json()
    guest = r.get_json()["data"]
    assert guest["status"] == "pending"
    assert guest["charge_amount"] == 240.0

    # Resident cannot approve their own guest meal.
    r = client.post(f"/api/food/guest-meals/{guest['id']}/approve", headers=res_h)
    assert r.status_code == 403

    r = client.post(f"/api/food/guest-meals/{guest['id']}/approve", headers=owner_h)
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["data"]["status"] == "approved"

    charge = OtherCharge.query.filter_by(
        pg_id=world["pg_id"], charge_type="guest_fee").first()
    assert charge is not None
    assert float(charge.amount) == 240.0
    assert charge.resident_id == world["profile_id"]

    # Double approval rejected, no second charge.
    r = client.post(f"/api/food/guest-meals/{guest['id']}/approve", headers=owner_h)
    assert r.status_code == 409
    assert OtherCharge.query.filter_by(charge_type="guest_fee").count() == 1


def test_token_double_claim_rejected(client, world):
    owner_h = login(client, "owner@test.in")
    _, _, resident = _ids(world)
    token = MealToken(resident_id=resident.id, pg_id=world["pg_id"],
                      date=datetime.date.today(), meal_type="lunch",
                      status="pending", token_code="4242")
    db.session.add(token)
    db.session.commit()

    r = client.post("/api/food/tokens/verify", headers=owner_h,
                    json={"token_code": "4242"})
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["data"]["status"] == "claimed"
    assert r.get_json()["data"]["resident_name"] == resident.name

    r = client.post("/api/food/tokens/verify", headers=owner_h,
                    json={"token_code": "4242"})
    assert r.status_code == 409
    assert "already claimed" in r.get_json()["message"]


def test_resident_isolation(client, world):
    owner_h = login(client, "owner@test.in")
    res_h = login(client, "res@test.in")
    # Second resident in the same PG.
    other = make_user("res2@test.in", "9000000022", "resident", world["pg_id"])
    db.session.commit()
    other_h = login(client, "res2@test.in")

    tid = _make_ticket(client, res_h)
    # Other resident cannot see, comment on, or list the ticket.
    assert client.get(f"/api/maintenance/requests/{tid}", headers=other_h).status_code == 403
    assert client.post(f"/api/maintenance/requests/{tid}/comments",
                       headers=other_h, json={"comment": "hi"}).status_code == 403
    listed = client.get("/api/maintenance/requests", headers=other_h).get_json()["data"]
    assert all(t["id"] != tid for t in listed["requests"])

    # Guest meals + confirmations are scoped to the resident.
    r = client.post("/api/food/guest-meals", headers=res_h, json={
        "meal_type": "lunch", "guest_count": 1,
        "date": datetime.date.today().isoformat()})
    gid = r.get_json()["data"]["id"]
    client.post(f"/api/food/guest-meals/{gid}/approve", headers=owner_h)
    mine = client.get("/api/food/guest-meals", headers=other_h).get_json()["data"]
    assert all(g["id"] != gid for g in mine)
    conf = client.get("/api/food/confirmations?status=guest",
                      headers=other_h).get_json()["data"]
    assert conf["total"] == 0
    conf_owner = client.get("/api/food/confirmations?status=guest",
                            headers=owner_h).get_json()["data"]
    assert conf_owner["total"] == 1
    assert conf_owner["items"][0]["status"] == "guest"

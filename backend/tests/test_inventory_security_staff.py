"""Industrial rebuild: inventory ledger, gate passes/SOS/visitors, staff payroll."""
from datetime import date, datetime, timedelta

from app.extensions import db
from app.models.inventory import InventoryItem
from app.models.security import VisitorLog
from app.models.staff import StaffProfile, StaffAttendance
from conftest import login


def _staff_profile(pg_id, salary=30000, name="Cook Kumar"):
    s = StaffProfile(pg_id=pg_id, name=name, phone="9000000021", role_title="Cook",
                     salary=salary, status="active", joining_date=date(2026, 1, 1))
    db.session.add(s)
    db.session.flush()
    return s


# ---------------- Payroll maths ----------------

def test_payroll_absent_deduction_and_run(client, world, app):
    with app.app_context():
        staff = _staff_profile(world["pg_id"], salary=30000)
        # June 2026 = 30 days -> daily rate 1000; 3 absent + 1 half-day = 3.5 days
        for d, status in [(1, "absent"), (2, "absent"), (3, "absent"), (4, "half_day"),
                          (5, "present"), (6, "leave")]:
            db.session.add(StaffAttendance(
                pg_id=world["pg_id"], staff_id=staff.id,
                attendance_date=date(2026, 6, d), status=status))
        db.session.commit()
        staff_id = staff.id

    owner = login(client, "owner@test.in")
    r = client.get("/api/staff/payroll/preview?month=6&year=2026", headers=owner)
    assert r.status_code == 200, r.get_json()
    row = r.get_json()["data"]["rows"][0]
    assert row["working_days"] == 30
    assert row["daily_rate"] == 1000
    assert row["absent_days"] == 3.5
    assert row["deductions"] == 3500
    assert row["net_amount"] == 26500
    assert row["already_paid"] is False

    r = client.post("/api/staff/payroll/run", headers=owner,
                    json={"month": 6, "year": 2026, "payment_method": "upi"})
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["data"]["total_net"] == 26500

    # Re-run skips already-paid staff instead of double-paying
    r = client.post("/api/staff/payroll/run", headers=owner,
                    json={"month": 6, "year": 2026, "payment_method": "upi"})
    assert r.get_json()["data"]["created"] == []
    assert r.get_json()["data"]["skipped"] == ["Cook Kumar"]

    r = client.get("/api/staff/salary", headers=owner)
    payments = r.get_json()["data"]
    assert len(payments) == 1 and payments[0]["amount"] == 26500
    assert payments[0]["staff_id"] == staff_id


def test_resident_cannot_access_staff_salary(client, world, app):
    with app.app_context():
        _staff_profile(world["pg_id"])
        db.session.commit()
    resident = login(client, "res@test.in")
    assert client.get("/api/staff/salary", headers=resident).status_code == 403
    assert client.get("/api/staff", headers=resident).status_code == 403
    assert client.get("/api/staff/payroll/preview", headers=resident).status_code == 403
    assert client.post("/api/staff/payroll/run", headers=resident, json={}).status_code == 403
    # Staff role also cannot read the salary register / payroll
    staff = login(client, "staff@test.in")
    assert client.get("/api/staff/salary", headers=staff).status_code == 403
    assert client.get("/api/staff/payroll/preview", headers=staff).status_code == 403


# ---------------- Gate passes ----------------

def test_gate_pass_resident_isolation_and_decision(client, world):
    resident = login(client, "res@test.in")
    r = client.post("/api/security/gate-passes", headers=resident, json={
        "pass_type": "late_entry", "pass_date": "2026-12-20",
        "expected_time": "2026-12-20 23:30", "reason": "Late shift at office"})
    assert r.status_code == 201, r.get_json()
    pass_id = r.get_json()["data"]["id"]
    assert r.get_json()["data"]["status"] == "pending"

    # Other PG's owner cannot see or decide it
    owner2 = login(client, "owner2@test.in")
    assert client.get("/api/security/gate-passes", headers=owner2).get_json()["data"] == []
    r = client.put(f"/api/security/gate-passes/{pass_id}/decide", headers=owner2,
                   json={"status": "approved"})
    assert r.status_code == 404

    # Resident cannot decide own pass
    r = client.put(f"/api/security/gate-passes/{pass_id}/decide", headers=resident,
                   json={"status": "approved"})
    assert r.status_code == 403

    # Owner approves with note; second decision is rejected
    owner = login(client, "owner@test.in")
    r = client.put(f"/api/security/gate-passes/{pass_id}/decide", headers=owner,
                   json={"status": "approved", "note": "Inform guard on arrival"})
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["data"]["status"] == "approved"
    assert r.get_json()["data"]["decision_note"] == "Inform guard on arrival"
    r = client.put(f"/api/security/gate-passes/{pass_id}/decide", headers=owner,
                   json={"status": "rejected"})
    assert r.status_code == 400

    # Resident sees own decided pass
    rows = client.get("/api/security/gate-passes", headers=resident).get_json()["data"]
    assert len(rows) == 1 and rows[0]["status"] == "approved"


# ---------------- Visitors / overstay / SOS ----------------

def test_visitor_overstay_flag_and_checkout(client, world, app):
    with app.app_context():
        v = VisitorLog(pg_id=world["pg_id"], resident_id=world["profile_id"],
                       visitor_name="Guest One", visitor_phone="9000000031",
                       purpose="Family visit",
                       entry_time=datetime.utcnow() - timedelta(hours=6),
                       status="checked_in", gate_pass_code="PASS-TEST1")
        db.session.add(v)
        db.session.commit()
        visitor_id = v.id

    owner = login(client, "owner@test.in")
    rows = client.get("/api/security/visitors", headers=owner).get_json()["data"]
    assert len(rows) == 1
    assert rows[0]["is_overstay"] is True          # 6h > default 4h
    assert rows[0]["duration_minutes"] >= 359
    assert rows[0]["display_status"] == "inside"
    # Wider configured threshold clears the flag
    rows = client.get("/api/security/visitors?overstay_hours=8",
                      headers=owner).get_json()["data"]
    assert rows[0]["is_overstay"] is False

    r = client.post(f"/api/security/visitors/{visitor_id}/checkout", headers=owner)
    assert r.status_code == 200
    assert r.get_json()["data"]["status"] == "checked_out"
    assert r.get_json()["data"]["is_overstay"] is False
    # Double checkout is an error, not fake success
    assert client.post(f"/api/security/visitors/{visitor_id}/checkout",
                       headers=owner).status_code == 400


def test_sos_lifecycle_and_honest_dispatch_flag(client, world):
    resident = login(client, "res@test.in")
    r = client.post("/api/security/sos", headers=resident,
                    json={"location": "Block A corridor", "message": "Need help"})
    assert r.status_code == 201, r.get_json()
    assert r.get_json()["data"]["dispatch_connected"] is False
    sos_id = r.get_json()["data"]["id"]

    owner = login(client, "owner@test.in")
    data = client.get("/api/security/sos", headers=owner).get_json()["data"]
    assert data["dispatch_connected"] is False
    assert len(data["events"]) == 1 and data["events"][0]["status"] == "open"

    r = client.put(f"/api/security/sos/{sos_id}", headers=owner,
                   json={"status": "acknowledged", "note": "Guard sent"})
    assert r.get_json()["data"]["status"] == "acknowledged"
    r = client.put(f"/api/security/sos/{sos_id}", headers=owner,
                   json={"status": "resolved", "note": "All clear"})
    assert r.get_json()["data"]["status"] == "resolved"


# ---------------- Inventory stock ledger ----------------

def test_stock_adjustment_low_stock_and_wastage(client, world):
    owner = login(client, "owner@test.in")
    r = client.post("/api/inventory/items", headers=owner, json={
        "name": "Rice 25kg Bag", "category": "Groceries", "item_type": "consumable",
        "total_quantity": 10, "unit_price": 1400, "min_threshold": 3, "unit": "pack"})
    assert r.status_code == 201, r.get_json()
    item_id = r.get_json()["data"]["id"]

    # Stock out without a reason is refused
    r = client.post(f"/api/inventory/items/{item_id}/adjust-stock", headers=owner,
                    json={"direction": "out", "quantity": 2})
    assert r.status_code == 400

    r = client.post(f"/api/inventory/items/{item_id}/adjust-stock", headers=owner,
                    json={"direction": "out", "quantity": 8, "reason": "Kitchen issue"})
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["data"]["total_quantity"] == 2
    assert r.get_json()["data"]["low_stock"] is True
    assert r.get_json()["data"]["status"] == "low_stock"

    # Cannot take stock below zero / in-use floor
    r = client.post(f"/api/inventory/items/{item_id}/adjust-stock", headers=owner,
                    json={"direction": "out", "quantity": 5, "reason": "Kitchen issue"})
    assert r.status_code == 400

    # Wastage reduces stock and carries cost
    r = client.post("/api/inventory/wastage", headers=owner, json={
        "inventory_item_id": item_id, "quantity": 1, "reason": "Water damage"})
    assert r.status_code == 201, r.get_json()
    data = client.get("/api/inventory/wastage", headers=owner).get_json()["data"]
    assert data["month_total_cost"] == 1400
    assert data["entries"][0]["reason"] == "Water damage"

    # Ledger has both movements with running balance
    ledger = client.get(f"/api/inventory/stock-ledger?item_id={item_id}",
                        headers=owner).get_json()["data"]
    assert [e["entry_type"] for e in ledger] == ["wastage", "stock_out"]
    assert ledger[0]["balance_after"] == 1

    # Residents cannot read inventory
    resident = login(client, "res@test.in")
    assert client.get("/api/inventory/items", headers=resident).status_code == 403


def test_purchase_workflow_received_adds_stock(client, world):
    owner = login(client, "owner@test.in")
    r = client.post("/api/inventory/items", headers=owner, json={
        "name": "Ceiling Fan", "category": "Appliances", "item_type": "asset",
        "total_quantity": 2, "unit_price": 2500, "asset_tag": "TRV-AST-0001"})
    item_id = r.get_json()["data"]["id"]
    r = client.post("/api/inventory/procurement", headers=owner, json={
        "inventory_item_id": item_id, "quantity": 3, "unit_price": 2400,
        "vendor_name": "City Electricals"})
    assert r.status_code == 201, r.get_json()
    req_id = r.get_json()["data"]["id"]
    assert r.get_json()["data"]["status"] == "requested"

    # Cannot skip approval/ordering
    r = client.put(f"/api/inventory/procurement/{req_id}", headers=owner,
                   json={"status": "received"})
    assert r.status_code == 400
    for status in ("approved", "ordered", "received"):
        r = client.put(f"/api/inventory/procurement/{req_id}", headers=owner,
                       json={"status": status})
        assert r.status_code == 200, (status, r.get_json())
    item = client.get(f"/api/inventory/items/{item_id}", headers=owner).get_json()["data"]
    assert item["total_quantity"] == 5
    assert item["ledger"][0]["entry_type"] == "purchase_received"


def test_staff_task_proof_verification_flow(client, world, app):
    with app.app_context():
        staff = _staff_profile(world["pg_id"], name="Guard Ravi")
        db.session.commit()
        staff_id = staff.id
    owner = login(client, "owner@test.in")
    r = client.post("/api/staff/tasks", headers=owner, json={
        "staff_id": staff_id, "title": "Clean terrace", "category": "cleaning",
        "priority": "high"})
    assert r.status_code == 201, r.get_json()
    task_id = r.get_json()["data"]["id"]
    # Proof requires a photo URL
    r = client.put(f"/api/staff/tasks/{task_id}", headers=owner,
                   json={"status": "proof_submitted"})
    assert r.status_code == 400
    r = client.put(f"/api/staff/tasks/{task_id}", headers=owner, json={
        "status": "proof_submitted", "proof_url": "https://example.com/proof.jpg"})
    assert r.status_code == 200
    r = client.put(f"/api/staff/tasks/{task_id}", headers=owner,
                   json={"status": "verified", "review_note": "Looks good"})
    assert r.get_json()["data"]["status"] == "verified"

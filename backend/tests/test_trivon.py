from tests.conftest import login

def test_health(client):
    assert client.get("/health").status_code == 200

def test_login_wrong_password(client, world):
    r = client.post("/api/auth/login", json={"email_or_phone": "owner@test.in", "password": "wrong"})
    assert r.status_code in (400, 401)

def test_me_requires_auth(client, world):
    assert client.get("/api/auth/me").status_code == 401
    r = client.get("/api/auth/me", headers=login(client, "owner@test.in"))
    assert r.status_code == 200
    assert "password" not in str(r.get_json()).lower() or "password_hash" not in str(r.get_json())

def test_register_owner_creates_pg(client, app):
    r = client.post("/api/auth/register", json={
        "name": "New Owner", "email": "new@test.in", "phone": "9000000021",
        "password": "test-pass-123", "role": "owner", "pg_name": "New PG",
        "pg_address": "2 St", "pg_city": "Chennai", "pg_pincode": "600002"})
    assert r.status_code in (200, 201), r.get_json()

def test_resident_cannot_list_staff(client, world):
    r = client.get("/api/staff", headers=login(client, "res@test.in"))
    assert r.status_code == 403

def test_portfolio_isolation(client, world):
    r = client.get("/api/portfolio", headers=login(client, "owner2@test.in"))
    assert r.status_code == 200
    assert world["pg_id"] not in str(r.get_json())
    assert world["pg2_id"] in str(r.get_json())

def test_owner_cannot_delete_other_pg(client, world):
    r = client.delete(f"/api/portfolio/{world['pg_id']}", headers=login(client, "owner2@test.in"))
    assert r.status_code in (403, 404)

def test_electricity_split_maths(client, world):
    # 1 active resident in room, ₹1000 bill -> split ₹1000
    r = client.post("/api/financials/charges/split-room-bill",
                    json={"room_id": world["room_id"], "total_amount": 1000,
                          "charge_type": "electricity", "description": "EB"},
                    headers=login(client, "owner@test.in"))
    assert r.status_code in (200, 201), r.get_json()
    assert r.get_json()["data"]["split_amount"] == 1000.0

def test_split_rejects_invalid_amount(client, world):
    r = client.post("/api/financials/charges/split-room-bill",
                    json={"room_id": world["room_id"], "total_amount": -5},
                    headers=login(client, "owner@test.in"))
    assert r.status_code == 400

def test_maintenance_ticket_flow(client, world):
    h = login(client, "res@test.in")
    r = client.post("/api/maintenance/requests",
                    json={"title": "Tap leaking", "description": "Bathroom tap", "category": "plumbing",
                          "priority": "high", "room_id": world["room_id"]}, headers=h)
    assert r.status_code in (200, 201), r.get_json()
    r2 = client.get("/api/maintenance/requests", headers=login(client, "owner@test.in"))
    assert r2.status_code == 200 and "Tap leaking" in str(r2.get_json())

def test_meal_tokens_today_requires_auth(client, world):
    assert client.get("/api/food/tokens/today").status_code == 401
    r = client.get("/api/food/tokens/today", headers=login(client, "owner@test.in"))
    assert r.status_code == 200

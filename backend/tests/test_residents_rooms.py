"""Residents + Rooms industrial workflow tests.

World fixture (conftest): owner+PG, room 101 (2 beds, bed A occupied by
res@test.in, occupied_beds=1), staff, second owner/PG.
"""
from datetime import date

from conftest import login


def onboard_payload(room_id, bed="B", email="new@test.in", phone="9000000021", **over):
    payload = {
        "name": "New Resident", "email": email, "phone": phone,
        "purpose_of_stay": "Work", "company_or_college": "Acme",
        "city_of_origin": "Chennai", "state_of_origin": "TN",
        "permanent_address": "1 Home St", "id_proof_type": "Aadhaar",
        "id_proof_number": "XXXX-1234",
        "emergency_contact_name": "Kin", "emergency_contact_phone": "9000000029",
        "emergency_contact_relation": "Parent",
        "room_id": room_id, "bed_number": bed,
        "check_in_date": date.today().isoformat(),
        "security_deposit": 16000, "rent_due_date": 5, "monthly_rent": 8000,
        "documents": [{"document_type": "id_proof", "file_name": "aadhaar.pdf"}],
    }
    payload.update(over)
    return payload


def test_onboarding_creates_occupied_bed(client, world):
    h = login(client, "owner@test.in")
    r = client.post("/api/residents", json=onboard_payload(world["room_id"]), headers=h)
    assert r.status_code == 201, r.get_json()
    data = r.get_json()["data"]
    assert data["profile"]["bed_number"] == "B"
    assert data["kyc_status"] == "pending"  # doc recorded, not yet verified

    board = client.get("/api/rooms/bed-map", headers=h).get_json()["data"]
    assert board["kpis"]["occupied"] == 2
    assert board["kpis"]["vacant"] == 0
    room = board["rooms"][0]
    assert room["occupied_beds"] == 2
    assert room["status"] == "fully_occupied"


def test_bed_double_allotment_rejected_409(client, world):
    h = login(client, "owner@test.in")
    # Bed A is already held by the fixture resident.
    r = client.post("/api/residents", json=onboard_payload(world["room_id"], bed="A"), headers=h)
    assert r.status_code == 409, r.get_json()
    assert "already allotted" in r.get_json()["message"]


def test_transfer_moves_occupancy_counts(client, world, app):
    h = login(client, "owner@test.in")
    room2 = client.post("/api/rooms/room", headers=h, json={
        "room_number": "102", "floor": 1, "room_type": "double",
        "total_beds": 2, "monthly_rent": 9000, "amenities": ["WiFi"]})
    assert room2.status_code == 201, room2.get_json()
    room2_id = room2.get_json()["data"]["id"]

    r = client.post(f"/api/residents/{world['profile_id']}/transfer",
                    json={"room_id": room2_id, "bed_number": "A"}, headers=h)
    assert r.status_code == 200, r.get_json()

    board = client.get("/api/rooms/bed-map", headers=h).get_json()["data"]
    by_number = {rm["room_number"]: rm for rm in board["rooms"]}
    assert by_number["101"]["occupied_beds"] == 0
    assert by_number["101"]["vacant_beds"] == ["A", "B"]
    assert by_number["102"]["occupied_beds"] == 1

    # Transferring onto an occupied bed conflicts.
    other = client.post("/api/residents", headers=h,
                        json=onboard_payload(world["room_id"], bed="A"))
    assert other.status_code == 201
    other_id = other.get_json()["data"]["profile"]["id"]
    clash = client.post(f"/api/residents/{other_id}/transfer",
                        json={"room_id": room2_id, "bed_number": "A"}, headers=h)
    assert clash.status_code == 409


def test_notice_then_vacate_frees_bed_and_settlement_maths(client, world):
    h = login(client, "owner@test.in")
    pid = world["profile_id"]  # deposit 16000, room 101 bed A

    notice = client.post(f"/api/residents/{pid}/notice", headers=h, json={
        "notice_date": date.today().isoformat(), "reason": "Relocating",
        "notice_period_days": 30})
    assert notice.status_code == 200, notice.get_json()
    body = notice.get_json()["data"]
    assert body["display_status"] == "on_notice"
    assert body["notice"]["days_remaining"] == 30

    preview = client.get(f"/api/residents/{pid}/vacate-preview", headers=h).get_json()["data"]
    assert preview["security_deposit"] == 16000
    assert preview["total_dues"] == 0  # no invoices in fixture

    vacate = client.post(f"/api/residents/{pid}/vacate", headers=h, json={
        "checklist": [
            {"item": "Bed frame", "condition": "damaged", "damage_charge": 1500},
            {"item": "Mattress", "condition": "ok", "damage_charge": 0},
            {"item": "Wardrobe", "condition": "damaged", "damage_charge": 500},
        ],
        "dues_amount": 3000,
        "notes": "Keys returned",
    })
    assert vacate.status_code == 200, vacate.get_json()
    settlement = vacate.get_json()["data"]["settlement"]
    # 16000 deposit - 3000 dues - 2000 damage = 11000 refund payable
    assert settlement["damage"] == 2000
    assert settlement["refund_payable"] == 11000
    assert settlement["balance_owed"] == 0

    board = client.get("/api/rooms/bed-map", headers=h).get_json()["data"]
    room = board["rooms"][0]
    assert room["occupied_beds"] == 0
    assert "A" in room["vacant_beds"]

    detail = client.get(f"/api/residents/{pid}", headers=h).get_json()["data"]
    assert detail["profile"]["display_status"] == "vacated"
    assert detail["profile"]["settlement_refund"] == 11000
    deposits = detail["billing"]["deposits"]
    assert deposits and deposits[0]["refund_amount"] == 11000

    # Second vacate is rejected.
    again = client.post(f"/api/residents/{pid}/vacate", json={}, headers=h)
    assert again.status_code == 400


def test_resident_isolation(client, world):
    owner_h = login(client, "owner@test.in")
    other = client.post("/api/residents", headers=owner_h,
                        json=onboard_payload(world["room_id"], bed="B"))
    assert other.status_code == 201
    other_id = other.get_json()["data"]["profile"]["id"]

    res_h = login(client, "res@test.in")
    # Own profile OK, another resident's 360 forbidden.
    assert client.get(f"/api/residents/{world['profile_id']}", headers=res_h).status_code == 200
    assert client.get(f"/api/residents/{other_id}", headers=res_h).status_code == 403
    assert client.get(f"/api/residents/{other_id}/documents", headers=res_h).status_code == 403
    # Directory only contains self.
    directory = client.get("/api/residents", headers=res_h).get_json()["data"]
    assert [row["profile"]["id"] for row in directory] == [world["profile_id"]]
    # Resident cannot onboard / serve notice.
    assert client.post("/api/residents", json=onboard_payload(world["room_id"]),
                       headers=res_h).status_code == 403


def test_kyc_verify_and_reject_flow(client, world):
    h = login(client, "owner@test.in")
    created = client.post("/api/residents", headers=h,
                          json=onboard_payload(world["room_id"], bed="B"))
    pid = created.get_json()["data"]["profile"]["id"]
    docs = client.get(f"/api/residents/{pid}/documents", headers=h).get_json()["data"]
    assert len(docs) == 1 and docs[0]["verification_status"] == "pending"

    rejected = client.put(f"/api/residents/{pid}/documents/{docs[0]['id']}/reject",
                          json={"reason": "Blurry scan"}, headers=h)
    assert rejected.status_code == 200
    detail = client.get(f"/api/residents/{pid}", headers=h).get_json()["data"]
    assert detail["kyc_status"] == "rejected"

    verified = client.put(f"/api/residents/{pid}/documents/{docs[0]['id']}/verify", headers=h)
    assert verified.status_code == 200
    detail = client.get(f"/api/residents/{pid}", headers=h).get_json()["data"]
    assert detail["kyc_status"] == "verified"

    audit = client.get(f"/api/audit?entity=resident&entity_id={pid}", headers=h)
    assert audit.status_code == 200
    actions = [e["action"] for e in audit.get_json()["data"]["items"]]
    assert "resident.onboarded" in actions
    assert "resident.kyc_verified" in actions


def test_bed_maintenance_blocks_allotment(client, world):
    h = login(client, "owner@test.in")
    r = client.post(f"/api/rooms/room/{world['room_id']}/beds/B/maintenance",
                    json={"maintenance": True}, headers=h)
    assert r.status_code == 200, r.get_json()
    blocked = client.post("/api/residents", headers=h,
                          json=onboard_payload(world["room_id"], bed="B"))
    assert blocked.status_code == 409
    assert "maintenance" in blocked.get_json()["message"]
    # Occupied bed cannot go under maintenance.
    occupied = client.post(f"/api/rooms/room/{world['room_id']}/beds/A/maintenance",
                           json={"maintenance": True}, headers=h)
    assert occupied.status_code == 409

"""Financials/billing/analytics: pro-rata, late fee, idempotent billing
run, partial payments, dues ageing, deposit refunds, resident isolation."""
from datetime import date, timedelta

from tests.conftest import login, make_user
from app.extensions import db
from app.models.resident import ResidentProfile
from app.models.financials import RentInvoice


def owner(client):
    return login(client, "owner@test.in")


def set_profile(app, world, **kw):
    with app.app_context():
        p = ResidentProfile.query.get(world["profile_id"])
        for k, v in kw.items():
            setattr(p, k, v)
        db.session.commit()


def add_invoice(app, world, number, total, due, status="sent",
                month=None, year=None, resident_id=None):
    with app.app_context():
        inv = RentInvoice(
            pg_id=world["pg_id"], resident_id=resident_id or world["profile_id"],
            invoice_number=number, billing_month=month or due.month,
            billing_year=year or due.year, rent_amount=total, meal_amount=0,
            other_charges=0, discount=0, late_fee=0, total_amount=total,
            due_date=due, status=status)
        db.session.add(inv)
        db.session.commit()
        return inv.id


def test_pro_rata_mid_month_join(client, app, world):
    # Joined 16 Jan, rent ₹8,000, Jan has 31 days -> 16 occupied days.
    set_profile(app, world, check_in_date=date(2026, 1, 16), monthly_rent=8000)
    r = client.post("/api/financials/billing-run/preview",
                    json={"month": 1, "year": 2026}, headers=owner(client))
    assert r.status_code == 200, r.get_json()
    line = r.get_json()["data"]["lines"][0]
    assert line["pro_rata"] is True
    assert line["occupied_days"] == 16 and line["days_in_month"] == 31
    assert line["rent_amount"] == round(8000 * 16 / 31, 2)  # 4129.03
    assert line["total_amount"] == line["rent_amount"]


def test_full_month_no_pro_rata_and_pending_charges(client, app, world):
    set_profile(app, world, check_in_date=date(2025, 6, 1), monthly_rent=8000)
    h = owner(client)
    r = client.post("/api/financials/charges", headers=h, json={
        "resident_id": world["profile_id"], "charge_type": "electricity",
        "description": "Jan electricity", "amount": 640,
        "charge_date": "2026-01-20"})
    assert r.status_code == 201, r.get_json()
    r = client.post("/api/financials/billing-run/preview",
                    json={"month": 1, "year": 2026}, headers=h)
    line = r.get_json()["data"]["lines"][0]
    assert line["pro_rata"] is False and line["rent_amount"] == 8000
    assert line["other_charges"] == 640
    assert line["total_amount"] == 8640


def test_late_fee_percent_and_flat(client, app, world):
    set_profile(app, world, check_in_date=date(2025, 6, 1), monthly_rent=8000)
    # Previous month invoice ₹10,000 unpaid and past due.
    add_invoice(app, world, "TRV-2025-9001", 10000, date(2025, 12, 5),
                month=12, year=2025)
    h = owner(client)
    r = client.put("/api/financials/settings", headers=h, json={
        "default_rent_due_day": 5, "late_fee_type": "percent",
        "late_fee_percent": 10, "grace_days": 0})
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["data"]["late_fee_type"] == "percent"
    r = client.post("/api/financials/billing-run/preview",
                    json={"month": 1, "year": 2026}, headers=h)
    line = r.get_json()["data"]["lines"][0]
    assert line["previous_overdue_balance"] == 10000
    assert line["late_fee"] == 1000  # 10% of overdue balance

    client.put("/api/financials/settings", headers=h, json={
        "late_fee_type": "flat", "late_fee_flat": 500})
    r = client.post("/api/financials/billing-run/preview",
                    json={"month": 1, "year": 2026}, headers=h)
    assert r.get_json()["data"]["lines"][0]["late_fee"] == 500


def test_billing_run_idempotent(client, app, world):
    set_profile(app, world, check_in_date=date(2025, 6, 1))
    h = owner(client)
    r1 = client.post("/api/financials/billing-run/confirm",
                     json={"month": 2, "year": 2026}, headers=h)
    assert r1.status_code == 200, r1.get_json()
    assert r1.get_json()["data"]["generated"] == 1
    r2 = client.post("/api/financials/billing-run/confirm",
                     json={"month": 2, "year": 2026}, headers=h)
    data = r2.get_json()["data"]
    assert data["generated"] == 0 and data["skipped"] == 1
    assert "already exists" in data["skipped_residents"][0]["reason"]
    with app.app_context():
        count = RentInvoice.query.filter_by(
            pg_id=world["pg_id"], billing_month=2, billing_year=2026).count()
    assert count == 1
    # Audit trail records the generation.
    r = client.get("/api/audit?entity=invoice", headers=h)
    assert "invoice.generated" in str(r.get_json())


def test_partial_then_full_payment(client, app, world):
    set_profile(app, world, check_in_date=date(2025, 6, 1), monthly_rent=8000)
    h = owner(client)
    client.post("/api/financials/billing-run/confirm",
                json={"month": 3, "year": 2026}, headers=h)
    inv = client.get("/api/financials/invoices?month=3&year=2026",
                     headers=h).get_json()["data"]["invoices"][0]
    client.post(f"/api/financials/invoices/{inv['id']}/send", headers=h)

    # Overpayment is rejected.
    r = client.post("/api/financials/payments", headers=h, json={
        "invoice_id": inv["id"], "amount_paid": 9000,
        "payment_date": "2026-03-03", "payment_method": "upi"})
    assert r.status_code == 400

    r = client.post("/api/financials/payments", headers=h, json={
        "invoice_id": inv["id"], "amount_paid": 3000,
        "payment_date": "2026-03-03", "payment_method": "upi",
        "transaction_reference": "UPI123"})
    assert r.status_code == 201, r.get_json()
    assert r.get_json()["data"]["receipt_number"].startswith("RCPT-")
    assert r.get_json()["data"]["invoice"]["status"] == "partially_paid"
    assert r.get_json()["data"]["invoice"]["balance"] == 5000

    r = client.post("/api/financials/payments", headers=h, json={
        "invoice_id": inv["id"], "amount_paid": 5000,
        "payment_date": "2026-03-04", "payment_method": "cash"})
    assert r.get_json()["data"]["invoice"]["status"] == "paid"
    assert r.get_json()["data"]["invoice"]["balance"] == 0


def test_waive_and_cancel_need_reason(client, app, world):
    h = owner(client)
    inv_id = add_invoice(app, world, "TRV-2026-9101", 5000,
                         date.today() + timedelta(days=5))
    assert client.post(f"/api/financials/invoices/{inv_id}/waive",
                       json={}, headers=h).status_code == 400
    r = client.post(f"/api/financials/invoices/{inv_id}/waive",
                    json={"reason": "Goodwill"}, headers=h)
    assert r.get_json()["data"]["status"] == "waived"
    assert r.get_json()["data"]["balance"] == 0


def test_dues_ageing_buckets(client, app, world):
    today = date.today()
    add_invoice(app, world, "TRV-AGE-1", 1000, today - timedelta(days=3))
    add_invoice(app, world, "TRV-AGE-2", 2000, today - timedelta(days=10))
    add_invoice(app, world, "TRV-AGE-3", 3000, today - timedelta(days=20))
    add_invoice(app, world, "TRV-AGE-4", 4000, today - timedelta(days=45))
    add_invoice(app, world, "TRV-AGE-5", 5000, today + timedelta(days=5))
    r = client.get("/api/financials/dues-ageing", headers=owner(client))
    assert r.status_code == 200, r.get_json()
    buckets = {b["bucket"]: b for b in r.get_json()["data"]["buckets"]}
    assert buckets["0–7 days"]["amount"] == 1000
    assert buckets["8–15 days"]["amount"] == 2000
    assert buckets["16–30 days"]["amount"] == 3000
    assert buckets["30+ days"]["amount"] == 4000
    assert buckets["Not due"]["amount"] == 5000
    assert r.get_json()["data"]["total_overdue"] == 10000
    assert buckets["30+ days"]["residents"][0]["days_overdue"] == 45


def test_deposit_refund_maths_with_deductions(client, app, world):
    # Deposit held ₹16,000 (from conftest profile).
    h = owner(client)
    # Cannot refund before checkout.
    r = client.post(f"/api/financials/deposits/dyn-{world['profile_id']}/refund",
                    headers=h, json={"refund_date": "2026-04-01"})
    assert r.status_code == 400
    set_profile(app, world, status="checked_out",
                check_out_date=date(2026, 3, 31))
    # Partial: refund ₹5,000 + deduction ₹1,000 -> balance ₹10,000.
    r = client.post(f"/api/financials/deposits/dyn-{world['profile_id']}/refund",
                    headers=h, json={
                        "refund_amount": 5000, "refund_date": "2026-04-01",
                        "deductions": [{"label": "Wall damage", "amount": 1000}]})
    assert r.status_code == 200, r.get_json()
    dep = r.get_json()["data"]
    assert dep["balance"] == 10000 and dep["status"] == "partially_refunded"
    # Over-refund rejected.
    r = client.post(f"/api/financials/deposits/{dep['id']}/refund", headers=h,
                    json={"refund_amount": 11000, "refund_date": "2026-04-02"})
    assert r.status_code == 400
    # Final: omit refund_amount -> balance minus deductions (10000 - 2000).
    r = client.post(f"/api/financials/deposits/{dep['id']}/refund", headers=h,
                    json={"refund_date": "2026-04-02",
                          "deductions": [{"label": "Cleaning", "amount": 2000}]})
    dep = r.get_json()["data"]
    assert dep["refund_amount"] == 13000
    assert dep["deduction_amount"] == 3000
    assert dep["balance"] == 0 and dep["status"] == "fully_refunded"


def test_resident_cannot_see_others_invoices(client, app, world):
    with app.app_context():
        other = make_user("res2@test.in", "9000000015", "resident", world["pg_id"])
        profile2 = ResidentProfile(
            user_id=other.id, pg_id=world["pg_id"], room_id=world["room_id"],
            bed_number="B", check_in_date=date(2025, 6, 1), monthly_rent=8000,
            security_deposit=16000, rent_due_date=5, status="active",
            purpose_of_stay="Work", permanent_address="X",
            city_of_origin="Chennai", state_of_origin="TN",
            id_proof_type="Aadhaar", id_proof_number="T2",
            emergency_contact_name="E", emergency_contact_phone="9000000019",
            emergency_contact_relation="Family")
        db.session.add(profile2)
        db.session.commit()
        profile2_id = profile2.id
    mine = add_invoice(app, world, "TRV-MINE-1", 8000, date.today())
    theirs = add_invoice(app, world, "TRV-THEIRS-1", 9000, date.today(),
                         resident_id=profile2_id)
    h = login(client, "res@test.in")
    rows = client.get("/api/financials/invoices?per_page=100",
                      headers=h).get_json()["data"]["invoices"]
    assert [r["id"] for r in rows] == [mine]
    assert client.get(f"/api/financials/invoices/{theirs}",
                      headers=h).status_code == 404
    assert client.get(f"/api/financials/invoices/{mine}",
                      headers=h).status_code == 200
    rows = client.get("/api/billing/my-invoices",
                      headers=h).get_json()["data"]["invoices"]
    assert [r["id"] for r in rows] == [mine]
    assert client.get(f"/api/billing/my-invoices/{theirs}",
                      headers=h).status_code == 404
    assert client.get(
        f"/api/financials/analytics/resident-ledger/{profile2_id}",
        headers=h).status_code == 404
    # Residents cannot use owner analytics / overview.
    assert client.get("/api/analytics", headers=h).status_code == 403
    assert client.get("/api/financials/overview", headers=h).status_code == 403


def test_expense_pnl_and_analytics(client, app, world):
    set_profile(app, world, check_in_date=date(2025, 6, 1), monthly_rent=8000)
    h = owner(client)
    today = date.today()
    client.post("/api/financials/billing-run/confirm",
                json={"month": today.month, "year": today.year}, headers=h)
    inv = client.get(
        f"/api/financials/invoices?month={today.month}&year={today.year}",
        headers=h).get_json()["data"]["invoices"][0]
    client.post(f"/api/financials/invoices/{inv['id']}/send", headers=h)
    client.post("/api/financials/payments", headers=h, json={
        "invoice_id": inv["id"], "amount_paid": 8000,
        "payment_date": today.isoformat(), "payment_method": "upi"})
    r = client.post("/api/financials/expenses", headers=h, json={
        "category": "grocery", "description": "Rice & dal", "amount": 2500,
        "expense_date": today.isoformat(), "payment_method": "cash"})
    assert r.status_code == 201, r.get_json()

    ov = client.get("/api/financials/overview", headers=h).get_json()["data"]
    assert ov["billed_this_month"] == 8000
    assert ov["collected_this_month"] == 8000
    assert ov["outstanding"] == 0 and ov["razorpay_connected"] is False

    pnl = client.get("/api/financials/pnl", headers=h).get_json()["data"]
    assert pnl["current"]["income_collected"] == 8000
    assert pnl["current"]["expenses"] == 2500
    assert pnl["current"]["net"] == 5500
    assert len(pnl["trend"]) == 6

    r = client.get("/api/analytics?months=3", headers=h)
    assert r.status_code == 200, r.get_json()
    data = r.get_json()["data"]
    assert len(data["collection_series"]) == 3
    assert data["collection_series"][-1]["collected"] == 8000
    assert data["food"]["grocery_cost_total"] == 2500
    assert data["occupancy"]["total_beds"] == 2
    assert data["properties"][0]["pg_id"] == world["pg_id"]
    assert data["complaints"]["total"] == 0
    assert data["complaints"]["avg_resolution_hours"] is None

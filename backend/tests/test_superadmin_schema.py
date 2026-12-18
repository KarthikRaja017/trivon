"""Schema sync, superadmin view-as-owner, reports, GET-route smoke."""
import os
import re
import uuid
from datetime import date, datetime, timedelta

from sqlalchemy import create_engine, inspect, text

from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.audit import AuditLog
from app.models.financials import RentInvoice, RentPayment
from conftest import login, make_user


def _user(email):
    return User.query.filter_by(email=email).first()


def _superadmin_headers(client):
    with client.application.app_context():
        if not _user("sa@test.in"):
            make_user("sa@test.in", "9000000001", "superadmin")
            db.session.commit()
    return login(client, "sa@test.in")


# ---------------------------------------------------------------- schema sync

def test_schema_sync_adds_missing_and_is_idempotent(tmp_path):
    from app.schema_sync import load_all_models, sync_engine
    engine = create_engine(f"sqlite:///{tmp_path}/old.db")
    with engine.begin() as conn:
        # Pre-rebuild schema: missing columns everywhere + legacy plaintext.
        conn.execute(text(
            "CREATE TABLE users (id VARCHAR(36) PRIMARY KEY, "
            "name VARCHAR(100), email VARCHAR(150), plain_password VARCHAR(255))"))
        conn.execute(text(
            "INSERT INTO users VALUES ('u1', 'Old Owner', 'o@x.in', 'secret')"))
        conn.execute(text(
            "CREATE TABLE resident_profiles (id VARCHAR(36) PRIMARY KEY, "
            "user_id VARCHAR(36))"))
    metadata = load_all_models()

    first = sync_engine(engine, metadata)
    assert first["errors"] == [], first
    assert first["changes"], "expected the old schema to need changes"
    inspector = inspect(engine)
    assert len(inspector.get_table_names()) == len(metadata.tables)
    resident_cols = {c["name"] for c in inspector.get_columns("resident_profiles")}
    assert "notice_reason" in resident_cols  # the reported production error
    user_cols = {c["name"] for c in inspector.get_columns("users")}
    assert "plain_password" not in user_cols
    assert {"role", "pg_id", "last_login"} <= user_cols
    with engine.connect() as conn:  # existing data preserved
        assert conn.execute(text("SELECT email FROM users")).scalar() == "o@x.in"

    second = sync_engine(engine, metadata)
    assert second == {"changes": [], "skipped": [], "errors": []}
    assert sync_engine(engine, metadata, dry_run=True)["changes"] == []
    engine.dispose()


def test_generated_postgres_sql_covers_every_table_and_column():
    from app.schema_sync import generate_postgres_sql, load_all_models
    metadata = load_all_models()
    sql = generate_postgres_sql(metadata)
    for table in metadata.tables.values():
        assert f'CREATE TABLE IF NOT EXISTS "{table.name}"' in sql
        for column in table.columns:
            assert (f'ALTER TABLE "{table.name}" ADD COLUMN IF NOT EXISTS '
                    f'"{column.name}"') in sql, f"{table.name}.{column.name}"
    assert 'ALTER TABLE "users" DROP COLUMN IF EXISTS "plain_password";' in sql
    # The committed script must be the current generated output.
    path = os.path.join(os.path.dirname(__file__), "..", "migrations",
                        "manual", "2026-12-18-sync-schema.sql")
    with open(path, encoding="utf-8") as fh:
        assert fh.read() == sql, "run: python generate_sync_sql.py"


# ------------------------------------------------------------------- view-as

def test_view_as_owner_isolation(client, world):
    sa = _superadmin_headers(client)
    with client.application.app_context():
        owner_a, owner_b = _user("owner@test.in"), _user("owner2@test.in")
        a_id, b_id = owner_a.id, owner_b.id

    as_a = dict(sa, **{"X-View-As-Owner": a_id})
    r = client.get("/api/portfolio", headers=as_a)
    assert r.status_code == 200, r.get_json()
    assert [p["name"] for p in r.get_json()["data"]] == ["PG One"]
    r = client.get("/api/operations/dashboard-summary", headers=as_a)
    assert r.status_code == 200 and r.get_json()["data"]["pgName"] == "PG One"
    r = client.get("/api/auth/me", headers=as_a)
    assert r.get_json()["data"]["user"]["email"] == "owner@test.in"
    assert r.get_json()["data"]["view_as"]["owner_id"] == a_id
    # Superadmin console still works while the header is set.
    assert client.get("/api/superadmin/owners", headers=as_a).status_code == 200

    as_b = dict(sa, **{"X-View-As-Owner": b_id})
    r = client.get("/api/portfolio", headers=as_b)
    assert [p["name"] for p in r.get_json()["data"]] == ["PG Two"]

    # Without the header the superadmin is not an owner.
    assert client.get("/api/portfolio", headers=sa).status_code == 403
    # Unknown owner id -> 404, not 500.
    bad = dict(sa, **{"X-View-As-Owner": str(uuid.uuid4())})
    assert client.get("/api/portfolio", headers=bad).status_code == 404


def test_view_as_header_rejected_for_non_superadmin(client, world):
    with client.application.app_context():
        owner_id = _user("owner@test.in").id
    for email in ("owner@test.in", "staff@test.in", "res@test.in"):
        headers = dict(login(client, email),
                       **{"X-View-As-Owner": owner_id})
        assert client.get("/api/portfolio", headers=headers).status_code == 403
        assert client.get("/api/residents", headers=headers).status_code == 403


def test_view_as_start_stop_and_action_audit(client, world):
    sa = _superadmin_headers(client)
    owner_headers = login(client, "owner@test.in")
    with client.application.app_context():
        owner_id = _user("owner@test.in").id

    assert client.post("/api/superadmin/view-as/start", headers=owner_headers,
                       json={"owner_id": owner_id}).status_code == 403
    assert client.post("/api/superadmin/view-as/start", headers=sa,
                       json={"owner_id": "missing"}).status_code == 404
    assert client.post("/api/superadmin/view-as/start", headers=sa,
                       json={}).status_code == 400
    r = client.post("/api/superadmin/view-as/start", headers=sa,
                    json={"owner_id": owner_id})
    assert r.status_code == 200, r.get_json()
    assert r.get_json()["data"]["owner"]["properties_count"] == 1

    # An action taken while viewing-as is audited as the superadmin actor
    # with the effective owner recorded.
    as_owner = dict(sa, **{"X-View-As-Owner": owner_id})
    r = client.post("/api/portfolio", headers=as_owner, json={
        "name": "View-As PG", "address": "2 St", "city": "Chennai",
        "pincode": "600002"})
    assert r.status_code in (200, 201), r.get_json()
    assert client.post("/api/superadmin/view-as/stop", headers=as_owner,
                       json={"owner_id": owner_id}).status_code == 200

    with client.application.app_context():
        rows = {a.action: a for a in AuditLog.query.all()}
        for action in ("view_as_start", "view_as_stop"):
            assert rows[action].actor_role == "superadmin"
            assert rows[action].meta["view_as_owner_id"] == owner_id
        created = rows["property.created"]
        assert created.actor_role == "superadmin"
        assert created.meta["effective_owner_id"] == owner_id


def test_superadmin_owners_list_shape(client, world):
    sa = _superadmin_headers(client)
    r = client.get("/api/superadmin/owners", headers=sa)
    assert r.status_code == 200
    owners = {o["email"]: o for o in r.get_json()["data"]}
    a = owners["owner@test.in"]
    assert a["properties_count"] == 1 and a["residents_count"] == 1
    assert a["plan"] == "free" and a["subscription_status"] == "trial"
    assert a["created_at"]
    assert client.get("/api/superadmin/owners",
                      headers=login(client, "owner@test.in")).status_code == 403


# -------------------------------------------------------------------- reports

def _seed_billing(world):
    pg = PGProperty.query.get(world["pg_id"])
    pg.subscription_plan = "professional"
    pg.subscription_start_date = datetime.utcnow() - timedelta(days=40)
    pg.subscription_end_date = datetime.utcnow() + timedelta(days=320)
    invoice = RentInvoice(
        pg_id=pg.id, resident_id=world["profile_id"], invoice_number="INV-T1",
        billing_month=date.today().month, billing_year=date.today().year,
        rent_amount=8000, total_amount=8000,
        due_date=date.today() - timedelta(days=10), status="overdue")
    db.session.add(invoice)
    db.session.flush()
    db.session.add(RentPayment(
        pg_id=pg.id, invoice_id=invoice.id, resident_id=world["profile_id"],
        amount_paid=3000, payment_date=date.today() - timedelta(days=2),
        payment_method="upi", receipt_number="REC-T1", is_verified=True))
    db.session.commit()


def test_superadmin_reports_shape_values_and_auth(client, world):
    with client.application.app_context():
        _seed_billing(world)
    sa = _superadmin_headers(client)
    r = client.get("/api/superadmin/reports", headers=sa)
    assert r.status_code == 200, r.get_json()
    data = r.get_json()["data"]
    assert data["overview"]["owners"] == 2
    assert data["overview"]["properties"] == 2
    assert data["overview"]["residents"] == 1
    assert data["overview"]["occupancy_rate"] == 50.0
    assert data["subscriptions"]["by_plan"] == {"professional": 1, "free": 1}
    assert data["subscriptions"]["by_status"] == {
        "trial": 1, "active": 1, "expired": 0}
    assert data["subscriptions"]["mrr_estimate"] == 3499
    assert data["collections"]["total_collected"] == 3000.0
    assert data["collections"]["total_due"] == 5000.0
    assert len(data["collections"]["by_month"]) == 12
    assert data["dues_ageing"]["8_15"] == {"amount": 5000.0, "invoice_count": 1}
    assert data["growth"]["owners_by_month"][-1]["owners"] == 2
    assert data["top_properties"][0]["name"] == "PG One"
    assert data["top_properties"][0]["collected"] == 3000.0
    assert isinstance(data["inactive_owners"], list)
    assert data["module_usage"]["financials"] >= 2
    assert data["module_usage"]["residents"] == 1

    # Plan filter narrows scope; bad dates are a 400, never a 500.
    r = client.get("/api/superadmin/reports?plan=professional", headers=sa)
    assert r.get_json()["data"]["overview"]["properties"] == 1
    assert client.get("/api/superadmin/reports?from=bad",
                      headers=sa).status_code == 400
    assert client.get("/api/superadmin/reports?from=2026-02-01&to=2026-01-01",
                      headers=sa).status_code == 400

    r = client.get("/api/superadmin/reports/export.csv", headers=sa)
    assert r.status_code == 200 and r.mimetype == "text/csv"
    body = r.get_data(as_text=True)
    assert body.startswith("id,name,email,phone,plan,subscription_status")
    assert "owner@test.in" in body and "professional,active" in body

    owner_headers = login(client, "owner@test.in")
    assert client.get("/api/superadmin/reports",
                      headers=owner_headers).status_code == 403
    assert client.get("/api/superadmin/reports/export.csv",
                      headers=owner_headers).status_code == 403
    assert client.get("/api/superadmin/reports").status_code == 401


def test_superadmin_reports_empty_database(client):
    sa = _superadmin_headers(client)
    r = client.get("/api/superadmin/reports", headers=sa)
    assert r.status_code == 200
    data = r.get_json()["data"]
    assert data["overview"] == {"owners": 0, "properties": 0, "rooms": 0,
                                "beds": 0, "occupied_beds": 0, "residents": 0,
                                "occupancy_rate": 0}
    assert data["collections"]["total_collected"] == 0
    assert data["top_properties"] == [] and data["inactive_owners"] == []


# ------------------------------------------------------------------ GET smoke

def _get_paths(app, ids):
    paths = []
    for rule in app.url_map.iter_rules():
        if "GET" not in rule.methods or rule.endpoint == "static":
            continue
        path = rule.rule
        for arg in rule.arguments:
            path = re.sub(r"<[^:>]*:?" + arg + r">",
                          ids.get(arg, str(uuid.uuid4())), path)
        paths.append(path)
    return sorted(set(paths))


def test_all_get_routes_no_500_seeded(client, world):
    with client.application.app_context():
        _seed_billing(world)
        owner_id = _user("owner@test.in").id
    headers = {
        "owner": login(client, "owner@test.in"),
        "staff": login(client, "staff@test.in"),
        "resident": login(client, "res@test.in"),
        "superadmin": _superadmin_headers(client),
    }
    ids = {"pg_id": world["pg_id"], "id": world["pg_id"],
           "room_id": world["room_id"], "resident_id": world["profile_id"],
           "res_id": world["profile_id"], "owner_id": owner_id}
    paths = _get_paths(client.application, ids)
    assert len(paths) > 100
    failures = [(role, path, client.get(path, headers=hdr).status_code)
                for path in paths for role, hdr in headers.items()]
    failures = [f for f in failures if f[2] >= 500]
    assert failures == []

    # Garbage query params must not 500 aggregates either.
    qs = ("?page=abc&per_page=xyz&months=abc&pg_id=all&from=bad&to=bad"
          "&date=bad&month=abc&year=abc&status=x&search=x&limit=abc")
    failures = [(role, path, client.get(path + qs, headers=headers[role]).status_code)
                for path in paths for role in ("owner", "superadmin", "resident")]
    assert [f for f in failures if f[2] >= 500] == []


def test_all_get_routes_no_500_empty(client):
    with client.application.app_context():
        make_user("own2@test.in", "9000000021", "owner")
        make_user("stf2@test.in", "9000000022", "staff")
        make_user("res2@test.in", "9000000023", "resident")
        db.session.commit()
    headers = {
        "owner": login(client, "own2@test.in"),
        "staff": login(client, "stf2@test.in"),
        "resident": login(client, "res2@test.in"),
        "superadmin": _superadmin_headers(client),
    }
    failures = [(role, path, client.get(path, headers=hdr).status_code)
                for path in _get_paths(client.application, {})
                for role, hdr in headers.items()]
    assert [f for f in failures if f[2] >= 500] == []

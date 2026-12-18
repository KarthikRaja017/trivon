"""Development-only RICH demo seed — clearly labelled sample data so every
industrial table/board shows realistic content in demos and screenshots.

Usage (PowerShell):
  $env:FLASK_ENV="development"; $env:SEED_DEMO="true"; $env:SEED_DEMO_PASSWORD="yourpass123"
  python seed_demo.py

Refuses to run in production or without SEED_DEMO_PASSWORD.
Idempotent: if the rich demo PG already exists, it exits without duplicating.
"""
import os, sys, random
from datetime import date, datetime, time, timedelta

if os.getenv("FLASK_ENV", "development") == "production":
    sys.exit("Refusing to seed demo data in production.")
if os.getenv("SEED_DEMO", "").lower() != "true":
    sys.exit('Set SEED_DEMO=true to seed demo data (development only).')
PASSWORD = os.getenv("SEED_DEMO_PASSWORD", "")
if len(PASSWORD) < 8:
    sys.exit("Set SEED_DEMO_PASSWORD (min 8 chars) — no default demo password exists.")

random.seed(42)
from app import create_app
from app.extensions import db
from app.models.user import User
from app.models.pg_property import PGProperty
from app.models.room import Room
from app.models.resident import ResidentProfile
from app.models.document import ResidentDocument
from app.models.financials import (RentInvoice, RentPayment, OtherCharge,
                                   ExpenseRecord, SecurityDeposit, FinancialSettings)
from app.models.food import (MealPlan, ResidentMealPlan, MealToken, MealFeedback,
                             WeeklyFoodMenu, GroceryItem, GroceryPurchase)
from app.models.maintenance import (MaintenanceRequest, MaintenanceComment,
                                    MaintenanceStatusLog, VendorContact)
from app.models.inventory import InventoryItem, InventoryAllocation, ProcurementRequest
from app.models.security import VisitorLog, AccessLog, CurfewRequest
from app.models.staff import StaffProfile, StaffSalaryPayment
from app.models.audit import AuditLog

app = create_app("development")
TODAY = date.today()

with app.app_context():
    db.create_all()
    if PGProperty.query.filter_by(name="Demo PG (sample data)").first() and \
       ResidentProfile.query.count() >= 10:
        print("Rich demo data already present — skipping.")
        sys.exit(0)

    def user(name, email, phone, role):
        u = User.query.filter_by(email=email).first()
        if not u:
            u = User(name=name, email=email, phone=phone, role=role,
                     is_active=True, is_verified=True)
            u.set_password(PASSWORD)
            db.session.add(u); db.session.flush()
        return u

    owner = user("Demo Owner", "owner@demo.trivon.in", "9000000001", "owner")
    pg = PGProperty.query.filter_by(owner_id=owner.id, name="Demo PG (sample data)").first()
    if not pg:
        pg = PGProperty(name="Demo PG (sample data)", address="14 Demo Street, T. Nagar",
                        city="Chennai", pincode="600017", owner_id=owner.id,
                        total_floors=3, total_rooms=8, total_beds=18,
                        amenities=["WiFi", "Food", "AC", "Laundry", "CCTV"],
                        approval_status="active", subscription_plan="professional",
                        subscription_start_date=datetime.utcnow() - timedelta(days=12),
                        subscription_end_date=datetime.utcnow() + timedelta(days=18))
        db.session.add(pg); db.session.flush()
    owner.pg_id = pg.id

    pg2 = PGProperty.query.filter_by(owner_id=owner.id, name="Demo PG Annex (sample data)").first()
    if not pg2:
        pg2 = PGProperty(name="Demo PG Annex (sample data)", address="9 Sample Road, Velachery",
                         city="Chennai", pincode="600042", owner_id=owner.id,
                         total_floors=2, total_rooms=5, total_beds=10,
                         amenities=["WiFi", "Food"], approval_status="active",
                         subscription_plan="professional")
        db.session.add(pg2); db.session.flush()

    room_specs = [("101", 1, "double", 2, 8500), ("102", 1, "triple", 3, 6500),
                  ("103", 1, "single", 1, 12000), ("201", 2, "double", 2, 9000),
                  ("202", 2, "triple", 3, 6800), ("203", 2, "double", 2, 8800),
                  ("301", 3, "dormitory", 4, 5500), ("302", 3, "single", 1, 12500)]
    rooms = {}
    for num, floor, rtype, beds, rent in room_specs:
        r = Room.query.filter_by(pg_id=pg.id, room_number=num).first()
        if not r:
            r = Room(pg_id=pg.id, room_number=num, floor=floor, room_type=rtype,
                     total_beds=beds, occupied_beds=0, monthly_rent=rent,
                     amenities=["WiFi", "Cot", "Cupboard"], status="available")
            db.session.add(r); db.session.flush()
        rooms[num] = r
    for num, floor, rtype, beds, rent in [("A1", 1, "double", 2, 8000), ("A2", 1, "triple", 3, 6200),
                                          ("B1", 2, "double", 2, 8200), ("B2", 2, "triple", 3, 6400)]:
        if not Room.query.filter_by(pg_id=pg2.id, room_number=num).first():
            db.session.add(Room(pg_id=pg2.id, room_number=num, floor=floor, room_type=rtype,
                                total_beds=beds, occupied_beds=0, monthly_rent=rent,
                                amenities=["WiFi"], status="available"))
    db.session.flush()

    staff_specs = [("Demo Staff", "staff@demo.trivon.in", "9000000002", "Manager", 28000),
                   ("Ravi Cook", "cook@demo.trivon.in", "9000000012", "Cook", 18000),
                   ("Meena Cleaner", "cleaner@demo.trivon.in", "9000000013", "Housekeeping", 14000),
                   ("Arun Security", "security@demo.trivon.in", "9000000014", "Security Guard", 16000),
                   ("Divya Warden", "warden@demo.trivon.in", "9000000015", "Warden", 24000)]
    staff_users, staff_profiles = [], []
    for name, email, phone, title, salary in staff_specs:
        su = user(name, email, phone, "staff"); su.pg_id = pg.id
        staff_users.append(su)
        sp = StaffProfile.query.filter_by(user_id=su.id).first()
        if not sp:
            sp = StaffProfile(user_id=su.id, pg_id=pg.id, name=name, email=email, phone=phone,
                              role_title=title, salary=salary, status="active",
                              joining_date=TODAY - timedelta(days=random.randint(90, 400)),
                              shift_status="on_duty")
            db.session.add(sp); db.session.flush()
        staff_profiles.append(sp)
        for m_back in (1, 2):
            d = (TODAY.replace(day=1) - timedelta(days=28 * m_back)).replace(day=28)
            if not StaffSalaryPayment.query.filter_by(staff_id=sp.id, month=d.month, year=d.year).first():
                db.session.add(StaffSalaryPayment(
                    staff_id=sp.id, month=d.month, year=d.year, amount=salary,
                    payment_date=d, payment_method="bank_transfer", status="paid"))

    names = ["Aarav Sharma", "Diya Patel", "Kavin Raj", "Priya Nair", "Rohan Mehta",
             "Sneha Reddy", "Vikram Singh", "Ananya Iyer", "Arjun Kumar", "Meera Joshi",
             "Nikhil Verma", "Kavitha Mani", "Rahul Das", "Ishita Rao", "Surya Prakash"]
    bed_plan = [("101", "A"), ("101", "B"), ("102", "A"), ("102", "B"), ("102", "C"),
                ("103", "A"), ("201", "A"), ("201", "B"), ("202", "A"), ("202", "B"),
                ("203", "A"), ("301", "A"), ("301", "B"), ("301", "C"), ("302", "A")]
    residents = []
    for i, (name, (room_no, bed)) in enumerate(zip(names, bed_plan)):
        email = "resident@demo.trivon.in" if i == 0 else f"resident{i+1}@demo.trivon.in"
        ru = user(name if i else "Demo Resident", email, f"90000001{i:02d}", "resident")
        ru.pg_id = pg.id
        room = rooms[room_no]
        prof = ResidentProfile.query.filter_by(user_id=ru.id).first()
        if not prof:
            joined = TODAY - timedelta(days=random.choice([12, 35, 68, 95, 140, 210, 320]))
            status = "notice" if i in (4, 11) else "active"
            prof = ResidentProfile(
                user_id=ru.id, pg_id=pg.id, room_id=room.id, bed_number=bed,
                check_in_date=joined, monthly_rent=room.monthly_rent,
                security_deposit=room.monthly_rent * 2, rent_due_date=5, status=status,
                notice_date=TODAY - timedelta(days=9) if status == "notice" else None,
                notice_period_days=30,
                purpose_of_stay=random.choice(["Work", "Studies", "Internship"]),
                company_or_college=random.choice(["Demo IT Park", "Sample University", "Example Labs"]),
                permanent_address=f"{i+3} Sample Nagar",
                city_of_origin=random.choice(["Madurai", "Coimbatore", "Salem", "Trichy"]),
                state_of_origin="Tamil Nadu", id_proof_type="Aadhaar",
                id_proof_number=f"DEMO-{1000+i}",
                emergency_contact_name=f"Parent of {name.split()[0]}",
                emergency_contact_phone=f"90000002{i:02d}", emergency_contact_relation="Family",
                meal_opted=True, breakfast_opted=True, lunch_opted=i % 3 != 0, dinner_opted=True)
            db.session.add(prof); db.session.flush()
            room.occupied_beds = (room.occupied_beds or 0) + 1
            if room.occupied_beds >= room.total_beds:
                room.status = "fully_occupied"
            db.session.add(ResidentDocument(
                resident_id=prof.id, document_type="id_proof",
                file_path=f"demo/kyc-{i}.pdf", file_name=f"aadhaar-demo-{i}.pdf",
                file_size=204800, mime_type="application/pdf",
                is_verified=i not in (2, 9, 13),
                verified_by=owner.id if i not in (2, 9, 13) else None,
                verified_at=datetime.utcnow() if i not in (2, 9, 13) else None))
            db.session.add(SecurityDeposit(
                pg_id=pg.id, resident_id=prof.id, amount=room.monthly_rent * 2,
                paid_date=joined, status="held", refund_amount=0))
        residents.append((ru, prof))
    db.session.flush()

    if not FinancialSettings.query.filter_by(pg_id=pg.id).first():
        db.session.add(FinancialSettings(pg_id=pg.id, default_rent_due_day=5, late_fee_percent=2))
        db.session.flush()

    inv_seq = [1000]
    def make_invoice(prof, room, year, month, status, paid_ratio=0):
        inv_seq[0] += 1
        rent = float(room.monthly_rent); meal = 3500.0
        other = random.choice([0, 0, 420, 650, 900])
        late = 250.0 if status == "overdue" else 0.0
        total = rent + meal + other + late
        due = date(year, month, 5)
        inv = RentInvoice(pg_id=pg.id, resident_id=prof.id,
                          invoice_number=f"INV-{year}{month:02d}-{inv_seq[0]}",
                          billing_month=month, billing_year=year, rent_amount=rent,
                          meal_amount=meal, other_charges=other, discount=0,
                          late_fee=late, total_amount=total, due_date=due, status=status)
        db.session.add(inv); db.session.flush()
        if paid_ratio:
            amt = round(total * paid_ratio, 2)
            db.session.add(RentPayment(
                pg_id=pg.id, invoice_id=inv.id, resident_id=prof.id, amount_paid=amt,
                payment_date=min(due + timedelta(days=random.randint(0, 6)), TODAY),
                payment_method=random.choice(["upi", "upi", "cash", "bank_transfer"]),
                transaction_reference=f"DEMO-TXN-{inv_seq[0]}",
                collected_by=owner.id, receipt_number=f"RCPT-{inv_seq[0]}",
                is_verified=True))
        return inv

    months = []
    y, m = TODAY.year, TODAY.month
    for back in (2, 1, 0):
        mm, yy = m - back, y
        while mm <= 0:
            mm += 12; yy -= 1
        months.append((yy, mm))
    room_by_id = {v.id: v for v in rooms.values()}
    for idx, (ru, prof) in enumerate(residents):
        room = room_by_id[prof.room_id]
        make_invoice(prof, room, *months[0], "paid", 1.0)
        make_invoice(prof, room, *months[1], "paid" if idx % 5 else "partially_paid",
                     1.0 if idx % 5 else 0.5)
        cur_status = ["paid", "paid", "sent", "partially_paid", "overdue", "sent"][idx % 6]
        if TODAY.day <= 5 and cur_status == "overdue":
            cur_status = "sent"
        make_invoice(prof, room, *months[2], cur_status,
                     1.0 if cur_status == "paid" else 0.4 if cur_status == "partially_paid" else 0)
        if idx % 4 == 0:
            db.session.add(OtherCharge(
                pg_id=pg.id, resident_id=prof.id, charge_type="electricity",
                description=f"Electricity share — Room {room.room_number}",
                amount=random.choice([380, 460, 540]), charge_date=TODAY - timedelta(days=3)))

    for back in range(3):
        base = TODAY - timedelta(days=30 * back)
        for cat, desc, amt in [("grocery", "Monthly grocery purchase", 68500),
                               ("electricity", "EB bill", 21400), ("water", "Water tanker", 6000),
                               ("internet", "Broadband", 1499), ("cleaning", "Cleaning supplies", 3200),
                               ("maintenance", "Plumbing repair", 4500), ("staff_salary", "Staff salaries", 100000)]:
            db.session.add(ExpenseRecord(
                pg_id=pg.id, category=cat, description=f"{desc} (demo)",
                amount=amt + random.randint(-1500, 1500),
                expense_date=base.replace(day=min(10, base.day)),
                paid_by=owner.id, payment_method="bank_transfer", vendor_name="Demo Vendor"))

    plan = MealPlan.query.filter_by(pg_id=pg.id).first()
    if not plan:
        plan = MealPlan(pg_id=pg.id, monthly_meal_cost=3500, per_meal_cost=60,
                        breakfast_time=time(8, 0), lunch_time=time(13, 0), dinner_time=time(20, 0))
        db.session.add(plan); db.session.flush()
    menu = {0: ("Idli, sambar", "Rice, dal, poriyal", "Chapati, kurma"),
            1: ("Pongal, chutney", "Lemon rice, appalam", "Dosa, sambar"),
            2: ("Poha, tea", "Rice, rasam, kootu", "Parotta, salna"),
            3: ("Upma, kesari", "Biryani (veg), raita", "Idiyappam, stew"),
            4: ("Dosa, chutney", "Rice, sambar, fry", "Chapati, dal fry"),
            5: ("Puri, masala", "Curd rice, pickle", "Noodles, manchurian"),
            6: ("Special breakfast", "Meals, sweet", "Biryani night")}
    for dow, (b, l, d) in menu.items():
        if not WeeklyFoodMenu.query.filter_by(pg_id=pg.id, day_of_week=dow).first():
            db.session.add(WeeklyFoodMenu(pg_id=pg.id, day_of_week=dow, breakfast_items=b,
                                          lunch_items=l, dinner_items=d))
    for i, (ru, prof) in enumerate(residents):
        if not ResidentMealPlan.query.filter_by(resident_id=ru.id).first():
            db.session.add(ResidentMealPlan(resident_id=ru.id, pg_id=pg.id, meal_plan_id=plan.id,
                                            breakfast_opted=True, lunch_opted=i % 3 != 0, dinner_opted=True))
        for meal in ("breakfast", "lunch", "dinner"):
            if meal == "lunch" and i % 3 == 0:
                status = "cancelled"
            elif meal == "breakfast":
                status = "claimed" if i % 4 else "pending"
            else:
                status = "confirmed" if i % 5 else "skipped"
            if not MealToken.query.filter_by(resident_id=prof.id, date=TODAY, meal_type=meal).first():
                db.session.add(MealToken(
                    resident_id=prof.id, pg_id=pg.id, date=TODAY, meal_type=meal, status=status,
                    token_code=f"DEMO-{meal[:2].upper()}-{1000+i}",
                    claimed_at=datetime.utcnow() if status == "claimed" else None))
        for back in (1, 3, 6):
            db.session.add(MealFeedback(resident_id=prof.id, pg_id=pg.id,
                                        date=TODAY - timedelta(days=back),
                                        meal_type=random.choice(["breakfast", "lunch", "dinner"]),
                                        rating=random.choice([3, 4, 4, 5, 5]),
                                        comment=random.choice(["Good taste", "Less spicy please",
                                                               "Quantity was enough", "Loved it", ""])))
    for name, cat, stock, minimum, unit, cost in [
            ("Rice", "grains", 180, 50, "kg", 52), ("Toor dal", "grains", 34, 20, "kg", 145),
            ("Cooking oil", "oils", 26, 15, "litre", 135), ("Milk", "dairy", 12, 20, "litre", 58),
            ("Eggs", "dairy", 240, 100, "pcs", 6), ("Onion", "vegetables", 45, 25, "kg", 38),
            ("Tomato", "vegetables", 18, 20, "kg", 42), ("Atta", "grains", 60, 25, "kg", 45)]:
        if not GroceryItem.query.filter_by(pg_id=pg.id, name=name).first():
            gi = GroceryItem(pg_id=pg.id, name=name, category=cat, unit=unit,
                             current_stock=stock, minimum_stock_alert=minimum, cost_per_unit=cost)
            db.session.add(gi); db.session.flush()
            db.session.add(GroceryPurchase(pg_id=pg.id, item_id=gi.id, quantity=stock,
                                           cost_per_unit=cost, total_cost=stock * cost,
                                           purchased_by=owner.id))

    for vn, vp, vs in [("Sri Plumbing Works", "9000000031", "Plumbing"),
                       ("Bright Electricals", "9000000032", "Electrical"),
                       ("CoolAir Services", "9000000033", "AC Service")]:
        if not VendorContact.query.filter_by(pg_id=pg.id, name=vn).first():
            db.session.add(VendorContact(pg_id=pg.id, name=vn, phone=vp, specialty=vs, is_active=True))
    tickets = [
        ("Water leakage in bathroom", "plumbing", "high", "in_progress", 0),
        ("Fan not working", "electrical", "medium", "assigned", 1),
        ("WiFi very slow on 2nd floor", "internet", "medium", "open", 2),
        ("AC cooling issue", "ac", "high", "open", 5),
        ("Broken cupboard handle", "carpentry", "low", "resolved", 3),
        ("Geyser not heating", "electrical", "high", "in_progress", 6),
        ("Drain blockage", "plumbing", "urgent", "open", 7),
        ("Tube light flickering", "electrical", "low", "closed", 8),
        ("Door lock jammed", "carpentry", "medium", "assigned", 9),
        ("Water pressure low", "plumbing", "medium", "resolved", 10),
    ]
    for title, cat, prio, status, ridx in tickets:
        ru, prof = residents[ridx]
        if MaintenanceRequest.query.filter_by(pg_id=pg.id, title=title).first():
            continue
        created = datetime.utcnow() - timedelta(hours=random.choice([5, 20, 30, 52, 96]))
        t = MaintenanceRequest(
            pg_id=pg.id, resident_id=prof.id, room_id=prof.room_id, category=cat, title=title,
            description=f"{title} — reported by resident (demo ticket).",
            priority=prio, status=status,
            assigned_to=staff_users[0].id if status in ("assigned", "in_progress") else None,
            due_date=(created + timedelta(hours=24 if prio in ("high", "urgent") else 72)).date(),
            resolved_at=datetime.utcnow() - timedelta(hours=4) if status in ("resolved", "closed") else None,
            created_at=created)
        db.session.add(t); db.session.flush()
        db.session.add(MaintenanceStatusLog(request_id=t.id, changed_by=ru.id,
                                            old_status="new", new_status="open", note="Ticket created"))
        if status != "open":
            db.session.add(MaintenanceStatusLog(request_id=t.id, changed_by=staff_users[0].id,
                                                old_status="open", new_status=status, note="Updated by staff"))
        db.session.add(MaintenanceComment(request_id=t.id, user_id=staff_users[0].id,
                                          comment="We are looking into this. (demo)"))

    inv_specs = [("Ceiling fan", "electrical", 22, 20, 2, 2100), ("Cot", "furniture", 20, 18, 1, 4500),
                 ("Mattress", "furniture", 24, 18, 2, 3200), ("Study table", "furniture", 16, 14, 1, 2800),
                 ("Water can 20L", "consumables", 30, 22, 0, 90), ("LPG cylinder", "kitchen", 6, 4, 1, 950),
                 ("Cleaning liquid", "consumables", 8, 5, 0, 340), ("LED bulb", "electrical", 40, 30, 2, 140),
                 ("Washing machine", "appliances", 3, 3, 0, 18500), ("RO purifier", "appliances", 2, 2, 0, 12400)]
    for name, cat, total, in_use, maint, price in inv_specs:
        if InventoryItem.query.filter_by(pg_id=pg.id, name=name).first():
            continue
        item = InventoryItem(pg_id=pg.id, name=name, category=cat, total_quantity=total,
                             in_use_quantity=in_use, maintenance_quantity=maint,
                             location="Store room", unit_price=price, min_threshold=3)
        db.session.add(item); db.session.flush()
        room = random.choice(list(rooms.values()))
        db.session.add(InventoryAllocation(inventory_item_id=item.id, room_id=room.id,
                                           quantity=max(1, in_use // 4), notes="Demo allocation"))
    if not ProcurementRequest.query.first():
        item = InventoryItem.query.filter_by(pg_id=pg.id, name="Water can 20L").first()
        if item:
            db.session.add(ProcurementRequest(inventory_item_id=item.id, quantity=20,
                                              unit_price=90, status="pending", notes="Monthly refill (demo)"))

    for i in range(8):
        ru, prof = residents[i]
        inside = i < 3
        entry = datetime.utcnow() - timedelta(hours=random.choice([1, 2, 5, 26, 50]))
        db.session.add(VisitorLog(
            pg_id=pg.id, resident_id=prof.id, visitor_name=f"Guest of {ru.name.split()[0]}",
            visitor_phone=f"90000004{i:02d}", purpose=random.choice(["Family visit", "Delivery", "Friend"]),
            entry_time=entry, exit_time=None if inside else entry + timedelta(hours=2),
            status="inside" if inside else "checked_out", gate_pass_code=f"GP-DEMO-{i}"))
    for i, (ru, prof) in enumerate(residents[:10]):
        db.session.add(AccessLog(pg_id=pg.id, user_id=ru.id, resident_name=ru.name,
                                 room_number=room_by_id[prof.room_id].room_number,
                                 access_point="Main gate", method="app",
                                 scan_time=datetime.utcnow() - timedelta(hours=random.randint(1, 30))))
    for i in (1, 6):
        ru, prof = residents[i]
        db.session.add(CurfewRequest(resident_id=prof.id, request_date=TODAY,
                                     expected_return_time=datetime.combine(TODAY, time(23, 30)),
                                     reason="Late shift at office (demo)",
                                     status="pending" if i == 1 else "approved",
                                     approved_by=None if i == 1 else owner.id))

    for action, entity, desc in [
            ("resident.onboarded", "resident", "Resident onboarded to Room 101 Bed A (demo)"),
            ("invoice.generated", "invoice", "Monthly bills generated for current month (demo)"),
            ("payment.recorded", "payment", "UPI payment recorded against invoice (demo)"),
            ("ticket.created", "ticket", "Maintenance ticket raised: Water leakage (demo)")]:
        db.session.add(AuditLog(pg_id=pg.id, actor_id=owner.id, actor_name=owner.name,
                                actor_role="owner", action=action, entity=entity,
                                description=desc, meta={}))


    db.session.commit()  # core demo data first
    # ---- Industrial modules: gate passes, SOS, tasks, attendance, leave,
    #      notices, polls, packages, guest meals (demo) ----
    try:
        from app.models.security import GatePass, SosEvent
        from app.models.staff import StaffAttendance, StaffTask, StaffLeave
        from app.models.resident_experience import Notice, Poll, PollVote, PackageLog
        from app.models.food import GuestMealRequest
        db.create_all()
        for i, (ptype, status) in enumerate([("late_entry", "pending"), ("guest_pass", "pending"),
                                             ("leave", "approved"), ("late_entry", "approved"),
                                             ("guest_pass", "rejected")]):
            ru, prof = residents[i]
            db.session.add(GatePass(pg_id=pg.id, resident_id=prof.id, pass_type=ptype,
                                    pass_date=TODAY + timedelta(days=i % 3),
                                    reason="Demo gate pass request", status=status,
                                    guest_name="Demo Guest" if ptype == "guest_pass" else None,
                                    decided_by=owner.id if status != "pending" else None,
                                    decided_at=datetime.utcnow() if status != "pending" else None))
        ru, prof = residents[3]
        db.session.add(SosEvent(pg_id=pg.id, resident_id=prof.id, raised_by=ru.id,
                                raised_by_name=ru.name, location="Room 102 corridor",
                                message="Demo SOS event (sample)", status="resolved",
                                resolved_by=staff_users[0].id, resolved_at=datetime.utcnow(),
                                note="Checked — demo drill"))
        for sp in staff_profiles:
            for back in range(0, 14):
                d = TODAY - timedelta(days=back)
                if d.weekday() == 6:
                    continue
                db.session.add(StaffAttendance(
                    pg_id=pg.id, staff_id=sp.id, attendance_date=d,
                    status=random.choice(["present"] * 8 + ["absent", "half_day", "leave"]),
                    marked_by=staff_users[0].id))
        for title, cat, status, sidx in [
                ("Clean kitchen and dining hall", "cleaning", "assigned", 2),
                ("Prepare lunch for 15 residents", "kitchen", "in_progress", 1),
                ("Night gate duty and visitor log", "security", "proof_submitted", 3),
                ("Deep clean 2nd floor washrooms", "cleaning", "verified", 2),
                ("Check water tank level", "maintenance", "assigned", 0),
                ("Serve dinner and close kitchen", "kitchen", "assigned", 1)]:
            db.session.add(StaffTask(pg_id=pg.id, staff_id=staff_profiles[sidx].id, title=title,
                                     category=cat, priority="medium", due_date=TODAY,
                                     status=status, assigned_by=owner.id,
                                     proof_url="demo/proof.jpg" if status in ("proof_submitted", "verified") else None,
                                     verified_by=owner.id if status == "verified" else None))
        db.session.add(StaffLeave(pg_id=pg.id, staff_id=staff_profiles[1].id, leave_type="casual",
                                  from_date=TODAY + timedelta(days=5), to_date=TODAY + timedelta(days=6),
                                  reason="Family function (demo)", status="pending"))
        db.session.add(StaffLeave(pg_id=pg.id, staff_id=staff_profiles[2].id, leave_type="sick",
                                  from_date=TODAY - timedelta(days=4), to_date=TODAY - timedelta(days=3),
                                  reason="Fever (demo)", status="approved", decided_by=owner.id))
        for title, body, cat, pinned in [
                ("Water tank cleaning on Sunday", "Water supply will pause 10 AM–12 PM on Sunday for tank cleaning. (demo notice)", "maintenance", True),
                ("Rent due date reminder", "Please pay rent by the 5th to avoid late fee. (demo notice)", "billing", False),
                ("Sunday special menu voting open", "Vote for Sunday special in the Community tab. (demo notice)", "food", False)]:
            db.session.add(Notice(pg_id=pg.id, title=title, body=body, category=cat,
                                  pinned=pinned, created_by=owner.id))
        poll = Poll(pg_id=pg.id, question="Sunday special — what should the kitchen make?",
                    options=["Chicken biryani", "Veg biryani", "Parotta + salna", "Fried rice"],
                    status="open", created_by=owner.id)
        db.session.add(poll); db.session.flush()
        for i, (ru, prof) in enumerate(residents[:9]):
            db.session.add(PollVote(poll_id=poll.id, user_id=ru.id, option_index=i % 4))
        for i, (courier, desc, status) in enumerate([
                ("Amazon", "Book parcel", "received"), ("Flipkart", "Shoes box", "received"),
                ("DTDC", "Documents envelope", "collected"), ("Meesho", "Clothing packet", "received")]):
            ru, prof = residents[i]
            db.session.add(PackageLog(pg_id=pg.id, resident_id=prof.id, courier=courier,
                                      description=f"{desc} (demo)", status=status,
                                      received_by=staff_users[3].id,
                                      collected_at=datetime.utcnow() if status == "collected" else None,
                                      collected_by=ru.id if status == "collected" else None))
        for i, (meal, status) in enumerate([("dinner", "pending"), ("lunch", "pending"),
                                            ("dinner", "approved")]):
            ru, prof = residents[i + 2]
            db.session.add(GuestMealRequest(pg_id=pg.id, resident_id=ru.id,
                                            guest_name="Demo Guest", meal_type=meal,
                                            date=TODAY, guest_count=1, charge_amount=120,
                                            status=status,
                                            decided_by=owner.id if status == "approved" else None,
                                            decided_at=datetime.utcnow() if status == "approved" else None))
    except Exception as e:
        db.session.rollback()
        import traceback; traceback.print_exc(); print(f"Industrial seed extension skipped: {e}")

    db.session.commit()
    print("Rich demo seed complete (sample data only).")
    print("Logins: owner@demo.trivon.in / staff@demo.trivon.in / resident@demo.trivon.in")
    print("Password = your SEED_DEMO_PASSWORD.")

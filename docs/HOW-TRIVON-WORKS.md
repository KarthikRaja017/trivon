# How Trivon Works — Smart PG Management Platform

Trivon (Trivon Stay by Orynez) replaces registers, paper meal tokens, WhatsApp
complaints and rent-chasing for Indian paying-guest accommodations with one
web platform for three roles: **Owner**, **Staff**, **Resident** (plus a
**Superadmin** console for the platform operator).

## Complete flow

### Owner
1. **Sign up** (Create owner account) with PG name/address/city → property is
   created and auto-selected after login. Add more properties any time under
   **Multi-PG**; switch property from the header selector.
2. **Rooms** — add rooms/beds, rent per bed, amenities; occupancy heatmap
   shows available / occupied / maintenance.
3. **Residents** — add resident (full page form) with room/bed, rent, deposit,
   KYC details; resident gets login credentials. Notice period, checkout and
   room audit flows live on the resident profile.
4. **Food** — publish menu, set meal timings/cut-offs; generate daily roster
   PINs/QR tokens; residents claim with their 4-digit meal OTP; kitchen sees
   live headcount; grocery inventory + feedback ratings tracked.
5. **Financials** — generate monthly invoices (pro-rated for mid-month joins),
   late-fee settings, electricity/other charges split per room, record
   payments, deposits ledger, expenses, dues dashboard, invoice PDF.
6. **Maintenance** — resident tickets with category/priority, assign to staff,
   status flow Pending → In Progress → Resolved, comments, ratings, vendors.
7. **Security** — visitor log, gate passes, curfew requests, entry/exit log.
8. **Staff** — roster, attendance, salary/payroll records, documents.
9. **Inventory** — assets/consumables, allocations, procurement, low-stock.
10. **Analytics** — occupancy, revenue/collection, trends, CSV export.
11. **Resident Experience / Notifications / Settings / Help** — community,
    announcements, property + account settings.

### Staff
Login → assigned PG only. Verify meal tokens at the counter, work assigned
maintenance tickets, mark attendance/tasks, register visitors. Staff cannot
see other properties or owner-only areas (enforced server-side).

### Resident
Login → own data only: meal plan + token/OTP, menu, own invoices/dues,
raise maintenance tickets, gate-pass/curfew requests, notices. Residents
cannot list staff, other residents, or other properties (enforced
server-side, covered by tests).

## Module map (9 modules)
1. Smart Food · 2. Financials & Billing · 3. Operations & Maintenance ·
4. Resident Experience · 5. Inventory & Assets · 6. Access & Security ·
7. Staff & Payroll · 8. Analytics · 9. Multi-PG Portfolio.

## Pricing (from business proposal)
- **Starter ₹1,499/mo** (₹14,990/yr) — single PG ≤20 rooms, modules 1–5, up to 3 staff.
- **Professional ₹3,499/mo** (₹34,990/yr) — 1–3 PGs ≤75 rooms, all 9 modules, up to 10 staff.
- **Enterprise custom** — 4+ PGs, unlimited, priority support.
- 30-day free trial, no card required. Subscription billing itself needs
  Razorpay live keys (below) before it can charge owners.

## Run it (Windows PowerShell, no Docker)
Backend (port 5001):
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env   # fill SECRET_KEY + JWT_SECRET_KEY
$env:FLASK_ENV="development"; $env:SEED_DEMO="true"; $env:SEED_DEMO_PASSWORD="choose-a-password"
python seed_demo.py      # optional demo data
python run.py
```
Frontend (port 3000):
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:3000 — demo logins (only if seeded):
`owner@demo.trivon.in`, `staff@demo.trivon.in`, `resident@demo.trivon.in`
with your `SEED_DEMO_PASSWORD`. There are no default passwords.

Tests: `cd backend; .venv\Scripts\Activate.ps1; pip install pytest; python -m pytest tests -q`

## Live-ready vs needs keys (honest status)
Working now: auth/roles/isolation, properties/rooms/residents, food tokens,
invoices/charges/deposits/expenses (record payments manually), maintenance,
inventory, security logs, staff, analytics, multi-PG, superadmin.
Structured but NOT live until owner provides accounts/keys (UI says so,
no fake success):
- **Razorpay** (UPI/card/AutoPay + subscription billing): `RAZORPAY_KEY_ID/SECRET/WEBHOOK_SECRET`.
- **WhatsApp notifications**: `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`.
- **Push (FCM/Firebase)**: `NEXT_PUBLIC_FIREBASE_*` frontend env + service account path backend.
- **Smart locks / facial recognition / SOS dispatch**: hardware/vendor integrations, not connected.
- **Forgot-password flow**: needs email/OTP provider + reset endpoint.

## Security actions owner must take before launch
1. **Rotate the Firebase service-account key** in Firebase console — it was
   committed in git history (file removed + gitignored; history still has it).
2. Set strong `SECRET_KEY`/`JWT_SECRET_KEY` in production (boot fails without).
3. Existing DBs: drop legacy `users.plain_password` column (plaintext storage
   removed from code + API) and force password resets if it held real passwords.
4. Never seed demo data in production; use Postgres (`DATABASE_URL`) in prod.

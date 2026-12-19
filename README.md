# 🏢 Trivon — PG & Co-Living Accommodation Management Platform

Welcome to **Trivon** — a state-of-the-art, full-stack Co-living and Paying Guest (PG) management platform tailored specifically for the Indian market. Built using premium design aesthetics, Trivon empowers PG Owners, on-site Staff, and Co-living Residents through a unified, glassmorphic real-time interface.

---

## 🚀 Tech Stack Specifications

### 💻 Frontend (Next.js Client)

- **Framework**: Next.js 14+ (App Router, Server-Side edge validation, strict route guarding).
- **Styling**: Custom Vanilla CSS with custom Tailwind utility tokens (Harmony palettes: Light white theme, Saffron `#FF6B00` primary with teal/violet accents, Outfit & Public Sans fonts).
- **State Management**: Zustand (Contextual multi-property focus & cookie synchronizer for SSR edge checking).
- **Data Fetching**: TanStack React Query + Axios (Automatic JWT silent refresh token interceptors).
- **Data Visualization**: Recharts (Occupancy rates, EBITDA margins, RevPAR overhead charts).

### 📡 Backend (Python Flask Server)

- **Core**: Python 3.13-compatible Flask App Factory Pattern.
- **Database ORM**: SQLAlchemy 2.x + Flask-SQLAlchemy (Soft-deletes, multi-table relation decoupling).
- **Real-time Communication**: Flask-SocketIO (Optimized threading mode for Windows & Python 3.13).
- **Task Queuing**: Celery + Redis (Ready for background invoice dispatches and daily biometric cleanups).
- **Auth**: Flask-JWT-Extended (Role-based access tokens & cookie-bound HTTP-only refreshes).
- **Database Migrations**: Flask-Migrate + Alembic.

---

## 🔐 Demo Login (development only)

There are **no default passwords**. To create clearly-labelled demo data locally:

```powershell
cd backend
$env:FLASK_ENV="development"; $env:SEED_DEMO="true"; $env:SEED_DEMO_PASSWORD="choose-a-password"
python seed_demo.py
```

Demo accounts: `owner@demo.trivon.in`, `staff@demo.trivon.in`, `resident@demo.trivon.in`
(password = your `SEED_DEMO_PASSWORD`). Never seed demo data in production.

## ⚠️ Security actions required before launch

1. **Rotate the Firebase service-account key** in the Firebase console — a key file was committed in git history (`backend/instance/firebase-service-account.json`, now removed + gitignored). Removing the file does not revoke the key.
2. Set strong `SECRET_KEY` / `JWT_SECRET_KEY` env vars in production (backend refuses to boot without them).
3. Existing databases: drop the legacy `users.plain_password` column (plaintext storage removed from code) and force password resets if it ever held real passwords.

---

## ☁️ Deployment

Free deployment (Vercel frontend + Render backend + Supabase Postgres):
see [DEPLOY.md](DEPLOY.md). Configs: `render.yaml`, `frontend/vercel.json`.

## 🛠️ Step-by-Step Launch Instructions (local development)

Follow these instructions to start the development servers on your machine.

### 🐍 Step 1: Run the Flask Backend API Server

The backend is configured to run on **Port 5001** to avoid default Windows Port 5000 conflicts (SSDP/AirPlay Discovery).

1.  Open your terminal / command prompt and navigate to the backend directory:
    ```bash
    cd d:\orynez\backend
    ```
2.  Activate the pre-configured Python virtual environment:
    - **PowerShell**:
      ```powershell
      .venv\Scripts\Activate.ps1
      ```
    - **Windows Command Prompt (CMD)**:
      ```cmd
      .venv\Scripts\activate.bat
      ```
3.  Start the Flask backend server:

    ```bash
    python run.py
    ```

    - _The server is successfully running when you see: `_ Running on http://127.0.0.1:5001`*

---

### ⚛️ Step 2: Run the Next.js Frontend Client

The frontend runs on **Port 3000** and is fully pre-wired to talk to the backend on Port 5001.

1.  Open a **second terminal / command prompt** and navigate to the frontend directory:
    ```bash
    cd d:\orynez\frontend
    ```
2.  Start the Next.js hot-reloading development server:

    ```bash
    npm run dev
    ```

    - _The client is successfully running when you see: `✓ Ready in 3.1s`_

3.  Open your web browser and go to: **`http://localhost:3000`**

---

## 🏗️ 9 Core Feature Modules Included

Once you log in, you will be redirected to the fully functional, unified dashboard navigation, featuring active route pages for all 9 modules:

1.  **Smart Food Management**: Mess weekly RSVPs and real-time menu toggles.
2.  **Financials & Automated Billing**: Multi-room rent ledger grids and mock WhatsApp invoice dispatches.
3.  **Operations & Maintenance**: Ticket logs (Plumbing, Electrical, Wi-Fi) with status tracking.
4.  **Resident Experience & Lounge**: Live community chat panel, group channels, and event bulletins.
5.  **Inventory & Assets**: Low-stock sheets, hardware tracking, and reorder automations.
6.  **Access & Biometric Security**: Gate unlock overrides and smart check-in scan listings.
7.  **Staff & Payroll**: Employee directories, salary tracking, and shifting lists.
8.  **Advanced Analytics**: Dynamic occupancy, EBITDA, and RevPAR growth charts via Recharts.
9.  **Multi-PG Portfolio**: Combined building yield lists and performance comparisons.

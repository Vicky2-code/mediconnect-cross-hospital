# MediConnect

**One record. Every hospital.** MediConnect is a consent-first, cross-hospital patient-record
demo for a Tamil Nadu hospital network. A patient carries one `MC-XXXXXXXX` identity; doctors,
nurses and administrators see the right slice of that record, with every access written to an
audit trail.

This repository is a demo/evaluation build with realistic synthetic data. It is **designed with
privacy-by-design principles**; it is **not** a certified healthcare system. It does **not** claim
HIPAA or ABDM certification, and the seeded clinical content is fictional.

---

## Run everything in 5 commands

Run these from the repository root in five separate terminals. Commands are Windows PowerShell;
POSIX equivalents are in the [Make targets](#make-targets--powershell-scripts) section.

**1. Backend environment, migrate and seed**

```powershell
py -3.12 -m venv backend\.venv; backend\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt; if (-not (Test-Path backend\.env)) { Copy-Item backend\.env.example backend\.env }; backend\.venv\Scripts\python.exe backend\manage.py migrate; backend\.venv\Scripts\python.exe backend\manage.py seed_demo
```

If `py -3.12` is unavailable, use `python -m venv backend\.venv` with Python 3.12.
`seed_demo` is safe to run again: without `--reset` it leaves existing demo data untouched.
`--reset` deliberately deletes demo rows and is never used by the scripts or Make targets.

**2. Backend API** (terminal 2)

```powershell
backend\.venv\Scripts\python.exe backend\manage.py runserver 0.0.0.0:8000
```

**3. Web app** (terminal 3)

```powershell
cd web; npm install; npm run dev
```

**4. Mobile app** (terminal 4)

```powershell
cd mobile; npm install; npm start
```

**5. Tests** (terminal 5)

```powershell
backend\.venv\Scripts\python.exe -m pytest backend\tests; cd web; npm run typecheck; npm run build
```

Open the web app at <http://localhost:5173>, the API docs at <http://localhost:8000/api/docs/>,
and the Django admin at <http://localhost:8000/admin/> (super-admin login below). The Expo CLI
prints a QR code and a `web` option for the mobile client.

---

## Architecture

| Layer | Location | Stack | Notes |
| --- | --- | --- | --- |
| API | `backend/` | Django 5 + DRF, SimpleJWT, django-filter, drf-spectacular, WhiteNoise | Apps: `accounts`, `hospitals`, `patients`, `consents`, `appointments`, `clinical`, `notifications`, `audit`, `contact`, `common`. All business routes are under `/api/v1/`. |
| Web | `web/` | React 18 + TypeScript + Vite + Tailwind + TanStack Query | Vite proxies `/api` and `/media` to `http://localhost:8000` in development. Self-hosted Manrope; institutional navy/blue design system documented in `docs/design-analysis.md`. |
| Mobile | `mobile/` | Expo / React Native | Built separately; same JWT API and role model. Navigation and native configuration live in `mobile/`. |
| Data | SQLite by default; PostgreSQL 16 via `DATABASE_URL` (`dj-database-url`) | `backend/db.sqlite3` for local work; named Docker volume for Compose | Media uploads in `backend/media/`; static files collected into `backend/staticfiles/`. |
| Deployment | `docker-compose.yml`, `backend/Dockerfile`, `web/Dockerfile`, `render.yaml` | Gunicorn + WhiteNoise for the API; static/Vite build for the web client | No secrets are committed; all deploy configuration is environment-driven. |

Request flow: the clients exchange credentials for a JWT access/refresh pair at
`/api/v1/auth/login/`, send `Authorization: Bearer <access>` on subsequent calls, and rotate the
refresh token at `/api/v1/auth/refresh/`. Role checks (`apps/common/permissions.py`) and
object-level consent/care-relationship checks (`apps/common/access.py`) are enforced server-side;
the UI only reflects those decisions. Refer to `docs/API.md` for endpoints and `docs/SECURITY.md`
for the access rules.

---

## Demo logins

The seed command creates three hospitals, five departments each, 12 doctors, six nurses, three
hospital administrators, one super administrator and 40 patients with 6–24 months of history.

| Role | Email | Password | What to look at |
| --- | --- | --- | --- |
| Patient | `ananya.raman@mediconnect.in` | `Patient@12345` | Unified ID, QR card, cross-hospital timeline, consent, access history |
| Doctor | `meera.krishnan@mediconnect.in` | `Demo@12345` | Vaigai queue, cross-hospital record via Ananya's consent, break-glass |
| Nurse | `nurse.kaveri@mediconnect.in` | `Demo@12345` | Kaveri ward, check-in queue, vitals and nursing notes |
| Hospital admin | `admin.chennai@mediconnect.in` | `Admin@12345` | Kaveri overview, staff/departments, guest requests, audit log |
| Super admin | `super@mediconnect.in` | `Super@12345` | Whole-network overview, hospitals, network-wide audit log |

Other seeded staff use `Demo@12345`; other seeded patients use `Demo@12345`. API documentation:
Swagger UI at **`/api/docs/`**, ReDoc at `/api/redoc/`, OpenAPI JSON at `/api/schema/`.
Health check: `/api/v1/health/` (no auth).

---

## Scenario summary (a–h)

These identifiers are used consistently in `docs/DEMO.md` and the verification notes.

| ID | Scenario | Primary login(s) | Proof point |
| --- | --- | --- | --- |
| a | Public network, doctor directory and guest booking | guest → admin | `/`, `/doctors`, `/book`; request appears in `/app/admin/appointments` and notifications |
| b | Unified patient identity and cross-hospital record | patient Ananya | `/app/records`, QR download, timeline spanning Kaveri and Nilgiri |
| c | Consent grant enables cross-hospital access | patient + Dr Meera | `/app/consents` grant → `/app/doctor/patients/:patientId` view; audit `VIEW_RECORD` |
| d | Consent revocation / expiry blocks further views | patient + Dr Meera | `Revoke access` in `/app/consents`; next record view returns 403 and logs `ACCESS_DENIED` |
| e | Emergency break-glass access | doctor without consent | `/app/doctor/patients/:patientId` → `Break-glass`; 12-hour consent, reason required, flagged audit |
| f | Appointments, check-in and token queue | patient + nurse/admin/doctor | `/app/appointments`, `/app/queue`; token number and patient notification |
| g | Clinical workflow with role boundaries | nurse + doctor | vitals/nursing notes allowed; diagnosis restricted to the treating doctor; prescription/lab PDF |
| h | Governance and audit scoping | hospital admin + super admin | `/app/admin` analytics, `/app/admin/audit`, `/app/network`, `/app/network/hospitals` |

---

## Environment setup

Copy `backend\.env.example` to `backend\.env` and `web\.env.example` to `web\.env` before the first
run. Never commit either file. The backend loads `backend/.env` via `python-dotenv`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `SECRET_KEY` | development-only value | JWT signing and Django crypto. Generate a fresh value in production. |
| `DEBUG` | `True` | Production must set `False`; this enables HSTS, secure cookies and SSL redirect. |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1,0.0.0.0,testserver` | Comma-separated Django hosts. |
| `DATABASE_URL` | unset → `backend/db.sqlite3` | Set to `postgres://USER:PASSWORD@HOST:5432/DB` to use PostgreSQL. Compose overrides this with host `db`. |
| `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` | `mediconnect` each (Compose default) | Optional additions to `backend\.env`; read by Compose for the PostgreSQL 16 container and its healthcheck. |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated browser origins allowed to call the API. |
| `CSRF_TRUSTED_ORIGINS` | same as above | Comma-separated origins trusted by Django CSRF middleware. |
| `FRONTEND_URL` | `http://localhost:5173` | Base URL used in password-reset links. |
| `ACCESS_TOKEN_MINUTES` / `REFRESH_TOKEN_DAYS` | `30` / `7` | JWT lifetimes. Refresh rotation and blacklisting are enabled. |
| `AUTH_THROTTLE_RATE` | `10/min` | Scoped rate limit for login, register, refresh, reset and guest/contact requests. |
| `EMAIL_BACKEND` | console backend | Password-reset links print to the backend terminal by default. Configure SMTP in production. |
| `MAX_UPLOAD_MB` | `5` | Lab-report upload ceiling (also enforced by extension, MIME and file signature checks). |
| `SECURE_SSL_REDIRECT` | `False` | Set `True` behind HTTPS in production. |
| `LOG_LEVEL` | `INFO` | Root logging level. |

The web client uses `VITE_API_URL` (see `web/.env.example`); it defaults to
`http://localhost:8000/api/v1`. With Compose or a deployed static site, set it to the public API
base URL. The Expo client has its own API base configuration in `mobile/`.

---

## Make targets / PowerShell scripts

PowerShell scripts live in `scripts/` and assume the repository root as the current directory:

```powershell
.\scripts\setup.ps1                    # venv, pip install, .env copy, migrate, seed
.\scripts\dev.ps1                      # API + web in two windows (-Service backend|web|mobile|all)
.\scripts\seed.ps1                     # seed_demo only, non-destructive
.\scripts\test.ps1                     # pytest + web typecheck + web build
.\scripts\mobile.ps1                   # Expo install/start
```

GNU Make mirrors them and works on Windows (Git Bash / GNU Make) and POSIX:

```bash
make setup        # venv + requirements-dev + .env copy + migrate + seed_demo
make dev          # API and web together (Ctrl+C to stop)
make dev-backend  # API only on :8000
make dev-web      # Vite on :5173
make mobile       # Expo on the LAN dev server
make seed         # non-destructive seed_demo
make test         # pytest, tsc --noEmit, vite build
make up           # docker compose --env-file backend/.env --profile app up --build
make help         # list targets
```

The Makefile selects `backend/.venv/Scripts/python.exe` on Windows and
`backend/.venv/bin/python` elsewhere. No target drops tables or resets the database.

---

## Docker and deployment

```powershell
docker compose --env-file backend\.env up -d                    # PostgreSQL 16 only
docker compose --env-file backend\.env --profile app up --build  # backend (:8000) + web (:5173) too
```

The `--env-file backend\.env` flag makes Compose use the same file for variable interpolation and
container environment injection. Set `POSTGRES_DB`, `POSTGRES_USER` and `POSTGRES_PASSWORD` in
`backend\.env` for anything beyond the local demo defaults (`mediconnect` for all three). The
backend container receives `DATABASE_URL=postgres://...@db:5432/...`, so it does not use the SQLite
fallback.

`render.yaml` defines the API web service and its managed PostgreSQL database. `SECRET_KEY` is
generated by Render; `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` and
`FRONTEND_URL` are preconfigured for the live deployment. The API container runs migrations and
then `seed_demo`; the seed command is idempotent, so every deploy restores the full demo dataset
without duplicating rows. The web client is deployed on Vercel using the SPA rewrite in
`web/vercel.json`. Its production `VITE_API_URL` points at the fixed public tunnel below.
`render.yaml` remains the permanent deployment blueprint for Render.

Current live demo:

- Source: `https://github.com/Vicky2-code/mediconnect-cross-hospital`
- Web: `https://mediconnect-web-chi.vercel.app`
- API: `https://mediconnect-api.loca.lt/api/v1/`
- API docs: `https://mediconnect-api.loca.lt/api/docs/`

The API is served from this machine through a fixed-address LocalTunnel and the seeded SQLite
dataset. The tunnel URL no longer changes on restart. On Windows, run
`powershell -ExecutionPolicy Bypass -File scripts\install-live-api-autostart.ps1` once to install a
per-user Startup shortcut. It starts the API and tunnel at logon; the watcher checks health every 60
seconds, and a `MediConnect Live API Watchdog` scheduled task also checks at logon and every five
minutes, so the demo comes back automatically after a reboot or a failed process. Windows sleep and
hibernate timeouts are set to `0` for both AC and DC power so the demo stays available across
multi-day sessions while this machine remains powered and online. Removing the
`MediConnect Live API.lnk` shortcut from the Startup folder and unregistering the scheduled task
disables this behaviour. `render.yaml` remains the permanent deployment blueprint for managed
PostgreSQL; it runs migrations plus the idempotent `seed_demo` command on every deploy.

---

## Repository map

```
README.md               this file
Makefile                cross-platform task entry point
docker-compose.yml      PostgreSQL 16 (+ optional backend/web profiles)
render.yaml             API + database blueprint
scripts/                PowerShell setup/dev/seed/test/mobile helpers, live API watcher and Startup installer
backend/Dockerfile      Python 3.12 slim + gunicorn
web/Dockerfile          multi-stage Vite build
web/vercel.json         SPA rewrites for Vercel
web/netlify.toml        SPA redirects for Netlify
docs/design-analysis.md visual system and reference analysis
docs/DEMO.md            timed five-minute script for scenarios a–h
docs/API.md             endpoint, auth, error and pagination reference
docs/SECURITY.md        roles, consent, break-glass and privacy notes
```

See `docs/SECURITY.md` for the explicit statement about certification and privacy scope.

# Verification log

Date: 2026-11-26. Environment: Windows workspace, Python 3.12 virtualenv at `backend\.venv`, API on `http://localhost:8000`, web on `http://localhost:5173`. The backend used the SQLite fallback because the Docker daemon was not running. Local validation used real seeded data; no mocks, stubs or skipped checks were used.

Scenario IDs match [`docs/DEMO.md`](DEMO.md). The browser smoke script ran against the live web app and API; the REST script ran against the live API. Both scripts were executed from the temporary tooling workspace `C:\Users\sugav\AppData\Local\Temp\mc-tools`.

## Scenarios a–h

### a — public network + guest request

Command: `node smoke.mjs`

```text
PASS a: doctor directory rendered 12 doctor rows
PASS a: guest request submitted as Smoke Guest 224845
PASS a: hospital admin sees the new request: Smoke Guest 224845
```

### b — unified identity + cross-hospital record

Command: `node verify-rest.mjs`

```text
PASS b: unified ID MC-SHLR2FP9 and PNG QR data URI
PASS b: record has 5 encounters across 2 hospitals
PASS b: timeline returned 23 cross-hospital events
PASS b: prescription PDF d870356d-f40e-493a-99f6-bcd86a41faf6 starts %PDF
PASS b: lab report a3637414-1661-4465-9534-a3f769d5655f downloaded as application/pdf
```

### c — consent grants cross-hospital access

Command: `node smoke.mjs`

```text
PASS c: patient granted full-record consent to Dr Meera in the web UI
PASS c: cross-hospital record access after grant: 200, scope=full_record
```

### d — revocation blocks further views

Command: `node smoke.mjs`

```text
PASS d: patient revoked the grant in the web UI
PASS d: record access after revocation: 403 permission_denied
```

The 403 reason is `no_consent_or_care_relationship`; an appointment alone is a scheduling record and does not grant record access. This rule is documented in [`docs/SECURITY.md`](SECURITY.md).

### e — emergency break-glass

Command: `node verify-rest.mjs`

```text
PASS e: break-glass granted for 12 hours with flagged consent 557acd98-7fc0-4bce-8e3f-937fcc037ae5
PASS e: cross-hospital record opens during break-glass window
PASS e: EMERGENCY_ACCESS visible to patient (6) and network admin (7)
```

### f — booking, check-in and token queue

Command: `node verify-rest.mjs`

```text
PASS f: appointment d297d0df-7c9b-4813-a213-4ce365932b79 booked as confirmed at Kaveri Multispeciality Hospital
PASS f: double-booking rejected: 400 validation_error / fields.scheduled_at
PASS f: rescheduled to 2026-12-06T16:00:00+0530
PASS f: nurse checked in patient with token C-001
PASS f: token C-001 appears in the nurse queue
PASS f: queue lifecycle completed: in_consultation → completed
PASS f: patient notifications endpoint returned 21 rows after check-in
```

### g — clinical role boundary

Command: `node verify-rest.mjs`

```text
PASS g: arjun.patel@mediconnect.in opened encounter c8fcc126-3e48-459c-ba7b-162368dd058e for verification
PASS g: nurse recorded vitals: 37.2 C, pulse 82, SpO2 98
PASS g: nurse diagnosis denied: 403 permission_denied
PASS g: treating doctor arjun.patel@mediconnect.in added diagnosis I49.9
PASS g: new Metoprolol prescription 0bb1a90d-5a08-42fe-8993-a4993ced73c0 generated a %PDF
PASS g: lab .txt rejected: 400 validation_error
PASS g: lab PDF f63dff3c-3695-44bc-a028-6bbe4535ec04 accepted and downloaded as application/pdf
```

### h — governance and audit scope

Command: `node smoke.mjs`

```text
PASS h: super-admin network page: Network overview
PASS h: audit scope: admin sees 1 hospital(s), super admin sees 3
```

Script totals: `9 checks recorded` for the web smoke and `22 checks recorded` for the REST verification. Both exited `0` on the final run.

## Backend checks

| Command | Observed result |
| --- | --- |
| `& .\.venv\Scripts\python.exe -m pytest` (from `backend/`) | `...................... [100%]` — `22 passed, 22 warnings in 6.08s`. The only warning is the WhiteNoise `staticfiles/` directory notice in the test environment. |
| Production-like `& .\.venv\Scripts\python.exe manage.py check --deploy` with `DEBUG=False`, `SECURE_SSL_REDIRECT=True`, a strong `SECRET_KEY` and explicit `ALLOWED_HOSTS` | `System check identified no issues (0 silenced).` |
| `& .\.venv\Scripts\python.exe manage.py spectacular --file ..\docs\mediconnect-schema.yaml` | No warnings. Generated schema has `74 paths`, `97 operations`, title `MediConnect API`. |
| `curl.exe http://localhost:8000/api/v1/health/` | `200` with `{"status":"ok","database":"up","service":"mediconnect-api",...}`. |
| `curl.exe http://localhost:8000/api/docs/`, `/api/redoc/`, `/api/schema/` | `200`, `200`, `200`. |
| Valid login with `--data-binary @login-valid.json` | `200 login: 200 access=True user=ananya.raman@mediconnect.in`. |
| Invalid login with `--data-binary @login-invalid.json` | `401 login: 401 authentication_required`. |

The generated OpenAPI file is [`docs/mediconnect-schema.yaml`](mediconnect-schema.yaml).

## Web checks

| Command | Observed result |
| --- | --- |
| `npm run typecheck` (from `web/`) | No output from `tsc --noEmit`; exit `0`. |
| `npm run build` (from `web/`) | `✓ 2161 modules transformed`, `✓ built in 23.96s`, exit `0`. Only the Vite chunk-size advisory remains. |
| `npx lighthouse http://localhost:5173/ --only-categories=accessibility,best-practices,seo ...` | `accessibility 1`, `best-practices 1`, `seo 1`, `failures []`. |
| `node capture-mediconnect.mjs` | Captured 14 fixed-width screens plus desktop/mobile side-by-side comparisons; `console/page errors: 0`. Viewports logged as `1440x900` and `390x844`. |
| avoid-ai-design scanner over `web/src` | `35 findings P0 0 · P1 28 · P2 7`; no P0. Retained P1/P2 findings are brief-sanctioned: Lucide icons are required, tracked uppercase institutional labels and middle-dot metadata follow the reference template, and mono identifier codes are data values. |

Screenshots and comparisons are in [`docs/screenshots/`](screenshots/), including `side-by-side-desktop.png` and `side-by-side-mobile.png`.

## Mobile checks

| Command | Observed result |
| --- | --- |
| `npm run typecheck` (from `mobile/`) | `> tsc --noEmit`; no errors, exit `0`. |
| `npm run lint` (from `mobile/`) | `> expo lint`; no warnings or errors, exit `0`. |
| `npx expo-doctor` (from `mobile/`) | `20/20 checks passed. No issues detected!` |

## Repository and deployment consistency

| Check | Observed result |
| --- | --- |
| PowerShell scripts | `dev.ps1`, `mobile.ps1`, `seed.ps1`, `setup.ps1`, `test.ps1`: `0 parse error(s)` each; `total parse errors: 0`. |
| `docker compose --env-file backend/.env.example config --quiet` | `0`. |
| `web/vercel.json` | Valid JSON. |
| `render.yaml` / `docker-compose.yml` | Valid YAML; `render.yaml: 1 services, 1 databases`. |
| Source encoding scan across `web/src`, `web/index.html`, `mobile/src`, `backend/apps` and `docs` | `files scanned: 355`; `replacement chars in source: 0`. |
| Certification wording | README states privacy-by-design principles and explicitly does not claim HIPAA or ABDM certification. |

## Live deployment

| Check | Observed result |
| --- | --- |
| GitHub source | Created `Vicky2-code/mediconnect-cross-hospital` and pushed commit `711a9c4` to `main`. No `.env`, SQLite database or build output was committed. |
| Web deployment | `vercel deploy --prod --yes --project mediconnect-web --create-if-missing` returned `readyState: READY`; production URL `https://mediconnect-web-chi.vercel.app`. SSO deployment protection was disabled and a plain `GET /` returned `200`. |
| Public API | Cloudflare quick tunnel at `https://minnesota-control-usage-tricks.trycloudflare.com`; `GET /api/v1/health/` returned `200` with `database: up`. A request with the live Vercel `Origin` returned `Access-Control-Allow-Origin: https://mediconnect-web-chi.vercel.app`. |
| Web → API integration | Browser network log from the live Vercel site shows `200` calls to the tunnel for `/health/`, `/hospitals/`, `/departments/`, `/doctors/`, `/auth/login/`, `/patients/me/record/` and `/patients/me/timeline/`. Browser console errors: `0`. |
| Live data | Public directory returned `count: 12` doctors. Patient login with the demo account succeeded. The Records page showed `Consultations 6`, `Prescriptions 6`, `Lab reports 4` and `Appointments 11`. |
| Auto-seed on deploy | `backend/Dockerfile` now runs `migrate --noinput && seed_demo` before Gunicorn; `seed_demo` returns early when data exists, so deploys do not duplicate rows. |

The quick tunnel is temporary and tied to this session. `render.yaml` is the permanent blueprint for managed PostgreSQL plus the API; the Render deployment itself still requires one account authorization in the browser.

## Known environment limitations

- Docker daemon unavailable locally, so PostgreSQL container startup and image builds were not executed. `docker compose config` validated the compose file; the API was verified against the documented SQLite fallback.
- GNU Make is not installed locally, so `Makefile` targets were inspected rather than executed. The equivalent PowerShell scripts parse cleanly.
- The work is committed and pushed to `https://github.com/Vicky2-code/mediconnect-cross-hospital`; the Render blueprint is ready but not deployed because no Render account authorization was completed.

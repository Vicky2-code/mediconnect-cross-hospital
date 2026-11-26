# MediConnect API reference

All business endpoints live under **`/api/v1/`**. Interactive Swagger UI is at
**`/api/docs/`**, ReDoc at **`/api/redoc/`**, and the OpenAPI JSON at **`/api/schema/`**. The Django
admin is at `/admin/`. The web client uses `VITE_API_URL` (default
`http://localhost:8000/api/v1`).

## Authentication

The API uses SimpleJWT. Send the access token on every protected request:

```http
Authorization: Bearer <access>
```

| Property | Value |
| --- | --- |
| Access lifetime | `ACCESS_TOKEN_MINUTES`, default 30 minutes |
| Refresh lifetime | `REFRESH_TOKEN_DAYS`, default 7 days |
| Rotation | Enabled; each refresh returns a new refresh token |
| Revocation | Old refresh tokens are blacklisted after rotation; `POST /auth/logout/` blacklists the supplied refresh |
| Default permission | `IsAuthenticated`, except explicitly public endpoints below |
| Throttle scopes | `anon` 120/min, `user` 600/min, `auth` from `AUTH_THROTTLE_RATE` (default 10/min), `uploads` 30/hour |

Health and the public directory/booking/contact/auth-entry endpoints do not require a token.
All other endpoints require one; role and object-level rules are described in
[`docs/SECURITY.md`](SECURITY.md).

---

## Error contract

Every non-2xx API response uses the same envelope:

```json
{
  "detail": "Please correct the highlighted fields.",
  "code": "validation_error",
  "fields": { "scheduled_at": "This slot is already booked." }
}
```

| HTTP status | `code` | Meaning |
| --- | --- | --- |
| 400 | `validation_error` | Serializer/field validation, booking conflict, invalid department |
| 400 | `invalid_token` | Invalid, expired or already-used refresh/reset token |
| 401 | `authentication_required` | Missing/invalid access token or bad credentials |
| 403 | `permission_denied` | Role or consent/care-relationship check failed |
| 404 | `not_found` | Resource missing or outside the caller's scope |
| 405 | `method_not_allowed` | Method not supported by the route |
| 409 | `conflict` | State conflict (mapped from HTTP 409) |
| 413 | `file_too_large` | Upload exceeds `MAX_UPLOAD_MB` |
| 415 | `unsupported_media_type` | Upload MIME/extension mismatch |
| 429 | `rate_limited` | Throttle exceeded |
| 500 | `server_error` | Unhandled exception; details are logged, not returned |

`fields` is an object of field → first error message; it is `{}` when no field applies.

## Pagination and filtering

List endpoints return:

```json
{
  "count": 42,
  "page": 1,
  "page_size": 20,
  "total_pages": 3,
  "next": "http://localhost:8000/api/v1/patients/?page=2",
  "previous": null,
  "results": []
}
```

- `page_size` query parameter, default **20**, maximum **100**.
- `page` selects the page; `next`/`previous` are absolute URLs or `null`.
- Most list views also support `search`, `ordering` and view-specific `filterset_fields`.
- A few admin/utility endpoints return unpaginated `{ "count": n, "results": [...] }` or a plain
  object; Swagger documents each case.

---

## Endpoint inventory

### Authentication and health (public unless marked)

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/health/` | No auth, no DB token. Returns `status`, `database`, `service`, `time`; 503 if DB check fails. |
| `POST` | `/auth/register/` | Creates a patient + `MC-…` unified ID. Body: `email`, `password`, `confirm_password`, `first_name`, `last_name?`, `phone`, `date_of_birth?`, `gender?`. Returns `user`, `patient_id`, `access`, `refresh`. |
| `POST` | `/auth/login/` | Body `{email, password}` → `{user, access, refresh}`. |
| `POST` | `/auth/refresh/` | Body `{refresh}` → rotated `{access, refresh}`. |
| `POST` | `/auth/logout/` | **Auth.** Body `{refresh}` → `204`; blacklists that refresh token. |
| `GET` / `PATCH` | `/auth/me/` | **Auth.** Read/update own user fields (not role/email). |
| `POST` | `/auth/password/change/` | **Auth.** `{current_password, new_password}`. |
| `POST` | `/auth/password/reset/` | Public. `{email}` → generic 200. See reset contract below. |
| `POST` | `/auth/password/reset/confirm/` | Public. `{uid, token, new_password}`. |

### Password reset contract

1. `POST /auth/password/reset/` with `{ "email": "user@example.com" }`. The response is always
   `{"detail": "If that email is registered, a reset link has been sent."}` so accounts cannot be
   enumerated. With the console email backend the message prints in the API terminal.
2. The email link is `FRONTEND_URL/reset-password?uid=<base64-user-id>&token=<token>`. The message
   describes a 60-minute validity window; the token is also invalidated once the password changes.
3. The web route `/reset-password` reads `uid` and `token` from the query string and submits:

```http
POST /api/v1/auth/password/reset/confirm/
Content-Type: application/json

{ "uid": "...", "token": "...", "new_password": "A-new-strong-pass-2026" }
```

`new_password` must be at least 10 characters and pass Django's password validators. Success:
`{"detail": "Password updated. You can now sign in."}`. Bad/expired token: `400 invalid_token`.

### Public network directory

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/hospitals/` | Active hospitals. Filters: `city`, `is_active`, `search`, `ordering`. |
| `GET` | `/hospitals/{slug}/` | Detail by slug, e.g. `kaveri-multispeciality-chennai`. |
| `GET` | `/departments/` | Filters: `hospital`, `is_active`, `search`. |
| `GET` | `/doctors/` | Filters: `city`, `hospital`, `hospital_slug`, `department`, `is_available`, `search`, `ordering`. |
| `POST` | `/appointments/guest/` | Public request. Body: `hospital`, `department?`, `doctor?`, `scheduled_at`, `name`, `phone`, `email?`, `reason?`. Returns `detail`, `request_id`, `scheduled_at`. Throttled by `auth` scope. |
| `POST` | `/contact/` | Public enquiry. Notifies admins for the chosen hospital. `auth` throttle scope. |

### Patients and records

| Method | Path | Access |
| --- | --- | --- |
| `GET` | `/patients/` | Staff only; `search` is scoped by care relationship. Filters `city`, `blood_group`. |
| `GET` / `PATCH` | `/patients/me/` | Patient's own profile; includes `qr_code` as a base64 PNG data URI. |
| `GET` | `/patients/{id}/` | Patient summary; object-level access check applies. |
| `GET` | `/patients/{id}/record/` | Full/limited unified record; `scope` in the response reflects the active consent. |
| `GET` | `/patients/{id}/timeline/` | Chronological cross-hospital event list. |
| `GET` | `/patients/{id}/qr/` | PNG image with `Content-Disposition: inline`. |
| `GET` / `POST` | `/patients/{id}/vaccinations/` | GET follows record access; POST is clinical staff only. |

### Consent and emergency access

| Method | Path | Access / body |
| --- | --- | --- |
| `GET` | `/consents/` | Role-scoped list. Filters `status`, `scope`, `is_emergency`, `patient`. |
| `POST` | `/consents/` | Patient only. `{target_type: "doctor"\|"hospital", doctor?/hospital?, scope, expires_at, reason?}`. `expires_at` must be future and ≤ 12 months. |
| `GET` | `/consents/{id}/` | Role-scoped detail. |
| `POST` | `/consents/{id}/revoke/` | Patient owner only; immediate effect. |
| `GET` | `/consents/active/?patient=<uuid>` | Returns `{has_consent, consent}` for an active, unexpired grant. |
| `POST` | `/emergency-access/` | Doctor only. `{patient, reason, hospital?}`; `reason` ≥ 15 characters. Returns `{consent, expires_in_hours: 12}`. |

### Appointments and queue

| Method | Path | Access / notes |
| --- | --- | --- |
| `GET` / `POST` | `/appointments/` | Auth. Patients book only themselves; staff need care relationship or consent. `POST` detects double booking via `fields.scheduled_at` (400). |
| `GET` / `PATCH` | `/appointments/{id}/` | Auth; patients use reschedule/cancel actions instead of PATCH. |
| `POST` | `/appointments/{id}/cancel/` | Patient owner or staff; `{reason}`. |
| `POST` | `/appointments/{id}/reschedule/` | Patient owner or staff; `{scheduled_at}`. |
| `POST` | `/appointments/{id}/check-in/` | Staff; assigns token `C-…`, notifies patient. |
| `POST` | `/appointments/{id}/start/` | Doctor, nurse or hospital/network admin; scoped to the caller's appointments when the caller is a doctor; moves to `in_consultation`. |
| `POST` | `/appointments/{id}/complete/` | Doctor, nurse or hospital/network admin; closes the visit. |
| `POST` | `/appointments/{id}/no-show/` | Staff; releases the slot. |
| `POST` | `/appointments/{id}/confirm/` | Staff; confirms a `requested` guest request. |
| `GET` | `/appointments/queue/?date=YYYY-MM-DD&department=<uuid>` | Staff; includes `token_number`, `wait_minutes`, status counts. |
| `GET` | `/appointments/guest-requests/` | Staff; `status` filter. |
| `GET` | `/appointments/summary/` | Staff; today's counts. |

List filters: `status`, `hospital`, `department`, `doctor`, `date`, `upcoming=true`, `is_guest=true|false`, `ordering`, plus pagination.

### Clinical records

| Method | Path | Access / notes |
| --- | --- | --- |
| `GET` / `POST` | `/encounters/` | POST is doctor only; object-level record access also required. |
| `GET` / `PATCH` | `/encounters/{id}/` | PATCH: nurse may edit `nurse_notes`; doctor/super admin may edit open encounters. |
| `POST` | `/encounters/{id}/diagnoses/` | Doctor only, and only for the treating doctor. |
| `POST` | `/encounters/{id}/vitals/` | Clinical staff; `{patient, temperature_c?, pulse_bpm?, systolic?, diastolic?, spo2?, …}`. |
| `POST` | `/encounters/{id}/close/` | Doctor only. |
| `GET` / `POST` | `/prescriptions/` | POST is doctor only; body includes `patient`, `encounter?`, `items[]`. |
| `GET` | `/prescriptions/{id}/pdf/` | Generates a PDF (`application/pdf`) and audits the download. |
| `GET` / `POST` | `/lab-reports/` | POST is clinical staff; multipart with `file`. PDF/JPG/PNG only, ≤ `MAX_UPLOAD_MB` (default 5 MB). |
| `GET` | `/lab-reports/{id}/download/` | Streams the stored file with its recorded MIME type; audits the download. |
| `GET` / `POST` | `/vitals/` | POST is clinical staff; GET is record-scoped. |

### Notifications, audit and administration

| Method | Path | Access / notes |
| --- | --- | --- |
| `GET` | `/notifications/` | Own notifications. Filters `is_read`, `type`. |
| `GET` | `/notifications/{id}/` | Own notification. |
| `POST` | `/notifications/{id}/read/` | Marks read. |
| `POST` | `/notifications/read-all/` | Returns `{detail: "N notifications marked as read."}`. |
| `GET` | `/notifications/unread-count/` | Returns `{unread: n}`. |
| `GET` | `/audit-logs/` | Role-scoped: patients see their record/own actions, hospital admins their hospital, super admins all, others their own actions. Filters `action`, `hospital`, `is_emergency`, `patient`. |
| `GET` | `/audit-logs/summary/` | `{total, last_30_days, emergency_accesses, denied_attempts, by_action}`. |
| `GET` / `POST` | `/admin/staff/` | Hospital admin (own hospital) or super admin. |
| `PATCH` | `/admin/staff/{id}/` | Admin staff; updates the scoped staff profile. |
| `POST` | `/admin/staff/{id}/deactivate/` | Admin staff; deactivates the user account. |
| `GET` / `POST` | `/admin/departments/` | Admin staff; hospital admins are scoped to their hospital. |
| `GET` / `PATCH` / `DELETE` | `/admin/departments/{id}/` | Admin staff; scoped as above. |
| `GET` / `POST` | `/admin/hospitals/` | Super admin only. |
| `GET` / `PATCH` / `DELETE` | `/admin/hospitals/{id}/` | Super admin only. |
| `GET` | `/admin/analytics/` | Admin staff; scoped counts such as `appointments_today`, `total_patients`, `doctors`. |
| `GET` | `/admin/messages/` | Admin staff; hospital admins see their hospital's enquiries. |
| `GET` | `/admin/messages/{id}/` | Admin staff; scoped enquiry detail. |
| `POST` | `/admin/messages/{id}/resolve/` | Admin staff; marks resolved and records the handler. |

---

## Scope and audit behaviour

All patient-object access goes through `apps.common.access.can_access_patient(user, patient, scope)`.
Allowed scopes are `full_record`, `encounters`, `prescriptions`, `lab_reports` and `appointments`.
Denials are written to the audit log with a safe reason such as
`no_consent_or_care_relationship`. Successful record, timeline, PDF and download reads also create
audit rows. See [`docs/SECURITY.md`](SECURITY.md) for the complete role matrix and break-glass rules.

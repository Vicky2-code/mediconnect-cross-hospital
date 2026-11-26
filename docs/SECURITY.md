# MediConnect — security and privacy notes

MediConnect is a demo/evaluation build **designed with privacy-by-design principles**: patient
consent is the default gate, access is role- and object-scoped on the server, and every sensitive
read or change is audited. It contains fictional data only.

> **Certification statement:** MediConnect is **not** a certified healthcare system. It makes **no
> HIPAA or ABDM certification claim**, and it has not been assessed for production clinical use.
> Do not enter real patient data into this build.

---

## Role matrix

Permissions are enforced in `apps/common/permissions.py` (role gates) and
`apps/common/access.py` (object-level patient access). The UI hides actions, but the API is the
authority.

| Capability | Guest | Patient | Nurse | Doctor | Hospital admin | Super admin |
| --- | --- | --- | --- | --- | --- | --- |
| Public hospital/doctor directory | Yes | Yes | Yes | Yes | Yes | Yes |
| Guest booking / contact submission | Yes (throttled) | Yes | Yes | Yes | Yes | Yes |
| Own profile and `MC-…` QR card | — | Yes | — | — | — | — |
| Own unified record / timeline | — | Yes | — | — | — | — |
| Search other patients | — | No | Care-relationship scope | Care-relationship scope | Hospital scope | All |
| View another patient's record | — | No (only self) | Consent or care relationship at own hospital | Consent or care relationship at own hospital | Hospital scope via audit/admin views | Yes |
| Grant / revoke consent | — | Own consents only | No | No | No | No |
| Emergency break-glass | — | No | No | Yes, reason required | No | No |
| Record vitals / nursing notes | — | No | Yes | Yes | No | No |
| Diagnoses / prescriptions / encounter close | — | No | **No** | Yes | No | No |
| Book appointments | Guest request only | Self only | Needs care relationship/consent | Needs care relationship/consent | Own hospital | Any patient |
| Check in / queue actions | — | No | Yes | Yes | Yes | Yes |
| Staff / department admin | — | No | No | No | Own hospital | All |
| Hospital admin | — | No | No | No | Own hospital | All hospitals |
| Audit log | — | Own record's events | Own actions | Own actions | Own hospital | All |

Role gates are separate from object-level access: a super admin can read any patient record, but
clinical write actions such as diagnoses and prescriptions are deliberately restricted to the
`doctor` role. The UI hides those actions from everyone else and the API enforces the role gate.

**Object-level decision order** in `can_access_patient(user, patient, scope)`:

1. `patient` role → allowed only when `patient.user_id == user.id` (`self`, else `not_your_record`).
2. `super_admin` → allowed (`super_admin`).
3. `doctor`, `nurse`, `hospital_admin` → allowed when an active consent grants the scope
   (`consent`) to the user or their hospital, otherwise when the patient has a clinical
   encounter at the staff member's hospital (`hospital_care_team`). A scheduled appointment
   alone is a scheduling record and does not grant record access.
4. Everyone else / no relationship → denied (`role_not_permitted` or
   `no_consent_or_care_relationship`). Denials are written to `AuditLog` with `ACCESS_DENIED`.

Scopes are hierarchical: `full_record` satisfies every scope; `encounters`,
`prescriptions`, `lab_reports` and `appointments` satisfy only themselves plus `full_record`.
An expired or revoked consent stops working immediately because `active_consent()` checks
`valid_from`, `expires_at` and `status=ACTIVE` on every request.

---

## Consent and emergency break-glass

- A patient grants consent to an **active doctor** or **active hospital**, with a scope and an
  expiry up to **12 months** in the future. `expires_at` must be in the future.
- Grant, revoke and emergency access all create audit rows; grants and revocations also notify the
  affected doctor when the target is a person.
- Emergency break-glass is **doctor-only**. The doctor must supply a reason of at least **15
  characters**; the API creates a `FULL_RECORD` consent valid for **12 hours**, marks it
  `is_emergency=True`, writes an `EMERGENCY_ACCESS` audit row with `is_emergency=True`, and
  notifies both the doctor and the patient. The patient sees it flagged in `/app/access-log`;
  admins can filter `/app/admin/audit` with **Emergency only**.
- Break-glass is not an exemption from auditing: the reason and timestamp are part of the audit
  metadata, and the record view itself is also logged.

---

## Input, file and transport validation

| Area | Control |
| --- | --- |
| Passwords | Minimum 10 characters plus Django's `UserAttributeSimilarityValidator`, `CommonPasswordValidator` and `NumericPasswordValidator`. Change requires the current password; reset tokens are single-use. |
| Registration / profile | Email uniqueness (case-insensitive), phone must contain at least 10 digits, gender from a defined choice list. |
| Consent | Target must be an active doctor or active hospital; expiry must be future and ≤ 365 days. |
| Appointments | Doctor must be active and at the appointment's hospital; overlapping active slots are rejected with `400 validation_error` and `fields.scheduled_at`. Patients cannot book for another patient. |
| Lab uploads | Extension in PDF/JPG/JPEG/PNG, declared MIME must match, PDF must start with `%PDF-`, images verified with Pillow, size ≤ `MAX_UPLOAD_MB` (default 5 MB). Uploads are throttled at 30/hour. |
| Error handling | A custom exception handler returns `{"detail", "code", "fields"}` and logs unhandled errors without leaking stack traces to clients. |
| Sessions | JWT signing key from `SECRET_KEY`; access 30 min, refresh 7 days by default; refresh rotation and blacklisting enabled. |
| CORS / CSRF | Allowed origins come from `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS`; `CORS_ALLOW_CREDENTIALS = False`. Do not add wildcard origins in production. |
| Production headers | With `DEBUG=False`: HSTS (1 year, subdomains, preload), secure session/CSRF cookies, `SECURE_SSL_REDIRECT` from env, `X-Content-Type-Options: nosniff`, `SECURE_REFERRER_POLICY=same-origin`, `X_FRAME_OPTIONS=DENY`. Set `SECURE_SSL_REDIRECT=True` behind HTTPS. |
| Throttling | `anon` 120/min, `user` 600/min, `auth` 10/min by default (`AUTH_THROTTLE_RATE`) for login/register/refresh/reset/guest/contact, `uploads` 30/hour. |

### Environment hygiene

- Copy `backend/.env.example` to `backend/.env` and keep both `.env` files out of version control.
- Generate a fresh `SECRET_KEY` for every deployed environment; the example value is development-only.
- Set `DEBUG=False`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` and
  `FRONTEND_URL` to the deployed hostnames.
- Configure real SMTP credentials for password-reset delivery; the default console backend prints
  reset links to the API terminal and is suitable only for local demos.
- Uploaded media lives under `backend/media/` locally and is not served by WhiteNoise in
  production. Use object storage or a mounted persistent volume before handling real files.
- The seed command is idempotent without flags. `--reset` deletes demo rows and should only be
  used when intentionally rebuilding a demo dataset.

---

## Audit coverage

`AuditLog` records registration, login/logout, password changes and resets, patient search,
patient/record/timeline views, denied access, consent grant/revoke, emergency access, encounter
creation/update, vitals, prescriptions, lab uploads and downloads, appointment create/update/
cancel, audit views, guest requests and contact messages. Rows carry actor, patient, hospital,
description, request metadata, action code and an `is_emergency` flag. Visibility is scoped by
role: patients see events for their own record or by themselves, hospital admins see their
hospital, super admins see everything, and other staff see only actions they performed.

---

## Scope limits

This build demonstrates access control and audit patterns; it is not a complete clinical safety
system. It does not implement, and does not claim, HIPAA or ABDM certification. For production use
a certified implementation would additionally require formal risk assessment, encryption and key
management review, retention/deletion policy, incident response, penetration testing, and
jurisdiction-specific consent workflow validation.

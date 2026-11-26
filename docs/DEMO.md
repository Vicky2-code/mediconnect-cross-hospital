# MediConnect — five-minute demo script

This is the run sheet for scenarios **a–h**. It assumes the API is on
<http://localhost:8000>, the web app on <http://localhost:5173>, and `seed_demo` has run once.
All clinical content is synthetic. Keep one guest/incognito browser window plus separate signed-in
windows for the patient, doctor, nurse, hospital admin and super admin so you never lose state
while switching roles.

> **State note:** scenarios c → d → e are deliberately sequential. If you have already revoked
> Ananya's consent to Dr Meera, re-grant it in step c before continuing. Do not run
> `seed_demo --reset` during a demo; that flag deletes data.

## Logins

| Role | Email | Password |
| --- | --- | --- |
| Patient | `ananya.raman@mediconnect.in` | `Patient@12345` |
| Doctor | `meera.krishnan@mediconnect.in` | `Demo@12345` |
| Nurse (Kaveri) | `nurse.kaveri@mediconnect.in` | `Demo@12345` |
| Hospital admin (Chennai) | `admin.chennai@mediconnect.in` | `Admin@12345` |
| Super admin | `super@mediconnect.in` | `Super@12345` |

Other seeded staff and patients use `Demo@12345`. Ananya's unified ID is printed at the top of
`/app/records`; copy it as `MC-…` when a step asks for the ID.

---

## Run sheet (5:00)

| Time | ID | Scene | Actor / route | Exact clicks and data | What to say / proof |
| --- | --- | --- | --- | --- | --- |
| 0:00–0:30 | a | Public network + guest request | Guest → `/`, `/doctors`, `/book`, then admin `/app/admin/appointments` | On `/`, click **Find a doctor** → `/doctors`; filter city **Madurai** to show Dr Meera Krishnan. Return to `/` and click **Book a visit** → `/book`. In **Request an appointment**, choose **Kaveri Multispeciality Hospital — Chennai**, department **Orthopaedics**, preferred time two days ahead at 10:15, name `S. Muthukumar`, phone `+91 98400 11223`, email `guest.demo@example.com`, reason `Knee pain after a fall`, **Send request**. Sign in as the hospital admin, open `/app/admin/appointments`, click the **Guest requests** tab, then **Details** on the new row. | “A non-patient can start a request; the desk confirms it by phone.” The request shows status **Requested**, hospital Kaveri, and a short reference. Optionally click **Confirm**. |
| 0:30–1:10 | b | Unified identity + cross-hospital record | Patient Ananya → `/app/records`, `/app/profile` | Sign in as Ananya. On `/app/records`, read the `MC-…` ID strip and the **Timeline** tab. Open **Consultations** and point to visits at **Kaveri Multispeciality Hospital (Chennai)** and **Nilgiri Care Hospital (Coimbatore)** — none at Vaigai. Open **Prescriptions** and click **Prescription PDF**; open **Lab reports** and click **PDF/Download**. Go to `/app/profile` and click **Download QR card**. | “One ID, every hospital, with the source attached.” Profile shows allergy **Penicillin** and conditions **Type 2 diabetes (2017), hypertension (2020)**. |
| 1:10–1:50 | c | Consent grants cross-hospital access | Patient → `/app/consents`; Dr Meera → `/app/doctor/patients/:patientId` | On `/app/consents`, **Active** tab shows **Dr Meera Krishnan — Full record**, expiry ~30 days, reason `Cardiology follow-up across Chennai and Madurai.` To re-grant instead, click **Grant access**, choose target type **Doctor**, doctor **Dr Meera Krishnan**, scope **Full record — consultations, prescriptions, labs**, expiry 30 days ahead, reason `Cardiology follow-up`, then **Grant access**. Now sign in as Dr Meera, open `/app/doctor/patients`, search `Ananya`, click **Record** to open `/app/doctor/patients/:patientId`. | “The doctor is at Vaigai; the record appears because the patient granted consent, not because the API trusts the role alone.” The record header shows the same `MC-…` ID and cross-hospital entries. A `VIEW_RECORD` audit row is written. |
| 1:50–2:30 | d | Revocation blocks further views | Patient → `/app/consents`, `/app/access-log`; Dr Meera → record URL | As Ananya, `/app/consents` → **Active** → **Revoke access** on the Meera grant → confirm **Revoke now**. Refresh Dr Meera's `/app/doctor/patients/:patientId` tab: the page shows **Record not available** / 403. As Ananya, open `/app/access-log` and tick **Emergency access only** off to see the denial entry. | “Revocation is immediate and auditable.” The API returns `permission_denied` with reason `no_consent_or_care_relationship`; the patient's access history shows the denied attempt. |
| 2:30–3:10 | e | Emergency break-glass | Dr Meera → `/app/doctor/patients/:patientId` | On the blocked record page click **Emergency break-glass** (or **Break-glass**). Reason: `Acute chest pain, need immediate cross-hospital history.` Click **Request access**. The record loads; the banner says access is granted for **12 hours**. As Ananya open `/app/access-log` and tick **Emergency access only**; as the hospital admin open `/app/admin/audit` and tick **Emergency only**. | “Emergency access is allowed, never silent.” Audit shows action `EMERGENCY_ACCESS`, `is_emergency = true`, reason, hospital Vaigai, and notifications were sent to doctor and patient. |
| 3:10–3:50 | f | Booking, check-in and token queue | Patient → `/app/appointments`; nurse → `/app/nurse`, `/app/queue` | As Ananya, `/app/appointments` → **Book an appointment**, doctor **Dr Arjun Patel**, tomorrow 09:30, reason `Diabetes and BP review`, **Confirm booking**. Sign in as the Kaveri nurse, `/app/nurse`, set date to tomorrow, click **Check in** on Ananya's row, then open `/app/queue`, set the same date and department **Cardiology**, click **Start** then **Complete** on the token row. | “The queue is a live workflow, not a static list.” Token `C-…` appears in `/app/queue` and in Ananya's appointment card; the patient receives a **Checked in** notification. |
| 3:50–4:30 | g | Clinical role boundary | Nurse and doctor → `/app/doctor/patients/:patientId` | As the nurse, open Ananya's record → **Record vitals**: temperature `37.2`, pulse `82`, systolic `128`, diastolic `84`, SpO₂ `98`, notes `Triage, stable`, **Save vitals**. In a terminal, POST a diagnosis with the nurse token to `/api/v1/encounters/{encounterId}/diagnoses/` and show **403 permission_denied**. As Dr Meera (break-glass still active), click **Start a consultation** → type `Consultation`, complaint `Palpitations`, assessment `Sinus rhythm, needs Holter`, plan `Holter monitoring`, **Create encounter**; open the encounter and add diagnosis `I49.9`; issue a prescription with `Metoprolol 25 mg` and click its **PDF** link. | “Nurses own vitals and notes; doctors own diagnoses and prescriptions.” The nurse POST is forbidden by the server even though the UI hides the action. The generated PDF starts with `%PDF`. |
| 4:30–5:00 | h | Governance and audit scope | Hospital admin → `/app/admin`, `/app/admin/staff`, `/app/admin/audit`; super admin → `/app/network`, `/app/network/hospitals` | As `admin.chennai@mediconnect.in`, open `/app/admin` and read analytics scoped to Kaveri; `/app/admin/staff` shows only Kaveri staff; `/app/admin/audit` shows only Kaveri rows. Sign in as `super@mediconnect.in`, open `/app/network` and `/app/network/hospitals` — three hospitals: Kaveri (Chennai), Vaigai (Madurai), Nilgiri (Coimbatore) — then `/app/admin/audit` for the network-wide trail. | “Scope is enforced server-side.” The hospital admin cannot see the other hospital's audit rows; the super admin can see all three hospitals and the flagged break-glass entry. |

---

## Recovery notes between runs

- If a consent was revoked and you need the original state, sign in as Ananya and re-grant full
  record access to Dr Meera from `/app/consents`; the grant is idempotent from a demo perspective
  (a new row is created with a new expiry).
- If a queue row was completed and you need a fresh row, book another appointment in step f. The
  seeded Vaigai queue for Dr Meera also contains two checked-in patients for cardiology review.
- To rebuild the whole dataset outside the demo window, run
  `backend\.venv\Scripts\python.exe backend\manage.py seed_demo --reset`. It deletes seeded rows
  first; the normal `seed_demo` command never does.

See `docs/API.md` for the exact endpoint contracts used by these screens and `docs/SECURITY.md`
for the access rules being demonstrated.

from datetime import timedelta

import pytest
from django.core import mail
from django.utils import timezone

from apps.audit.models import AuditLog

pytestmark = pytest.mark.django_db


def test_health(api):
    response = api.get("/api/v1/health/")
    assert response.status_code == 200
    assert response.data["status"] == "ok"
    assert response.data["database"] == "up"


def test_register_creates_unified_patient(api):
    response = api.post(
        "/api/v1/auth/register/",
        {
            "email": "new.patient@test.in",
            "password": "A-strong-pass-2026",
            "confirm_password": "A-strong-pass-2026",
            "first_name": "Nithya",
            "last_name": "Sree",
            "phone": "+91 98400 12345",
            "gender": "female",
        },
        format="json",
    )
    assert response.status_code == 201, response.data
    assert response.data["patient_id"].startswith("MC-")
    assert len(response.data["patient_id"]) == 11
    assert response.data["user"]["role"] == "patient"
    assert response.data["access"] and response.data["refresh"]


def test_login_me_and_invalid_login(api, network):
    response = api.post(
        "/api/v1/auth/login/",
        {"email": network["patient_user"].email, "password": "Test@12345!"},
        format="json",
    )
    assert response.status_code == 200
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
    me = api.get("/api/v1/auth/me/")
    assert me.status_code == 200
    assert me.data["email"] == network["patient_user"].email
    assert me.data["patient_id"] == "MC-TEST1234"

    bad = api.post(
        "/api/v1/auth/login/",
        {"email": network["patient_user"].email, "password": "wrong-password"},
        format="json",
    )
    assert bad.status_code == 401
    assert bad.data["code"] == "authentication_required"
    assert set(bad.data) == {"detail", "code", "fields"}


def test_refresh_rotation_and_logout_blacklist(api, network):
    login = api.post(
        "/api/v1/auth/login/",
        {"email": network["patient_user"].email, "password": "Test@12345!"},
        format="json",
    )
    refresh = login.data["refresh"]
    rotated = api.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json")
    assert rotated.status_code == 200
    assert rotated.data["access"]
    assert rotated.data["refresh"] != refresh

    api.credentials(HTTP_AUTHORIZATION=f"Bearer {rotated.data['access']}")
    logout = api.post("/api/v1/auth/logout/", {"refresh": rotated.data["refresh"]}, format="json")
    assert logout.status_code == 204
    again = api.post("/api/v1/auth/refresh/", {"refresh": rotated.data["refresh"]}, format="json")
    assert again.status_code == 401


def test_patient_can_only_read_own_profile(as_patient, network):
    mine = as_patient.get("/api/v1/patients/me/")
    assert mine.status_code == 200
    assert mine.data["unified_id"] == "MC-TEST1234"
    assert mine.data["qr_code"].startswith("data:image/png;base64,")

    other = as_patient.get(f"/api/v1/patients/{network['other'].id}/record/")
    assert other.status_code == 403
    assert other.data["code"] == "permission_denied"


def test_doctor_without_consent_gets_403_and_is_audited(as_doctor2, network):
    response = as_doctor2.get(f"/api/v1/patients/{network['patient'].id}/record/")
    assert response.status_code == 403
    assert "consent" in response.data["detail"].lower()
    denied = AuditLog.objects.filter(
        action=AuditLog.Action.ACCESS_DENIED, actor=network["doctor2"], patient=network["patient"]
    )
    assert denied.exists()


def test_consent_grant_allows_cross_hospital_access_and_audits(as_patient, as_doctor2, network):
    grant = as_patient.post(
        "/api/v1/consents/",
        {
            "target_type": "doctor",
            "doctor": str(network["doctor2"].id),
            "scope": "full_record",
            "expires_at": (timezone.now() + timedelta(days=20)).isoformat(),
            "reason": "Second opinion",
        },
        format="json",
    )
    assert grant.status_code == 201, grant.data
    assert grant.data["target_name"] == "Meera Krishnan"

    record = as_doctor2.get(f"/api/v1/patients/{network['patient'].id}/record/")
    assert record.status_code == 200
    assert record.data["profile"]["unified_id"] == "MC-TEST1234"
    assert record.data["scope"] == "full_record"
    assert AuditLog.objects.filter(
        action=AuditLog.Action.VIEW_RECORD, actor=network["doctor2"], patient=network["patient"]
    ).exists()

    revoke = as_patient.post(f"/api/v1/consents/{grant.data['id']}/revoke/", {}, format="json")
    assert revoke.status_code == 200
    assert revoke.data["status"] == "revoked"
    again = as_doctor2.get(f"/api/v1/patients/{network['patient'].id}/record/")
    assert again.status_code == 403


def test_expired_consent_is_denied(as_doctor2, network):
    from apps.consents.models import Consent

    Consent.objects.create(
        patient=network["patient"],
        granted_to_user=network["doctor2"],
        granted_by=network["patient_user"],
        scope="full_record",
        expires_at=timezone.now() - timedelta(hours=1),
    )
    response = as_doctor2.get(f"/api/v1/patients/{network['patient'].id}/record/")
    assert response.status_code == 403


def test_emergency_access_creates_flagged_audit(as_doctor2, network):
    response = as_doctor2.post(
        "/api/v1/emergency-access/",
        {
            "patient": str(network["patient"].id),
            "reason": "Suspected acute coronary syndrome in the emergency department",
        },
        format="json",
    )
    assert response.status_code == 201, response.data
    assert response.data["consent"]["is_emergency"] is True
    assert AuditLog.objects.filter(
        actor=network["doctor2"], action=AuditLog.Action.EMERGENCY_ACCESS, is_emergency=True
    ).exists()
    record = as_doctor2.get(f"/api/v1/patients/{network['patient'].id}/record/")
    assert record.status_code == 200


def test_nurse_cannot_edit_diagnosis(as_nurse, encounter):
    response = as_nurse.post(
        f"/api/v1/encounters/{encounter.id}/diagnoses/",
        {"code": "I10", "description": "Essential hypertension"},
        format="json",
    )
    assert response.status_code == 403
    assert response.data["code"] == "permission_denied"


def test_nurse_can_record_vitals(as_nurse, encounter):
    response = as_nurse.post(
        f"/api/v1/encounters/{encounter.id}/vitals/",
        {"temperature_c": "37.2", "pulse_bpm": 82, "systolic": 128, "diastolic": 84, "spo2": 98},
        format="json",
    )
    assert response.status_code == 201, response.data
    assert response.data["bmi"] is None
    assert AuditLog.objects.filter(action=AuditLog.Action.RECORD_VITALS).exists()


def test_doctor_creates_encounter_prescription_and_pdf(as_doctor1, network):
    encounter = as_doctor1.post(
        "/api/v1/encounters/",
        {
            "patient": str(network["patient"].id),
            "chief_complaint": "Palpitations",
            "assessment": "Sinus rhythm, needs Holter",
            "plan": "Holter monitoring",
        },
        format="json",
    )
    assert encounter.status_code == 201, encounter.data
    encounter_id = encounter.data["id"]

    diagnosis = as_doctor1.post(
        f"/api/v1/encounters/{encounter_id}/diagnoses/",
        {"code": "I49.9", "description": "Cardiac arrhythmia, unspecified"},
        format="json",
    )
    assert diagnosis.status_code == 201

    prescription = as_doctor1.post(
        "/api/v1/prescriptions/",
        {
            "patient": str(network["patient"].id),
            "encounter": encounter_id,
            "items": [
                {
                    "medicine_name": "Metoprolol 25 mg",
                    "dosage": "1 tablet",
                    "frequency": "Twice daily",
                    "duration_days": 30,
                }
            ],
        },
        format="json",
    )
    assert prescription.status_code == 201, prescription.data
    pdf = as_doctor1.get(f"/api/v1/prescriptions/{prescription.data['id']}/pdf/")
    assert pdf.status_code == 200
    assert pdf["Content-Type"] == "application/pdf"
    assert pdf.content.startswith(b"%PDF")


def test_double_booking_is_rejected(as_doctor1, network):
    from apps.appointments.models import Appointment

    when = timezone.now() + timedelta(days=2)
    Appointment.objects.create(
        patient=network["other"],
        doctor=network["doctor1"],
        hospital=network["h1"],
        department=network["d1"],
        scheduled_at=when,
        status="confirmed",
    )
    response = as_doctor1.post(
        "/api/v1/appointments/",
        {
            "patient": str(network["patient"].id),
            "doctor": str(network["doctor1"].id),
            "scheduled_at": when.isoformat(),
        },
        format="json",
    )
    assert response.status_code == 400
    assert "scheduled_at" in response.data["fields"]


def test_checkin_flow_notifies_patient(as_patient, as_admin, network):
    from apps.appointments.models import Appointment
    from apps.notifications.models import Notification

    when = timezone.now() + timedelta(days=1)
    created = as_patient.post(
        "/api/v1/appointments/",
        {"doctor": str(network["doctor1"].id), "scheduled_at": when.isoformat(), "reason": "Review"},
        format="json",
    )
    assert created.status_code == 201, created.data
    appointment_id = created.data["id"]

    checkin = as_admin.post(f"/api/v1/appointments/{appointment_id}/check-in/", {}, format="json")
    assert checkin.status_code == 200, checkin.data
    assert checkin.data["status"] == "checked_in"
    assert checkin.data["token_number"].startswith("C-")
    assert Notification.objects.filter(
        user=network["patient_user"], title__startswith="Checked in"
    ).exists()

    queue = as_admin.get(f"/api/v1/appointments/queue/?date={when.date().isoformat()}")
    assert queue.status_code == 200
    assert any(row["id"] == appointment_id for row in queue.data["results"])


def test_lab_upload_validation_and_download(as_doctor1, network):
    from django.core.files.uploadedfile import SimpleUploadedFile

    good = SimpleUploadedFile("cbc.pdf", b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n", content_type="application/pdf")
    response = as_doctor1.post(
        "/api/v1/lab-reports/",
        {
            "patient": str(network["patient"].id),
            "title": "Complete Blood Count",
            "test_type": "Haematology",
            "report_date": timezone.localdate().isoformat(),
            "file": good,
        },
        format="multipart",
    )
    assert response.status_code == 201, response.data
    report_id = response.data["id"]
    download = as_doctor1.get(f"/api/v1/lab-reports/{report_id}/download/")
    assert download.status_code == 200
    assert download["Content-Type"] == "application/pdf"

    bad = SimpleUploadedFile("payload.exe", b"MZ\x90\x00", content_type="application/x-msdownload")
    rejected = as_doctor1.post(
        "/api/v1/lab-reports/",
        {
            "patient": str(network["patient"].id),
            "title": "Bad file",
            "test_type": "Other",
            "report_date": timezone.localdate().isoformat(),
            "file": bad,
        },
        format="multipart",
    )
    assert rejected.status_code == 400
    assert "file" in rejected.data["fields"]


def test_guest_request_appears_for_staff(api, as_admin, network):
    response = api.post(
        "/api/v1/appointments/guest/",
        {
            "hospital": str(network["h1"].id),
            "department": str(network["d1"].id),
            "scheduled_at": (timezone.now() + timedelta(days=3)).isoformat(),
            "name": "S. Muthukumar",
            "phone": "+91 98400 11223",
            "email": "muthu@example.com",
            "reason": "Knee pain",
        },
        format="json",
    )
    assert response.status_code == 201, response.data
    requests = as_admin.get("/api/v1/appointments/guest-requests/")
    assert requests.status_code == 200
    assert any(row["guest_name"] == "S. Muthukumar" for row in requests.data["results"])


def test_analytics_matches_sql_counts(as_admin, network):
    from apps.appointments.models import Appointment
    from apps.patients.models import PatientProfile

    Appointment.objects.create(
        patient=network["patient"],
        doctor=network["doctor1"],
        hospital=network["h1"],
        department=network["d1"],
        scheduled_at=timezone.now() + timedelta(hours=4),
        status="confirmed",
    )
    response = as_admin.get("/api/v1/admin/analytics/")
    assert response.status_code == 200
    assert response.data["appointments_today"] == Appointment.objects.filter(
        hospital=network["h1"], scheduled_at__date=timezone.localdate()
    ).exclude(status__in=["cancelled", "no_show"]).count()
    assert response.data["total_patients"] == PatientProfile.objects.filter(
        appointments__hospital=network["h1"]
    ).distinct().count()
    assert response.data["doctors"] == 1


def test_hospital_admin_staff_scope(as_admin, network):
    response = as_admin.get("/api/v1/admin/staff/")
    assert response.status_code == 200
    hospitals = {row["hospital_id"] for row in response.data["results"]}
    assert hospitals == {str(network["h1"].id)}


def test_patient_search_is_scoped_to_care_relationship(as_doctor1, as_doctor2, network):
    from apps.appointments.models import Appointment

    Appointment.objects.create(
        patient=network["patient"],
        doctor=network["doctor1"],
        hospital=network["h1"],
        department=network["d1"],
        scheduled_at=timezone.now() + timedelta(days=1),
        status="confirmed",
    )
    found = as_doctor1.get("/api/v1/patients/?search=Ananya")
    assert found.status_code == 200
    assert [row["unified_id"] for row in found.data["results"]] == ["MC-TEST1234"]

    hidden = as_doctor2.get("/api/v1/patients/?search=Ananya")
    assert hidden.data["results"] == []


def test_password_change_and_reset(as_patient, network):
    changed = as_patient.post(
        "/api/v1/auth/password/change/",
        {"current_password": "Test@12345!", "new_password": "New-strong-pass-2026"},
        format="json",
    )
    assert changed.status_code == 200

    mail.outbox.clear()
    requested = as_patient.post(
        "/api/v1/auth/password/reset/", {"email": network["patient_user"].email}, format="json"
    )
    assert requested.status_code == 200
    assert len(mail.outbox) == 1
    assert "reset-password" in mail.outbox[0].body


def test_openapi_schema_and_docs(api):
    schema = api.get("/api/schema/")
    assert schema.status_code == 200
    docs = api.get("/api/docs/")
    assert docs.status_code == 200


def test_audit_scope_for_hospital_admin(as_admin, network):
    patient = network["other"]
    AuditLog.objects.create(
        action=AuditLog.Action.VIEW_RECORD,
        actor=network["doctor2"],
        patient=patient,
        hospital=network["h2"],
        description="Other hospital record",
    )
    AuditLog.objects.create(
        action=AuditLog.Action.VIEW_RECORD,
        actor=network["doctor1"],
        patient=patient,
        hospital=network["h1"],
        description="Own hospital record",
    )
    response = as_admin.get("/api/v1/audit-logs/")
    assert response.status_code == 200
    descriptions = [row["description"] for row in response.data["results"]]
    assert "Own hospital record" in descriptions
    assert "Other hospital record" not in descriptions

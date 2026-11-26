import uuid

from django.conf import settings
from django.db import models

from apps.common.models import UUIDModel


class AuditLog(UUIDModel):
    class Action(models.TextChoices):
        LOGIN = "login", "Signed in"
        LOGOUT = "logout", "Signed out"
        REGISTER = "register", "Account created"
        PASSWORD_CHANGE = "password_change", "Password changed"
        PASSWORD_RESET = "password_reset", "Password reset"
        VIEW_RECORD = "view_record", "Viewed patient record"
        VIEW_TIMELINE = "view_timeline", "Viewed patient timeline"
        VIEW_PATIENT = "view_patient", "Viewed patient summary"
        SEARCH_PATIENTS = "search_patients", "Searched patients"
        CREATE_ENCOUNTER = "create_encounter", "Created encounter"
        UPDATE_ENCOUNTER = "update_encounter", "Updated encounter"
        CREATE_DIAGNOSIS = "create_diagnosis", "Recorded diagnosis"
        CREATE_PRESCRIPTION = "create_prescription", "Issued prescription"
        UPLOAD_LAB_REPORT = "upload_lab_report", "Uploaded lab report"
        DOWNLOAD_LAB_REPORT = "download_lab_report", "Downloaded lab report"
        RECORD_VITALS = "record_vitals", "Recorded vitals"
        GRANT_CONSENT = "grant_consent", "Granted consent"
        REVOKE_CONSENT = "revoke_consent", "Revoked consent"
        EMERGENCY_ACCESS = "emergency_access", "Emergency access used"
        APPOINTMENT_CREATE = "appointment_create", "Booked appointment"
        APPOINTMENT_UPDATE = "appointment_update", "Updated appointment"
        APPOINTMENT_CANCEL = "appointment_cancel", "Cancelled appointment"
        CHECK_IN = "check_in", "Checked in patient"
        GUEST_REQUEST = "guest_request", "Guest appointment request"
        STAFF_CREATE = "staff_create", "Created staff account"
        VIEW_AUDIT = "view_audit", "Viewed audit log"
        ACCESS_DENIED = "access_denied", "Access denied"

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="audit_actions"
    )
    actor_role = models.CharField(max_length=20, blank=True)
    patient = models.ForeignKey(
        "patients.PatientProfile", on_delete=models.SET_NULL, null=True, blank=True, related_name="audit_logs"
    )
    hospital = models.ForeignKey(
        "hospitals.Hospital", on_delete=models.SET_NULL, null=True, blank=True, related_name="audit_logs"
    )
    action = models.CharField(max_length=40, choices=Action.choices, db_index=True)
    resource_type = models.CharField(max_length=60, blank=True)
    resource_id = models.CharField(max_length=64, blank=True)
    description = models.CharField(max_length=300, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=400, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    is_emergency = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["patient", "-created_at"]),
            models.Index(fields=["actor", "-created_at"]),
            models.Index(fields=["hospital", "-created_at"]),
        ]

    def __str__(self):
        return f"{self.get_action_display()} — {self.actor or 'system'}"

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.common.models import TimeStampedModel


class Consent(TimeStampedModel):
    class Scope(models.TextChoices):
        FULL_RECORD = "full_record", "Full record"
        ENCOUNTERS = "encounters", "Encounters & diagnoses"
        PRESCRIPTIONS = "prescriptions", "Prescriptions"
        LAB_REPORTS = "lab_reports", "Lab reports"
        APPOINTMENTS = "appointments", "Appointments"

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        REVOKED = "revoked", "Revoked"
        EXPIRED = "expired", "Expired"

    patient = models.ForeignKey("patients.PatientProfile", on_delete=models.CASCADE, related_name="consents")
    granted_to_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="consents_received",
    )
    granted_to_hospital = models.ForeignKey(
        "hospitals.Hospital",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="consents_granted",
    )
    granted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="consents_issued"
    )
    scope = models.CharField(max_length=30, choices=Scope.choices, default=Scope.FULL_RECORD)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE, db_index=True)
    valid_from = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField()
    reason = models.TextField(blank=True)
    is_emergency = models.BooleanField(default=False, db_index=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["patient", "status", "expires_at"]),
            models.Index(fields=["granted_to_user", "status"]),
            models.Index(fields=["granted_to_hospital", "status"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(granted_to_user__isnull=False, granted_to_hospital__isnull=True)
                    | models.Q(granted_to_user__isnull=True, granted_to_hospital__isnull=False)
                ),
                name="consent_has_exactly_one_target",
            )
        ]

    def __str__(self):
        return f"{self.patient.unified_id} → {self.target_name} ({self.scope})"

    @property
    def target_name(self):
        if self.granted_to_user:
            return self.granted_to_user.full_name
        return self.granted_to_hospital.name if self.granted_to_hospital else "Unknown"

    @property
    def target_type(self):
        return "doctor" if self.granted_to_user_id else "hospital"

    @property
    def is_expired(self):
        return self.expires_at <= timezone.now()

    @property
    def effective_status(self):
        if self.status == self.Status.ACTIVE and self.is_expired:
            return self.Status.EXPIRED
        return self.status

    @property
    def is_active(self):
        return (
            self.status == self.Status.ACTIVE
            and self.valid_from <= timezone.now()
            and self.expires_at > timezone.now()
        )

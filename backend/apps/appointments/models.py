from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.common.models import TimeStampedModel

ACTIVE_STATUSES = ("requested", "confirmed", "checked_in", "in_consultation")


class Appointment(TimeStampedModel):
    class Status(models.TextChoices):
        REQUESTED = "requested", "Requested"
        CONFIRMED = "confirmed", "Confirmed"
        CHECKED_IN = "checked_in", "Checked in"
        IN_CONSULTATION = "in_consultation", "In consultation"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"
        NO_SHOW = "no_show", "No show"

    patient = models.ForeignKey(
        "patients.PatientProfile",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="appointments",
    )
    doctor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="appointments",
        limit_choices_to={"role": "doctor"},
    )
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.PROTECT, related_name="appointments")
    department = models.ForeignKey(
        "hospitals.Department", on_delete=models.SET_NULL, null=True, blank=True, related_name="appointments"
    )
    scheduled_at = models.DateTimeField(db_index=True)
    duration_minutes = models.PositiveSmallIntegerField(default=20)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.CONFIRMED, db_index=True)
    reason = models.TextField(blank=True)
    notes = models.TextField(blank=True)
    booked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="appointments_booked"
    )
    token_number = models.CharField(max_length=10, blank=True)
    checked_in_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancellation_reason = models.CharField(max_length=300, blank=True)
    rescheduled_from = models.ForeignKey(
        "self", on_delete=models.SET_NULL, null=True, blank=True, related_name="rescheduled_to"
    )
    is_guest = models.BooleanField(default=False, db_index=True)
    guest_name = models.CharField(max_length=120, blank=True)
    guest_phone = models.CharField(max_length=20, blank=True)
    guest_email = models.EmailField(blank=True)

    class Meta:
        ordering = ["scheduled_at"]
        indexes = [
            models.Index(fields=["hospital", "scheduled_at"]),
            models.Index(fields=["doctor", "scheduled_at"]),
            models.Index(fields=["patient", "-scheduled_at"]),
            models.Index(fields=["status", "scheduled_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["doctor", "scheduled_at"],
                condition=models.Q(doctor__isnull=False)
                & models.Q(status__in=ACTIVE_STATUSES),
                name="unique_active_doctor_slot",
            ),
            models.UniqueConstraint(
                fields=["patient", "scheduled_at"],
                condition=models.Q(patient__isnull=False)
                & models.Q(status__in=ACTIVE_STATUSES),
                name="unique_active_patient_slot",
            ),
        ]

    def __str__(self):
        who = self.patient.user.full_name if self.patient else self.guest_name
        return f"{who} — {self.scheduled_at:%d %b %Y %H:%M} — {self.get_status_display()}"

    @property
    def patient_name(self):
        return self.patient.user.full_name if self.patient else self.guest_name

    @property
    def is_active(self):
        return self.status in ACTIVE_STATUSES

    def assign_token(self):
        if self.token_number:
            return self.token_number
        day = timezone.localdate(self.scheduled_at)
        prefix = (self.department.code[:1] if self.department and self.department.code else "A").upper()
        count = Appointment.objects.filter(
            hospital=self.hospital, scheduled_at__date=day, checked_in_at__isnull=False
        ).count()
        self.token_number = f"{prefix}-{count + 1:03d}"
        return self.token_number

from django.conf import settings
from django.db import models

from apps.common.models import UUIDModel


class Notification(UUIDModel):
    class Type(models.TextChoices):
        APPOINTMENT = "appointment", "Appointment"
        CONSENT = "consent", "Consent"
        LAB = "lab", "Lab report"
        PRESCRIPTION = "prescription", "Prescription"
        SYSTEM = "system", "System"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    title = models.CharField(max_length=160)
    message = models.CharField(max_length=500)
    type = models.CharField(max_length=20, choices=Type.choices, default=Type.SYSTEM)
    link = models.CharField(max_length=300, blank=True)
    is_read = models.BooleanField(default=False, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["user", "is_read", "-created_at"])]

    def __str__(self):
        return f"{self.title} → {self.user.email}"

import uuid
from pathlib import Path

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.common.models import SoftDeleteModel, TimeStampedModel


def lab_report_upload_to(instance, filename):
    suffix = Path(filename).suffix.lower()
    return f"lab_reports/{timezone.now():%Y/%m}/{uuid.uuid4().hex}{suffix}"


class Encounter(SoftDeleteModel):
    class Type(models.TextChoices):
        CONSULTATION = "consultation", "Consultation"
        FOLLOW_UP = "follow_up", "Follow-up"
        EMERGENCY = "emergency", "Emergency"
        INPATIENT = "inpatient", "Inpatient"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        CLOSED = "closed", "Closed"

    patient = models.ForeignKey("patients.PatientProfile", on_delete=models.CASCADE, related_name="encounters")
    doctor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="encounters"
    )
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.PROTECT, related_name="encounters")
    department = models.ForeignKey(
        "hospitals.Department", on_delete=models.SET_NULL, null=True, blank=True, related_name="encounters"
    )
    appointment = models.OneToOneField(
        "appointments.Appointment",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="encounter",
    )
    encounter_type = models.CharField(max_length=20, choices=Type.choices, default=Type.CONSULTATION)
    chief_complaint = models.TextField(blank=True)
    examination_notes = models.TextField(blank=True)
    assessment = models.TextField(blank=True)
    plan = models.TextField(blank=True)
    nurse_notes = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN, db_index=True)
    started_at = models.DateTimeField(default=timezone.now, db_index=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-started_at"]
        indexes = [
            models.Index(fields=["patient", "-started_at"]),
            models.Index(fields=["hospital", "-started_at"]),
            models.Index(fields=["doctor", "-started_at"]),
        ]

    def __str__(self):
        return f"{self.patient.unified_id} — {self.get_encounter_type_display()} — {self.started_at:%d %b %Y}"

    @property
    def is_editable(self):
        return self.status == self.Status.OPEN


class Diagnosis(SoftDeleteModel):
    class Type(models.TextChoices):
        PRIMARY = "primary", "Primary"
        SECONDARY = "secondary", "Secondary"

    encounter = models.ForeignKey(Encounter, on_delete=models.CASCADE, related_name="diagnoses")
    code = models.CharField(max_length=20, blank=True)
    description = models.CharField(max_length=300)
    diagnosis_type = models.CharField(max_length=20, choices=Type.choices, default=Type.PRIMARY)
    notes = models.TextField(blank=True)
    diagnosed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="diagnoses_made"
    )
    diagnosed_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["diagnosis_type", "created_at"]

    def __str__(self):
        return f"{self.code} {self.description}".strip()


class Prescription(SoftDeleteModel):
    patient = models.ForeignKey("patients.PatientProfile", on_delete=models.CASCADE, related_name="prescriptions")
    doctor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="prescriptions"
    )
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.PROTECT, related_name="prescriptions")
    encounter = models.ForeignKey(
        Encounter, on_delete=models.SET_NULL, null=True, blank=True, related_name="prescriptions"
    )
    issued_at = models.DateTimeField(default=timezone.now, db_index=True)
    notes = models.TextField(blank=True)
    valid_until = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["-issued_at"]
        indexes = [models.Index(fields=["patient", "-issued_at"])]

    def __str__(self):
        return f"Prescription {self.id} — {self.patient.unified_id}"


class PrescriptionItem(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    prescription = models.ForeignKey(Prescription, on_delete=models.CASCADE, related_name="items")
    medicine_name = models.CharField(max_length=160)
    dosage = models.CharField(max_length=80)
    frequency = models.CharField(max_length=80)
    duration_days = models.PositiveSmallIntegerField(default=5)
    route = models.CharField(max_length=40, default="Oral")
    instructions = models.CharField(max_length=200, blank=True)
    quantity = models.CharField(max_length=40, blank=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "medicine_name"]

    def __str__(self):
        return f"{self.medicine_name} {self.dosage}"


class Vitals(SoftDeleteModel):
    patient = models.ForeignKey("patients.PatientProfile", on_delete=models.CASCADE, related_name="vitals")
    encounter = models.ForeignKey(
        Encounter, on_delete=models.SET_NULL, null=True, blank=True, related_name="vitals"
    )
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="vitals_recorded"
    )
    temperature_c = models.DecimalField(max_digits=4, decimal_places=1, null=True, blank=True)
    pulse_bpm = models.PositiveSmallIntegerField(null=True, blank=True)
    respiratory_rate = models.PositiveSmallIntegerField(null=True, blank=True)
    systolic = models.PositiveSmallIntegerField(null=True, blank=True)
    diastolic = models.PositiveSmallIntegerField(null=True, blank=True)
    spo2 = models.PositiveSmallIntegerField(null=True, blank=True)
    weight_kg = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    height_cm = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    pain_score = models.PositiveSmallIntegerField(null=True, blank=True)
    notes = models.CharField(max_length=300, blank=True)
    recorded_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["-recorded_at"]
        indexes = [models.Index(fields=["patient", "-recorded_at"])]

    def __str__(self):
        return f"Vitals — {self.patient.unified_id} — {self.recorded_at:%d %b %H:%M}"

    @property
    def bmi(self):
        if not self.weight_kg or not self.height_cm:
            return None
        height_m = float(self.height_cm) / 100
        return round(float(self.weight_kg) / (height_m * height_m), 1)


class LabReport(SoftDeleteModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        READY = "ready", "Ready"
        REVIEWED = "reviewed", "Reviewed"

    patient = models.ForeignKey("patients.PatientProfile", on_delete=models.CASCADE, related_name="lab_reports")
    encounter = models.ForeignKey(
        Encounter, on_delete=models.SET_NULL, null=True, blank=True, related_name="lab_reports"
    )
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.PROTECT, related_name="lab_reports")
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="lab_reports_uploaded"
    )
    title = models.CharField(max_length=160)
    test_type = models.CharField(max_length=80)
    report_date = models.DateField(default=timezone.localdate)
    file = models.FileField(upload_to=lab_report_upload_to)
    original_name = models.CharField(max_length=200, blank=True)
    file_size = models.PositiveIntegerField(default=0)
    mime_type = models.CharField(max_length=80, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.READY, db_index=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-report_date", "-created_at"]
        indexes = [models.Index(fields=["patient", "-report_date"])]

    def __str__(self):
        return f"{self.title} — {self.patient.unified_id}"


class Vaccination(TimeStampedModel):
    patient = models.ForeignKey("patients.PatientProfile", on_delete=models.CASCADE, related_name="vaccinations")
    hospital = models.ForeignKey("hospitals.Hospital", on_delete=models.PROTECT, related_name="vaccinations")
    name = models.CharField(max_length=120)
    dose_number = models.PositiveSmallIntegerField(default=1)
    administered_on = models.DateField()
    administered_by = models.CharField(max_length=120, blank=True)
    next_due_on = models.DateField(null=True, blank=True)
    batch_number = models.CharField(max_length=60, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="vaccinations_recorded"
    )

    class Meta:
        ordering = ["-administered_on"]

    def __str__(self):
        return f"{self.name} dose {self.dose_number}"

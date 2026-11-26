from django.conf import settings
from django.db import models
from django.utils.text import slugify

from apps.common.models import TimeStampedModel, UUIDModel


class Hospital(TimeStampedModel):
    name = models.CharField(max_length=160, db_index=True)
    slug = models.SlugField(max_length=180, unique=True)
    registration_number = models.CharField(max_length=60, blank=True)
    city = models.CharField(max_length=80, db_index=True)
    state = models.CharField(max_length=80, default="Tamil Nadu")
    address = models.TextField()
    pincode = models.CharField(max_length=10)
    phone = models.CharField(max_length=20)
    emergency_phone = models.CharField(max_length=20)
    email = models.EmailField()
    description = models.TextField(blank=True)
    beds = models.PositiveIntegerField(default=0)
    established_year = models.PositiveIntegerField(null=True, blank=True)
    image = models.URLField(blank=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["name"]
        indexes = [models.Index(fields=["city", "is_active"])]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)[:180]
        super().save(*args, **kwargs)


class Department(TimeStampedModel):
    hospital = models.ForeignKey(Hospital, on_delete=models.CASCADE, related_name="departments")
    name = models.CharField(max_length=120, db_index=True)
    code = models.CharField(max_length=20)
    description = models.TextField(blank=True)
    floor = models.CharField(max_length=40, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["hospital__name", "name"]
        constraints = [
            models.UniqueConstraint(fields=["hospital", "code"], name="unique_department_code")
        ]

    def __str__(self):
        return f"{self.name} — {self.hospital.name}"


class StaffProfile(TimeStampedModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="staff_profile_record"
    )
    hospital = models.ForeignKey(Hospital, on_delete=models.CASCADE, related_name="staff")
    department = models.ForeignKey(
        Department, on_delete=models.SET_NULL, null=True, blank=True, related_name="staff"
    )
    employee_id = models.CharField(max_length=30, blank=True)
    designation = models.CharField(max_length=120)
    license_number = models.CharField(max_length=60, blank=True)
    qualifications = models.CharField(max_length=200, blank=True)
    experience_years = models.PositiveSmallIntegerField(default=0)
    bio = models.TextField(blank=True)
    photo = models.URLField(blank=True)
    consultation_fee = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    languages = models.CharField(max_length=160, blank=True, default="English, Tamil")
    is_available = models.BooleanField(default=True)

    class Meta:
        ordering = ["user__first_name", "user__last_name"]
        indexes = [models.Index(fields=["hospital", "department"])]

    def __str__(self):
        return f"{self.user.full_name} — {self.designation}"

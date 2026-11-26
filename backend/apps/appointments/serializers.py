from typing import Optional

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import serializers

from apps.appointments.models import Appointment
from apps.hospitals.models import Department, Hospital

User = get_user_model()


class AppointmentSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(read_only=True)
    patient_unified_id = serializers.SerializerMethodField()
    patient_phone = serializers.SerializerMethodField()
    doctor_name = serializers.SerializerMethodField()
    doctor_photo = serializers.SerializerMethodField()
    doctor_specialty = serializers.SerializerMethodField()
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Appointment
        fields = (
            "id",
            "patient",
            "patient_name",
            "patient_unified_id",
            "patient_phone",
            "doctor",
            "doctor_name",
            "doctor_photo",
            "doctor_specialty",
            "hospital",
            "hospital_name",
            "department",
            "department_name",
            "scheduled_at",
            "duration_minutes",
            "status",
            "status_display",
            "reason",
            "notes",
            "token_number",
            "checked_in_at",
            "cancelled_at",
            "cancellation_reason",
            "is_guest",
            "guest_name",
            "guest_phone",
            "guest_email",
            "created_at",
        )
        read_only_fields = fields

    def get_patient_unified_id(self, obj) -> Optional[str]:
        return obj.patient.unified_id if obj.patient else None

    def get_patient_phone(self, obj) -> str:
        return obj.patient.phone if obj.patient else obj.guest_phone

    def get_doctor_name(self, obj) -> str:
        return obj.doctor.full_name if obj.doctor else "Unassigned"

    def get_doctor_photo(self, obj) -> str:
        profile = getattr(obj.doctor, "staff_profile", None) if obj.doctor else None
        return profile.photo if profile else ""

    def get_doctor_specialty(self, obj) -> str:
        profile = getattr(obj.doctor, "staff_profile", None) if obj.doctor else None
        return profile.designation if profile else ""


class AppointmentCreateSerializer(serializers.Serializer):
    patient = serializers.UUIDField(required=False)
    doctor = serializers.UUIDField()
    department = serializers.UUIDField(required=False, allow_null=True)
    scheduled_at = serializers.DateTimeField()
    duration_minutes = serializers.IntegerField(min_value=10, max_value=90, default=20)
    reason = serializers.CharField(required=False, allow_blank=True)
    notes = serializers.CharField(required=False, allow_blank=True)

    def validate_scheduled_at(self, value):
        if value <= timezone.now() + timezone.timedelta(minutes=5):
            raise serializers.ValidationError("Choose a time at least 5 minutes from now.")
        return value

    def validate_doctor(self, value):
        doctor = User.objects.filter(pk=value, role=User.Role.DOCTOR, is_active=True).first()
        if not doctor:
            raise serializers.ValidationError("Choose an active doctor.")
        if not getattr(doctor, "staff_profile", None):
            raise serializers.ValidationError("This doctor is not attached to a hospital.")
        return doctor

    def validate(self, attrs):
        doctor = attrs["doctor"]
        profile = doctor.staff_profile
        attrs["hospital"] = profile.hospital
        department = profile.department
        if attrs.get("department"):
            department = Department.objects.filter(pk=attrs["department"], hospital=profile.hospital).first()
            if not department:
                raise serializers.ValidationError({"department": "That department is at another hospital."})
        attrs["department"] = department
        if Appointment.objects.filter(
            doctor=doctor,
            scheduled_at=attrs["scheduled_at"],
            status__in=["requested", "confirmed", "checked_in", "in_consultation"],
        ).exists():
            raise serializers.ValidationError(
                {"scheduled_at": "This doctor is already booked at that time."}
            )
        if attrs.get("patient") and Appointment.objects.filter(
            patient_id=attrs["patient"],
            scheduled_at=attrs["scheduled_at"],
            status__in=["requested", "confirmed", "checked_in", "in_consultation"],
        ).exists():
            raise serializers.ValidationError(
                {"scheduled_at": "This patient already has an appointment at that time."}
            )
        return attrs


class AppointmentUpdateSerializer(serializers.Serializer):
    scheduled_at = serializers.DateTimeField(required=False)
    doctor = serializers.UUIDField(required=False)
    status = serializers.ChoiceField(choices=Appointment.Status.choices, required=False)
    notes = serializers.CharField(required=False, allow_blank=True)
    reason = serializers.CharField(required=False, allow_blank=True)
    cancellation_reason = serializers.CharField(required=False, allow_blank=True)

    def validate_scheduled_at(self, value):
        if value <= timezone.now():
            raise serializers.ValidationError("Choose a future time.")
        return value

    def validate_status(self, value):
        allowed = {
            "requested": {"confirmed", "cancelled"},
            "confirmed": {"checked_in", "cancelled", "no_show", "in_consultation"},
            "checked_in": {"in_consultation", "cancelled", "no_show"},
            "in_consultation": {"completed"},
        }
        current = self.context.get("current_status")
        if current and value not in allowed.get(current, set()) and value != current:
            raise serializers.ValidationError(
                f"Cannot move an appointment from {current.replace('_', ' ')} to {value.replace('_', ' ')}."
            )
        return value


class GuestRequestSerializer(serializers.Serializer):
    hospital = serializers.UUIDField()
    department = serializers.UUIDField(required=False, allow_null=True)
    doctor = serializers.UUIDField(required=False, allow_null=True)
    scheduled_at = serializers.DateTimeField()
    name = serializers.CharField(max_length=120)
    phone = serializers.CharField(max_length=20)
    email = serializers.EmailField(allow_blank=True, required=False)
    reason = serializers.CharField(required=False, allow_blank=True, max_length=500)

    def validate_scheduled_at(self, value):
        if value <= timezone.now():
            raise serializers.ValidationError("Choose a future date and time.")
        return value

    def validate(self, attrs):
        hospital = Hospital.objects.filter(pk=attrs["hospital"], is_active=True).first()
        if not hospital:
            raise serializers.ValidationError({"hospital": "Choose a hospital."})
        attrs["hospital_obj"] = hospital
        department = None
        if attrs.get("department"):
            department = Department.objects.filter(pk=attrs["department"], hospital=hospital).first()
            if not department:
                raise serializers.ValidationError({"department": "That department is at another hospital."})
        attrs["department_obj"] = department
        doctor = None
        if attrs.get("doctor"):
            doctor = User.objects.filter(
                pk=attrs["doctor"], role=User.Role.DOCTOR, staff_profile_record__hospital=hospital
            ).first()
            if not doctor:
                raise serializers.ValidationError({"doctor": "Choose a doctor at this hospital."})
        attrs["doctor_obj"] = doctor
        return attrs


class QueueEntrySerializer(AppointmentSerializer):
    wait_minutes = serializers.SerializerMethodField()

    class Meta(AppointmentSerializer.Meta):
        fields = AppointmentSerializer.Meta.fields + ("wait_minutes",)

    def get_wait_minutes(self, obj) -> Optional[int]:
        if not obj.checked_in_at:
            return None
        return max(0, int((timezone.now() - obj.checked_in_at).total_seconds() // 60))

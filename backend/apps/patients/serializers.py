from typing import Optional

from rest_framework import serializers

from apps.patients.models import PatientProfile
from apps.patients.services import qr_data_uri


class PatientProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    first_name = serializers.CharField(source="user.first_name", read_only=True)
    last_name = serializers.CharField(source="user.last_name", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    age = serializers.IntegerField(read_only=True)
    gender_display = serializers.CharField(source="get_gender_display", read_only=True)
    qr_code = serializers.SerializerMethodField()

    class Meta:
        model = PatientProfile
        fields = (
            "id",
            "unified_id",
            "full_name",
            "first_name",
            "last_name",
            "email",
            "phone",
            "date_of_birth",
            "age",
            "gender",
            "gender_display",
            "blood_group",
            "address",
            "city",
            "state",
            "pincode",
            "emergency_contact_name",
            "emergency_contact_phone",
            "allergies",
            "chronic_conditions",
            "current_medications",
            "height_cm",
            "weight_kg",
            "photo",
            "preferred_language",
            "qr_code",
            "created_at",
        )
        read_only_fields = ("id", "unified_id", "email", "qr_code", "created_at")

    def get_qr_code(self, obj) -> str:
        return qr_data_uri(obj)

    def update(self, instance, validated_data):
        user_data = validated_data.pop("user", {})
        for attr, value in user_data.items():
            setattr(instance.user, attr, value)
        if user_data:
            instance.user.save()
        return super().update(instance, validated_data)


class PatientSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    age = serializers.IntegerField(read_only=True)
    gender_display = serializers.CharField(source="get_gender_display", read_only=True)
    last_visit = serializers.SerializerMethodField()
    hospital_name = serializers.SerializerMethodField()

    class Meta:
        model = PatientProfile
        fields = (
            "id",
            "unified_id",
            "full_name",
            "age",
            "gender",
            "gender_display",
            "blood_group",
            "phone",
            "city",
            "photo",
            "last_visit",
            "hospital_name",
        )

    def get_last_visit(self, obj) -> Optional[str]:
        encounter = obj.encounters.order_by("-started_at").first()
        appointment = obj.appointments.exclude(status="cancelled").order_by("-scheduled_at").first()
        dates = [d for d in [getattr(encounter, "started_at", None), getattr(appointment, "scheduled_at", None)] if d]
        return max(dates).isoformat() if dates else None

    def get_hospital_name(self, obj) -> Optional[str]:
        encounter = obj.encounters.order_by("-started_at").first()
        if encounter:
            return encounter.hospital.name
        appointment = obj.appointments.exclude(status="cancelled").order_by("-scheduled_at").first()
        return appointment.hospital.name if appointment else None


class VaccinationWriteSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    dose_number = serializers.IntegerField(min_value=1, max_value=10, default=1)
    administered_on = serializers.DateField()
    administered_by = serializers.CharField(max_length=120, allow_blank=True)
    hospital = serializers.UUIDField(required=False, allow_null=True)
    next_due_on = serializers.DateField(required=False, allow_null=True)
    batch_number = serializers.CharField(max_length=60, allow_blank=True, required=False)

from typing import Optional

from django.utils import timezone
from rest_framework import serializers

from apps.accounts.models import User
from apps.consents.models import Consent
from apps.hospitals.models import Hospital


class ConsentSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.user.full_name", read_only=True)
    patient_unified_id = serializers.CharField(source="patient.unified_id", read_only=True)
    target_name = serializers.CharField(read_only=True)
    target_type = serializers.CharField(read_only=True)
    scope_display = serializers.CharField(source="get_scope_display", read_only=True)
    status = serializers.CharField(source="effective_status", read_only=True)
    granted_by_name = serializers.SerializerMethodField()
    is_expired = serializers.BooleanField(read_only=True)

    class Meta:
        model = Consent
        fields = (
            "id",
            "patient",
            "patient_name",
            "patient_unified_id",
            "target_name",
            "target_type",
            "scope",
            "scope_display",
            "status",
            "is_expired",
            "valid_from",
            "expires_at",
            "reason",
            "is_emergency",
            "granted_by_name",
            "revoked_at",
            "created_at",
        )
        read_only_fields = fields

    def get_granted_by_name(self, obj) -> Optional[str]:
        return obj.granted_by.full_name if obj.granted_by else None


class ConsentCreateSerializer(serializers.Serializer):
    target_type = serializers.ChoiceField(choices=["doctor", "hospital"])
    doctor = serializers.UUIDField(required=False, allow_null=True)
    hospital = serializers.UUIDField(required=False, allow_null=True)
    scope = serializers.ChoiceField(choices=Consent.Scope.choices, default=Consent.Scope.FULL_RECORD)
    expires_at = serializers.DateTimeField()
    reason = serializers.CharField(required=False, allow_blank=True, max_length=500)

    def validate_expires_at(self, value):
        if value <= timezone.now():
            raise serializers.ValidationError("Choose a date and time in the future.")
        if value > timezone.now() + timezone.timedelta(days=365):
            raise serializers.ValidationError("Consent cannot exceed 12 months.")
        return value

    def validate(self, attrs):
        if attrs["target_type"] == "doctor":
            doctor = User.objects.filter(pk=attrs.get("doctor"), role=User.Role.DOCTOR, is_active=True).first()
            if not doctor:
                raise serializers.ValidationError({"doctor": "Choose an active doctor."})
            attrs["target_user"] = doctor
            attrs["target_hospital"] = None
        else:
            hospital = Hospital.objects.filter(pk=attrs.get("hospital"), is_active=True).first()
            if not hospital:
                raise serializers.ValidationError({"hospital": "Choose an active hospital."})
            attrs["target_user"] = None
            attrs["target_hospital"] = hospital
        return attrs


class EmergencyAccessSerializer(serializers.Serializer):
    patient = serializers.UUIDField()
    reason = serializers.CharField(min_length=15, max_length=500)
    hospital = serializers.UUIDField(required=False)

    def validate_reason(self, value):
        if len(value.strip()) < 15:
            raise serializers.ValidationError("Describe the clinical emergency in at least 15 characters.")
        return value.strip()

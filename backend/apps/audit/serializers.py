from typing import Optional

from rest_framework import serializers

from apps.audit.models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()
    patient_name = serializers.SerializerMethodField()
    patient_unified_id = serializers.SerializerMethodField()
    hospital_name = serializers.CharField(source="hospital.name", read_only=True, default=None)
    action_display = serializers.CharField(source="get_action_display", read_only=True)

    class Meta:
        model = AuditLog
        fields = (
            "id",
            "actor_name",
            "actor_role",
            "patient_name",
            "patient_unified_id",
            "hospital_name",
            "action",
            "action_display",
            "resource_type",
            "resource_id",
            "description",
            "ip_address",
            "is_emergency",
            "metadata",
            "created_at",
        )

    def get_actor_name(self, obj) -> str:
        return obj.actor.full_name if obj.actor else "System"

    def get_patient_name(self, obj) -> Optional[str]:
        return obj.patient.user.full_name if obj.patient else None

    def get_patient_unified_id(self, obj) -> Optional[str]:
        return obj.patient.unified_id if obj.patient else None

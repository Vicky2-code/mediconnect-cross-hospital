from django.db.models import Q
from django.utils import timezone
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers as drf_serializers
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.models import AuditLog
from apps.audit.services import record_audit
from apps.common.access import staff_hospital
from apps.common.permissions import IsDoctor, IsPatient
from apps.consents.models import Consent
from apps.consents.serializers import (
    ConsentCreateSerializer,
    ConsentSerializer,
    EmergencyAccessSerializer,
)
from apps.consents.services import create_emergency_consent, revoke_consent
from apps.notifications.models import Notification
from apps.notifications.services import notify
from apps.patients.models import PatientProfile


class ConsentViewSet(viewsets.GenericViewSet):
    serializer_class = ConsentSerializer
    permission_classes = [IsAuthenticated]
    filterset_fields = ["status", "scope", "is_emergency", "patient"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Consent.objects.none()
        user = self.request.user
        qs = Consent.objects.select_related(
            "patient__user", "granted_to_user", "granted_to_hospital", "granted_by"
        )
        if user.role == "patient":
            profile = getattr(user, "patient_profile", None)
            return qs.filter(patient=profile) if profile else qs.none()
        if user.role == "doctor":
            hospital = staff_hospital(user)
            return qs.filter(Q(granted_to_user=user) | Q(granted_to_hospital=hospital))
        if user.role == "hospital_admin":
            return qs.filter(granted_to_hospital=user.hospital)
        if user.role == "nurse":
            hospital = staff_hospital(user)
            return qs.filter(Q(granted_to_hospital=hospital) | Q(patient__appointments__hospital=hospital)).distinct()
        if user.role == "super_admin":
            return qs
        return qs.none()

    def list(self, request):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        serializer = ConsentSerializer(page, many=True)
        return self.get_paginated_response(serializer.data)

    def retrieve(self, request, pk=None):
        consent = self.get_queryset().filter(pk=pk).first()
        if not consent:
            return Response(
                {"detail": "Consent not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(ConsentSerializer(consent).data)

    def create(self, request):
        if request.user.role != "patient":
            return Response(
                {"detail": "Only patients can grant consent.", "code": "permission_denied", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        patient = getattr(request.user, "patient_profile", None)
        if not patient:
            return Response(
                {"detail": "No patient profile is linked to this account.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        serializer = ConsentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        consent = Consent.objects.create(
            patient=patient,
            granted_to_user=data["target_user"],
            granted_to_hospital=data["target_hospital"],
            granted_by=request.user,
            scope=data["scope"],
            expires_at=data["expires_at"],
            reason=data.get("reason", ""),
        )
        record_audit(
            actor=request.user,
            action=AuditLog.Action.GRANT_CONSENT,
            patient=patient,
            hospital=data["target_hospital"],
            description=f"Granted {consent.get_scope_display().lower()} consent to {consent.target_name}",
            request=request,
            resource_type="consent",
            resource_id=consent.id,
            metadata={"consent_id": str(consent.id), "expires_at": consent.expires_at.isoformat()},
        )
        if consent.granted_to_user:
            notify(
                consent.granted_to_user,
                "A patient granted you record access",
                f"{patient.user.full_name} ({patient.unified_id}) shared their {consent.get_scope_display().lower()} until {consent.expires_at:%d %b %Y, %H:%M}.",
                type=Notification.Type.CONSENT,
                link="/doctor/patients",
            )
        return Response(ConsentSerializer(consent).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def revoke(self, request, pk=None):
        consent = Consent.objects.filter(pk=pk).first()
        if not consent:
            return Response(
                {"detail": "Consent not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if request.user.role != "patient" or consent.patient.user_id != request.user.id:
            return Response(
                {"detail": "Only the patient can revoke this consent.", "code": "permission_denied", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        if consent.status == Consent.Status.REVOKED:
            return Response(ConsentSerializer(consent).data)
        revoke_consent(consent, request.user)
        record_audit(
            actor=request.user,
            action=AuditLog.Action.REVOKE_CONSENT,
            patient=consent.patient,
            hospital=consent.granted_to_hospital,
            description=f"Revoked consent for {consent.target_name}",
            request=request,
            resource_type="consent",
            resource_id=consent.id,
        )
        if consent.granted_to_user:
            notify(
                consent.granted_to_user,
                "Record access was revoked",
                f"{consent.patient.user.full_name} revoked your access. Further views will be blocked.",
                type=Notification.Type.CONSENT,
            )
        return Response(ConsentSerializer(consent).data)

    @action(detail=False, methods=["get"])
    def active(self, request):
        patient_id = request.query_params.get("patient")
        if not patient_id:
            return Response(
                {"detail": "A patient id is required.", "code": "validation_error", "fields": {"patient": "This field is required."}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        now = timezone.now()
        consent = (
            self.get_queryset()
            .filter(patient_id=patient_id, status=Consent.Status.ACTIVE, expires_at__gt=now)
            .order_by("-created_at")
            .first()
        )
        return Response({"has_consent": bool(consent), "consent": ConsentSerializer(consent).data if consent else None})


class EmergencyAccessView(APIView):
    permission_classes = [IsDoctor]
    serializer_class = EmergencyAccessSerializer

    @extend_schema(
        tags=["consents"],
        request=EmergencyAccessSerializer,
        responses={
            201: inline_serializer(
                name="EmergencyAccessResponse",
                fields={
                    "consent": ConsentSerializer(),
                    "expires_in_hours": drf_serializers.IntegerField(),
                },
            )
        },
    )
    def post(self, request):
        serializer = EmergencyAccessSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        patient = PatientProfile.objects.select_related("user").filter(pk=data["patient"]).first()
        if not patient:
            return Response(
                {"detail": "Patient not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        hospital = staff_hospital(request.user)
        if not hospital:
            return Response(
                {"detail": "Your account is not linked to a hospital.", "code": "permission_denied", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        consent = create_emergency_consent(
            patient=patient,
            doctor=request.user,
            hospital=hospital,
            reason=data["reason"],
        )
        record_audit(
            actor=request.user,
            action=AuditLog.Action.EMERGENCY_ACCESS,
            patient=patient,
            hospital=hospital,
            description=f"Emergency break-glass access: {data['reason']}",
            request=request,
            resource_type="consent",
            resource_id=consent.id,
            metadata={"reason": data["reason"], "consent_id": str(consent.id)},
            is_emergency=True,
        )
        notify(
            request.user,
            "Emergency access recorded",
            f"Your break-glass access to {patient.user.full_name} expires in 12 hours and is flagged in the audit log.",
            type=Notification.Type.CONSENT,
            link=f"/doctor/patients/{patient.id}",
        )
        notify(
            patient.user,
            "Emergency access to your record",
            f"Dr {request.user.full_name} at {hospital.name} used emergency access. The reason and time are in your access log.",
            type=Notification.Type.CONSENT,
            link="/access-log",
        )
        return Response(
            {"consent": ConsentSerializer(consent).data, "expires_in_hours": 12},
            status=status.HTTP_201_CREATED,
        )

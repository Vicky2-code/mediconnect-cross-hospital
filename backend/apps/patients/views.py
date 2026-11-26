from django.db.models import Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.audit.models import AuditLog
from apps.audit.services import record_audit
from apps.common.access import can_access_patient, staff_hospital
from apps.common.permissions import IsClinicalStaff, IsStaff
from apps.patients.models import PatientProfile
from apps.patients.selectors import patient_for_user, scoped_patients, search_patients
from apps.patients.serializers import (
    PatientProfileSerializer,
    PatientSummarySerializer,
    VaccinationWriteSerializer,
)
from apps.patients.services import qr_png_bytes


def _deny(request, patient, reason):
    record_audit(
        actor=request.user,
        action=AuditLog.Action.ACCESS_DENIED,
        patient=patient,
        hospital=staff_hospital(request.user),
        description=f"Denied patient record access: {reason}",
        request=request,
        metadata={"reason": reason},
    )
    return Response(
        {
            "detail": (
                "You do not have an active consent or care relationship for this patient. "
                "Ask the patient to grant consent, or use emergency access if clinically necessary."
            ),
            "code": "permission_denied",
            "fields": {},
        },
        status=status.HTTP_403_FORBIDDEN,
    )


class PatientViewSet(viewsets.GenericViewSet):
    serializer_class = PatientProfileSerializer
    # Scope is applied per action; this queryset only lets schema generation
    # derive the model and path parameter types.
    queryset = PatientProfile.objects.none()
    permission_classes = [IsAuthenticated]
    filterset_fields = ["city", "blood_group"]
    search_fields = ["unified_id", "user__first_name", "user__last_name", "phone"]

    def get_permissions(self):
        if self.action == "list":
            return [IsStaff()]
        if self.action == "create_vaccination":
            return [IsClinicalStaff()]
        return [IsAuthenticated()]

    def list(self, request):
        query = request.query_params.get("search", "").strip()
        qs = search_patients(request.user, query)
        page = self.paginate_queryset(qs)
        data = PatientSummarySerializer(page, many=True).data
        if query:
            record_audit(
                actor=request.user,
                action=AuditLog.Action.SEARCH_PATIENTS,
                hospital=staff_hospital(request.user),
                description=f"Searched patients: {query}",
                request=request,
                metadata={"query": query, "results": len(data)},
            )
        return self.get_paginated_response(data)

    def retrieve(self, request, pk=None):
        patient = PatientProfile.objects.select_related("user").filter(pk=pk).first()
        if not patient:
            return Response(
                {"detail": "Patient not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, reason, consent = can_access_patient(request.user, patient, "full_record")
        if not allowed:
            return _deny(request, patient, reason)
        record_audit(
            actor=request.user,
            action=AuditLog.Action.VIEW_PATIENT,
            patient=patient,
            hospital=staff_hospital(request.user) or (consent.granted_to_hospital if consent else None),
            description=f"Viewed patient summary ({reason})",
            request=request,
            metadata={"reason": reason},
        )
        return Response(PatientSummarySerializer(patient).data)

    @action(detail=False, methods=["get", "patch"], url_path="me")
    def me(self, request):
        profile = patient_for_user(request.user)
        if not profile:
            return Response(
                {"detail": "No patient profile is linked to this account.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if request.method == "PATCH":
            serializer = PatientProfileSerializer(profile, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()
            return Response(serializer.data)
        return Response(PatientProfileSerializer(profile).data)

    @action(detail=True, methods=["get"])
    def record(self, request, pk=None):
        from apps.patients.records import build_patient_record

        patient = PatientProfile.objects.select_related("user").filter(pk=pk).first()
        if not patient:
            return Response(
                {"detail": "Patient not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, reason, consent = can_access_patient(request.user, patient, "full_record")
        if not allowed:
            return _deny(request, patient, reason)
        scope = consent.scope if consent else "full_record"
        payload = build_patient_record(patient, scope=scope, viewer=request.user)
        record_audit(
            actor=request.user,
            action=AuditLog.Action.VIEW_RECORD,
            patient=patient,
            hospital=staff_hospital(request.user) or (consent.granted_to_hospital if consent else None),
            description=f"Viewed patient record ({reason}, scope={scope})",
            request=request,
            metadata={"reason": reason, "scope": scope},
            is_emergency=bool(consent and consent.is_emergency),
        )
        return Response(payload)

    @action(detail=True, methods=["get"])
    def timeline(self, request, pk=None):
        from apps.patients.records import build_timeline

        patient = PatientProfile.objects.select_related("user").filter(pk=pk).first()
        if not patient:
            return Response(
                {"detail": "Patient not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, reason, consent = can_access_patient(request.user, patient, "full_record")
        if not allowed:
            return _deny(request, patient, reason)
        scope = consent.scope if consent else "full_record"
        events = build_timeline(patient, scope=scope)
        record_audit(
            actor=request.user,
            action=AuditLog.Action.VIEW_TIMELINE,
            patient=patient,
            hospital=staff_hospital(request.user) or (consent.granted_to_hospital if consent else None),
            description=f"Viewed cross-hospital timeline ({reason})",
            request=request,
            metadata={"reason": reason},
            is_emergency=bool(consent and consent.is_emergency),
        )
        return Response({"patient_id": patient.unified_id, "count": len(events), "events": events})

    @action(detail=True, methods=["get"])
    def qr(self, request, pk=None):
        patient = PatientProfile.objects.filter(pk=pk).first()
        if not patient:
            return Response(
                {"detail": "Patient not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, reason, _ = can_access_patient(request.user, patient, "full_record")
        if not allowed:
            return _deny(request, patient, reason)
        response = HttpResponse(qr_png_bytes(patient), content_type="image/png")
        response["Content-Disposition"] = f'inline; filename="{patient.unified_id}.png"'
        return response

    @action(detail=True, methods=["get", "post"], url_path="vaccinations")
    def vaccinations(self, request, pk=None):
        from apps.clinical.models import Vaccination
        from apps.clinical.serializers import VaccinationSerializer

        patient = PatientProfile.objects.filter(pk=pk).first()
        if not patient:
            return Response(
                {"detail": "Patient not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, reason, consent = can_access_patient(request.user, patient, "full_record")
        if not allowed:
            return _deny(request, patient, reason)

        if request.method == "GET":
            rows = Vaccination.objects.filter(patient=patient).select_related("hospital")
            return Response({"count": rows.count(), "results": VaccinationSerializer(rows, many=True).data})

        serializer = VaccinationWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        hospital = staff_hospital(request.user)
        if request.user.role == "super_admin" and data.get("hospital"):
            from apps.hospitals.models import Hospital

            hospital = Hospital.objects.filter(pk=data["hospital"]).first()
        if not hospital:
            return Response(
                {"detail": "Your account is not linked to a hospital.", "code": "permission_denied", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        vaccination = Vaccination.objects.create(
            patient=patient,
            hospital=hospital,
            name=data["name"],
            dose_number=data["dose_number"],
            administered_on=data["administered_on"],
            administered_by=data.get("administered_by", ""),
            next_due_on=data.get("next_due_on"),
            batch_number=data.get("batch_number", ""),
            created_by=request.user,
        )
        record_audit(
            actor=request.user,
            action=AuditLog.Action.RECORD_VITALS,
            patient=patient,
            hospital=hospital,
            description=f"Recorded vaccination: {vaccination.name}",
            request=request,
        )
        return Response(VaccinationSerializer(vaccination).data, status=status.HTTP_201_CREATED)

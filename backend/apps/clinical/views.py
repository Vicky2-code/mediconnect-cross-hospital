from drf_spectacular.utils import OpenApiResponse, extend_schema
from django.db import transaction
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.audit.models import AuditLog
from apps.audit.services import record_audit
from apps.clinical.models import (
    Diagnosis,
    Encounter,
    LabReport,
    Prescription,
    PrescriptionItem,
    Vitals,
)
from apps.clinical.selectors import (
    encounters_for,
    lab_reports_for,
    prescriptions_for,
    vitals_for,
)
from apps.clinical.serializers import (
    DiagnosisSerializer,
    DiagnosisWriteSerializer,
    EncounterCreateSerializer,
    EncounterListSerializer,
    EncounterSerializer,
    LabReportSerializer,
    LabReportWriteSerializer,
    PrescriptionSerializer,
    PrescriptionWriteSerializer,
    VitalsCreateSerializer,
    VitalsSerializer,
    VitalsWriteSerializer,
)
from apps.clinical.services import build_prescription_pdf, validate_lab_file
from apps.common.access import can_access_patient, staff_hospital
from apps.common.permissions import IsClinicalStaff, IsDoctor, IsStaff
from apps.hospitals.models import Department
from apps.notifications.models import Notification
from apps.notifications.services import notify
from apps.patients.models import PatientProfile


def _patient_or_error(pk):
    return PatientProfile.objects.select_related("user").filter(pk=pk).first()


def _deny():
    return Response(
        {
            "detail": "You do not have consent or a care relationship for this patient.",
            "code": "permission_denied",
            "fields": {},
        },
        status=status.HTTP_403_FORBIDDEN,
    )


class EncounterViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated]
    queryset = Encounter.objects.none()
    filterset_fields = ["hospital", "department", "encounter_type", "status", "patient", "doctor"]
    search_fields = ["chief_complaint", "assessment", "patient__user__first_name", "patient__unified_id"]
    ordering_fields = ["started_at"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Encounter.objects.none()
        return encounters_for(self.request.user)

    def get_serializer_class(self):
        return EncounterSerializer

    def get_permissions(self):
        if self.action == "create":
            return [IsDoctor()]
        if self.action in {"add_diagnosis", "close"}:
            return [IsDoctor()]
        if self.action in {"add_vitals", "update"}:
            return [IsClinicalStaff()]
        return [IsAuthenticated()]

    def list(self, request):
        qs = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(qs)
        return self.get_paginated_response(EncounterListSerializer(page, many=True).data)

    def create(self, request):
        serializer = EncounterCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        patient = _patient_or_error(data["patient"])
        if not patient:
            return Response(
                {"detail": "Patient not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, reason, _ = can_access_patient(request.user, patient, "full_record")
        if not allowed:
            return _deny()
        hospital = staff_hospital(request.user)
        if not hospital:
            return Response(
                {"detail": "Your account is not linked to a hospital.", "code": "permission_denied", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        department = None
        if data.get("department"):
            department = Department.objects.filter(pk=data["department"], hospital=hospital).first()
            if not department:
                return Response(
                    {"detail": "That department is at another hospital.", "code": "validation_error", "fields": {"department": "Invalid department."}},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        elif getattr(request.user, "staff_profile", None) and request.user.staff_profile.department:
            department = request.user.staff_profile.department

        appointment = None
        if data.get("appointment"):
            from apps.appointments.models import Appointment

            appointment = Appointment.objects.filter(
                pk=data["appointment"], patient=patient, doctor=request.user
            ).first()
            if not appointment:
                return Response(
                    {"detail": "Appointment not found for this patient.", "code": "validation_error", "fields": {"appointment": "Invalid appointment."}},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        encounter = Encounter.objects.create(
            patient=patient,
            doctor=request.user,
            hospital=hospital,
            department=department,
            appointment=appointment,
            encounter_type=data["encounter_type"],
            chief_complaint=data.get("chief_complaint", ""),
            examination_notes=data.get("examination_notes", ""),
            assessment=data.get("assessment", ""),
            plan=data.get("plan", ""),
            nurse_notes=data.get("nurse_notes", ""),
        )
        record_audit(
            actor=request.user,
            action=AuditLog.Action.CREATE_ENCOUNTER,
            patient=patient,
            hospital=hospital,
            description=f"Created {encounter.get_encounter_type_display().lower()} encounter",
            request=request,
            resource_type="encounter",
            resource_id=encounter.id,
        )
        notify(
            patient.user,
            "New consultation recorded",
            f"Dr {request.user.full_name} added a consultation at {hospital.name}. It is now in your timeline.",
            type=Notification.Type.SYSTEM,
            link="/records",
        )
        return Response(EncounterSerializer(encounter).data, status=status.HTTP_201_CREATED)

    def retrieve(self, request, pk=None):
        encounter = self.get_queryset().filter(pk=pk).first()
        if not encounter:
            return Response(
                {"detail": "Encounter not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, reason, _ = can_access_patient(request.user, encounter.patient, "full_record")
        if not allowed:
            return _deny()
        record_audit(
            actor=request.user,
            action=AuditLog.Action.VIEW_RECORD,
            patient=encounter.patient,
            hospital=encounter.hospital,
            description="Viewed encounter",
            request=request,
            resource_type="encounter",
            resource_id=encounter.id,
            metadata={"reason": reason},
        )
        return Response(EncounterSerializer(encounter).data)

    def partial_update(self, request, pk=None):
        encounter = self.get_queryset().filter(pk=pk).first()
        if not encounter:
            return Response(
                {"detail": "Encounter not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        user = request.user
        if user.role == "nurse":
            if not encounter.patient.encounters.filter(hospital=encounter.hospital).exists():
                return _deny()
            encounter.nurse_notes = request.data.get("nurse_notes", encounter.nurse_notes)
            encounter.save(update_fields=["nurse_notes", "updated_at"])
            record_audit(
                actor=user,
                action=AuditLog.Action.UPDATE_ENCOUNTER,
                patient=encounter.patient,
                hospital=encounter.hospital,
                description="Updated nursing notes",
                request=request,
                resource_type="encounter",
                resource_id=encounter.id,
            )
            return Response(EncounterSerializer(encounter).data)
        if encounter.doctor_id != user.id and user.role != "super_admin":
            return Response(
                {"detail": "Only the treating doctor can edit this encounter.", "code": "permission_denied", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        if encounter.status == Encounter.Status.CLOSED:
            return Response(
                {"detail": "This encounter is closed and cannot be edited.", "code": "validation_error", "fields": {}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        for field in ("chief_complaint", "examination_notes", "assessment", "plan", "nurse_notes", "encounter_type"):
            if field in request.data:
                setattr(encounter, field, request.data[field])
        encounter.save()
        record_audit(
            actor=user,
            action=AuditLog.Action.UPDATE_ENCOUNTER,
            patient=encounter.patient,
            hospital=encounter.hospital,
            description="Updated encounter notes",
            request=request,
            resource_type="encounter",
            resource_id=encounter.id,
        )
        return Response(EncounterSerializer(encounter).data)

    @action(detail=True, methods=["post"], url_path="diagnoses")
    def add_diagnosis(self, request, pk=None):
        encounter = self.get_queryset().filter(pk=pk).first()
        if not encounter:
            return Response(
                {"detail": "Encounter not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if encounter.doctor_id != request.user.id and request.user.role != "super_admin":
            return Response(
                {"detail": "Only the treating doctor can record a diagnosis.", "code": "permission_denied", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        if encounter.status == Encounter.Status.CLOSED:
            return Response(
                {"detail": "This encounter is closed.", "code": "validation_error", "fields": {}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = DiagnosisWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        diagnosis = Diagnosis.objects.create(
            encounter=encounter,
            diagnosed_by=request.user,
            **serializer.validated_data,
        )
        record_audit(
            actor=request.user,
            action=AuditLog.Action.CREATE_DIAGNOSIS,
            patient=encounter.patient,
            hospital=encounter.hospital,
            description=f"Recorded diagnosis {diagnosis.code} {diagnosis.description}".strip(),
            request=request,
            resource_type="diagnosis",
            resource_id=diagnosis.id,
        )
        return Response(DiagnosisSerializer(diagnosis).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="vitals")
    def add_vitals(self, request, pk=None):
        encounter = self.get_queryset().filter(pk=pk).first()
        if not encounter:
            return Response(
                {"detail": "Encounter not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, _, _ = can_access_patient(request.user, encounter.patient, "full_record")
        if not allowed:
            return _deny()
        serializer = VitalsWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vitals = Vitals.objects.create(
            patient=encounter.patient,
            encounter=encounter,
            recorded_by=request.user,
            **serializer.validated_data,
        )
        record_audit(
            actor=request.user,
            action=AuditLog.Action.RECORD_VITALS,
            patient=encounter.patient,
            hospital=encounter.hospital,
            description="Recorded vitals",
            request=request,
            resource_type="vitals",
            resource_id=vitals.id,
        )
        return Response(VitalsSerializer(vitals).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        encounter = self.get_queryset().filter(pk=pk).first()
        if not encounter:
            return Response(
                {"detail": "Encounter not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if encounter.doctor_id != request.user.id and request.user.role != "super_admin":
            return Response(
                {"detail": "Only the treating doctor can close this encounter.", "code": "permission_denied", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        encounter.status = Encounter.Status.CLOSED
        encounter.closed_at = timezone.now()
        encounter.save(update_fields=["status", "closed_at", "updated_at"])
        record_audit(
            actor=request.user,
            action=AuditLog.Action.UPDATE_ENCOUNTER,
            patient=encounter.patient,
            hospital=encounter.hospital,
            description="Closed encounter",
            request=request,
            resource_type="encounter",
            resource_id=encounter.id,
        )
        return Response(EncounterSerializer(encounter).data)


class PrescriptionViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = PrescriptionSerializer
    queryset = Prescription.objects.none()
    filterset_fields = ["patient", "doctor", "hospital"]
    ordering_fields = ["issued_at"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Prescription.objects.none()
        return prescriptions_for(self.request.user).prefetch_related("items")

    def get_permissions(self):
        if self.action == "create":
            return [IsDoctor()]
        return [IsAuthenticated()]

    @extend_schema(operation_id="v1_prescriptions_list", responses=PrescriptionSerializer(many=True))
    def list(self, request):
        qs = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(qs)
        return self.get_paginated_response(PrescriptionSerializer(page, many=True).data)

    @extend_schema(operation_id="v1_prescriptions_retrieve", responses=PrescriptionSerializer)
    def retrieve(self, request, pk=None):
        prescription = self.get_queryset().filter(pk=pk).first()
        if not prescription:
            return Response(
                {"detail": "Prescription not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, _, _ = can_access_patient(request.user, prescription.patient, "prescriptions")
        if not allowed:
            return _deny()
        return Response(PrescriptionSerializer(prescription).data)

    @extend_schema(
        operation_id="v1_prescriptions_create",
        request=PrescriptionWriteSerializer,
        responses=PrescriptionSerializer,
    )
    @transaction.atomic
    def create(self, request):
        serializer = PrescriptionWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        patient = _patient_or_error(data["patient"])
        if not patient:
            return Response(
                {"detail": "Patient not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, _, _ = can_access_patient(request.user, patient, "full_record")
        if not allowed:
            return _deny()
        hospital = staff_hospital(request.user)
        if not hospital:
            return Response(
                {"detail": "Your account is not linked to a hospital.", "code": "permission_denied", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        encounter = None
        if data.get("encounter"):
            encounter = Encounter.objects.filter(pk=data["encounter"], patient=patient).first()
            if not encounter:
                return Response(
                    {"detail": "Encounter not found for this patient.", "code": "validation_error", "fields": {"encounter": "Invalid encounter."}},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        prescription = Prescription.objects.create(
            patient=patient,
            doctor=request.user,
            hospital=hospital,
            encounter=encounter,
            notes=data.get("notes", ""),
            valid_until=data.get("valid_until"),
        )
        for index, item in enumerate(data["items"]):
            PrescriptionItem.objects.create(
                prescription=prescription,
                sort_order=index,
                medicine_name=item["medicine_name"],
                dosage=item["dosage"],
                frequency=item["frequency"],
                duration_days=item["duration_days"],
                route=item["route"],
                instructions=item.get("instructions", ""),
                quantity=item.get("quantity", ""),
            )
        record_audit(
            actor=request.user,
            action=AuditLog.Action.CREATE_PRESCRIPTION,
            patient=patient,
            hospital=hospital,
            description=f"Issued prescription with {len(data['items'])} medicines",
            request=request,
            resource_type="prescription",
            resource_id=prescription.id,
        )
        notify(
            patient.user,
            "New prescription available",
            f"Dr {request.user.full_name} issued a prescription at {hospital.name}. You can download the PDF from your records.",
            type=Notification.Type.PRESCRIPTION,
            link="/records",
        )
        return Response(PrescriptionSerializer(prescription).data, status=status.HTTP_201_CREATED)

    @extend_schema(
        operation_id="v1_prescriptions_pdf",
        responses={(200, "application/pdf"): OpenApiResponse(description="Prescription PDF")},
    )
    @action(detail=True, methods=["get"])
    def pdf(self, request, pk=None):
        prescription = self.get_queryset().filter(pk=pk).first()
        if not prescription:
            return Response(
                {"detail": "Prescription not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, _, _ = can_access_patient(request.user, prescription.patient, "prescriptions")
        if not allowed:
            return _deny()
        pdf = build_prescription_pdf(prescription)
        record_audit(
            actor=request.user,
            action=AuditLog.Action.DOWNLOAD_LAB_REPORT,
            patient=prescription.patient,
            hospital=prescription.hospital,
            description="Downloaded prescription PDF",
            request=request,
            resource_type="prescription",
            resource_id=prescription.id,
        )
        response = HttpResponse(pdf, content_type="application/pdf")
        response["Content-Disposition"] = (
            f'inline; filename="prescription-{prescription.patient.unified_id}-{prescription.issued_at:%Y%m%d}.pdf"'
        )
        return response


class LabReportViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = LabReportSerializer
    queryset = LabReport.objects.none()
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filterset_fields = ["patient", "hospital", "status", "test_type"]
    ordering_fields = ["report_date"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return LabReport.objects.none()
        return lab_reports_for(self.request.user)

    def get_permissions(self):
        if self.action == "create":
            return [IsClinicalStaff()]
        return [IsAuthenticated()]

    @extend_schema(operation_id="v1_lab_reports_list", responses=LabReportSerializer(many=True))
    def list(self, request):
        qs = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(qs)
        return self.get_paginated_response(LabReportSerializer(page, many=True).data)

    @extend_schema(operation_id="v1_lab_reports_retrieve", responses=LabReportSerializer)
    def retrieve(self, request, pk=None):
        report = self.get_queryset().filter(pk=pk).first()
        if not report:
            return Response(
                {"detail": "Lab report not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, _, _ = can_access_patient(request.user, report.patient, "lab_reports")
        if not allowed:
            return _deny()
        return Response(LabReportSerializer(report).data)

    @extend_schema(
        operation_id="v1_lab_reports_create",
        request=LabReportWriteSerializer,
        responses=LabReportSerializer,
    )
    def create(self, request):
        serializer = LabReportWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        patient = _patient_or_error(data["patient"])
        if not patient:
            return Response(
                {"detail": "Patient not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, _, _ = can_access_patient(request.user, patient, "full_record")
        if not allowed:
            return _deny()
        hospital = staff_hospital(request.user)
        if not hospital:
            return Response(
                {"detail": "Your account is not linked to a hospital.", "code": "permission_denied", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        upload = data["file"]
        mime_type = validate_lab_file(upload)
        encounter = None
        if data.get("encounter"):
            encounter = Encounter.objects.filter(pk=data["encounter"], patient=patient).first()
        report = LabReport.objects.create(
            patient=patient,
            encounter=encounter,
            hospital=hospital,
            uploaded_by=request.user,
            title=data["title"],
            test_type=data["test_type"],
            report_date=data["report_date"],
            notes=data.get("notes", ""),
            file=upload,
            original_name=upload.name[:200],
            file_size=upload.size,
            mime_type=mime_type,
        )
        record_audit(
            actor=request.user,
            action=AuditLog.Action.UPLOAD_LAB_REPORT,
            patient=patient,
            hospital=hospital,
            description=f"Uploaded lab report: {report.title}",
            request=request,
            resource_type="lab_report",
            resource_id=report.id,
        )
        notify(
            patient.user,
            "New lab report uploaded",
            f"{report.title} is now available from {hospital.name}.",
            type=Notification.Type.LAB,
            link="/records",
        )
        return Response(LabReportSerializer(report).data, status=status.HTTP_201_CREATED)

    @extend_schema(
        operation_id="v1_lab_reports_download",
        responses={
            (200, "application/octet-stream"): OpenApiResponse(description="Lab report file")
        },
    )
    @action(detail=True, methods=["get"])
    def download(self, request, pk=None):
        report = self.get_queryset().filter(pk=pk).first()
        if not report:
            return Response(
                {"detail": "Lab report not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, _, _ = can_access_patient(request.user, report.patient, "lab_reports")
        if not allowed:
            return _deny()
        record_audit(
            actor=request.user,
            action=AuditLog.Action.DOWNLOAD_LAB_REPORT,
            patient=report.patient,
            hospital=report.hospital,
            description=f"Downloaded lab report: {report.title}",
            request=request,
            resource_type="lab_report",
            resource_id=report.id,
        )
        response = HttpResponse(report.file.open("rb").read(), content_type=report.mime_type or "application/octet-stream")
        response["Content-Disposition"] = f'attachment; filename="{report.original_name or "lab-report"}"'
        return response

    def destroy(self, request, pk=None):
        report = self.get_queryset().filter(pk=pk).first()
        if not report:
            return Response(
                {"detail": "Lab report not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if request.user.role not in {"super_admin", "hospital_admin"} and report.uploaded_by_id != request.user.id:
            return Response(
                {"detail": "Only the uploader or an administrator can remove this report.", "code": "permission_denied", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        report.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class VitalsViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = VitalsSerializer
    queryset = Vitals.objects.none()
    filterset_fields = ["patient", "encounter"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Vitals.objects.none()
        return vitals_for(self.request.user)

    def get_permissions(self):
        if self.action == "create":
            return [IsClinicalStaff()]
        return [IsAuthenticated()]

    @extend_schema(responses=VitalsSerializer(many=True))
    def list(self, request):
        qs = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(qs)
        return self.get_paginated_response(VitalsSerializer(page, many=True).data)

    @extend_schema(request=VitalsCreateSerializer, responses=VitalsSerializer)
    def create(self, request):
        patient = _patient_or_error(request.data.get("patient"))
        if not patient:
            return Response(
                {"detail": "Patient not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        allowed, _, _ = can_access_patient(request.user, patient, "full_record")
        if not allowed:
            return _deny()
        serializer = VitalsWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        encounter = None
        if request.data.get("encounter"):
            encounter = Encounter.objects.filter(pk=request.data["encounter"], patient=patient).first()
        vitals = Vitals.objects.create(
            patient=patient,
            encounter=encounter,
            recorded_by=request.user,
            **serializer.validated_data,
        )
        record_audit(
            actor=request.user,
            action=AuditLog.Action.RECORD_VITALS,
            patient=patient,
            hospital=staff_hospital(request.user),
            description="Recorded vitals",
            request=request,
            resource_type="vitals",
            resource_id=vitals.id,
        )
        return Response(VitalsSerializer(vitals).data, status=status.HTTP_201_CREATED)

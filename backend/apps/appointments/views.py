from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.dateparse import parse_date
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers as drf_serializers
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.appointments.models import Appointment
from apps.appointments.selectors import appointments_for, queue_for
from apps.appointments.serializers import (
    AppointmentCreateSerializer,
    AppointmentSerializer,
    AppointmentUpdateSerializer,
    GuestRequestSerializer,
    QueueEntrySerializer,
)
from apps.audit.models import AuditLog
from apps.audit.services import record_audit
from apps.common.access import can_access_patient, staff_hospital
from apps.common.permissions import IsClinicalStaff, IsStaff
from apps.notifications.models import Notification
from apps.notifications.services import notify
from apps.patients.models import PatientProfile

User = get_user_model()

ACTIVE = ["requested", "confirmed", "checked_in", "in_consultation"]


def _conflict(field="scheduled_at", message="This slot is already booked."):
    return Response(
        {"detail": "Please correct the highlighted fields.", "code": "validation_error", "fields": {field: message}},
        status=status.HTTP_400_BAD_REQUEST,
    )


def _forbidden(message="You do not have permission to do that."):
    return Response(
        {"detail": message, "code": "permission_denied", "fields": {}},
        status=status.HTTP_403_FORBIDDEN,
    )


class AppointmentViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated]
    ordering_fields = ["scheduled_at", "created_at"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Appointment.objects.none()
        return appointments_for(self.request.user)

    def get_serializer_class(self):
        return AppointmentSerializer

    def get_permissions(self):
        if self.action in {"queue", "guest_requests", "summary", "confirm", "check_in", "no_show"}:
            return [IsStaff()]
        return [IsAuthenticated()]

    def list(self, request):
        qs = self.get_queryset()
        status_param = request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)
        hospital = request.query_params.get("hospital")
        if hospital:
            qs = qs.filter(hospital_id=hospital)
        department = request.query_params.get("department")
        if department:
            qs = qs.filter(department_id=department)
        doctor = request.query_params.get("doctor")
        if doctor:
            qs = qs.filter(doctor_id=doctor)
        date = request.query_params.get("date")
        if date:
            qs = qs.filter(scheduled_at__date=date)
        if request.query_params.get("upcoming") == "true":
            qs = qs.filter(scheduled_at__gte=timezone.now()).exclude(status__in=["cancelled", "completed", "no_show"])
        if request.query_params.get("is_guest") == "true":
            qs = qs.filter(is_guest=True)
        if request.query_params.get("is_guest") == "false":
            qs = qs.filter(is_guest=False)
        qs = qs.order_by("-scheduled_at")
        page = self.paginate_queryset(qs)
        return self.get_paginated_response(AppointmentSerializer(page, many=True).data)

    def retrieve(self, request, pk=None):
        appointment = self.get_queryset().filter(pk=pk).first()
        if not appointment:
            return Response(
                {"detail": "Appointment not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(AppointmentSerializer(appointment).data)

    @transaction.atomic
    def create(self, request):
        serializer = AppointmentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = request.user
        patient = None
        if user.role == "patient":
            patient = getattr(user, "patient_profile", None)
            if not patient:
                return Response(
                    {"detail": "No patient profile is linked to this account.", "code": "not_found", "fields": {}},
                    status=status.HTTP_404_NOT_FOUND,
                )
            if data.get("patient") and str(data["patient"]) != str(patient.id):
                return _forbidden("You can only book appointments for yourself.")
        else:
            patient = PatientProfile.objects.select_related("user").filter(pk=data.get("patient")).first()
            if not patient:
                return Response(
                    {"detail": "Choose a patient.", "code": "validation_error", "fields": {"patient": "This field is required."}},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if user.role != "super_admin":
                allowed, _, _ = can_access_patient(user, patient, "appointments")
                if not allowed:
                    return _forbidden("You do not have a care relationship or consent for this patient.")
        appointment = Appointment(
            patient=patient,
            doctor=data["doctor"],
            hospital=data["hospital"],
            department=data["department"],
            scheduled_at=data["scheduled_at"],
            duration_minutes=data["duration_minutes"],
            status=Appointment.Status.CONFIRMED,
            reason=data.get("reason", ""),
            notes=data.get("notes", ""),
            booked_by=user,
        )
        try:
            appointment.save()
        except IntegrityError:
            return _conflict()
        record_audit(
            actor=user,
            action=AuditLog.Action.APPOINTMENT_CREATE,
            patient=patient,
            hospital=appointment.hospital,
            description=f"Booked appointment with Dr {appointment.doctor.full_name}",
            request=request,
            resource_type="appointment",
            resource_id=appointment.id,
        )
        notify(
            appointment.doctor,
            "New appointment booked",
            f"{patient.user.full_name} ({patient.unified_id}) is booked for {appointment.scheduled_at:%d %b, %H:%M}.",
            type=Notification.Type.APPOINTMENT,
            link="/doctor/queue",
        )
        notify(
            patient.user,
            "Appointment confirmed",
            f"{appointment.department.name if appointment.department else 'Consultation'} with Dr {appointment.doctor.full_name} at {appointment.hospital.name} on {appointment.scheduled_at:%d %b %Y, %H:%M}.",
            type=Notification.Type.APPOINTMENT,
            link="/appointments",
        )
        return Response(AppointmentSerializer(appointment).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, pk=None):
        appointment = self.get_queryset().filter(pk=pk).first()
        if not appointment:
            return Response(
                {"detail": "Appointment not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if request.user.role == "patient":
            return _forbidden("Use reschedule or cancel for your own appointment.")
        serializer = AppointmentUpdateSerializer(
            data=request.data, context={"current_status": appointment.status}
        )
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if "doctor" in data:
            doctor = User.objects.filter(pk=data["doctor"], role="doctor", is_active=True).first()
            if not doctor or not getattr(doctor, "staff_profile", None):
                return Response(
                    {"detail": "Choose an active doctor.", "code": "validation_error", "fields": {"doctor": "Invalid doctor."}},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if doctor.staff_profile.hospital_id != appointment.hospital_id:
                return Response(
                    {"detail": "That doctor is at another hospital.", "code": "validation_error", "fields": {"doctor": "Invalid doctor."}},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            appointment.doctor = doctor
        if "scheduled_at" in data:
            clash = Appointment.objects.filter(
                doctor=appointment.doctor,
                scheduled_at=data["scheduled_at"],
                status__in=ACTIVE,
            ).exclude(pk=appointment.pk).exists()
            if clash:
                return _conflict()
            appointment.scheduled_at = data["scheduled_at"]
        for field in ("notes", "reason"):
            if field in data:
                setattr(appointment, field, data[field])
        if "status" in data:
            appointment.status = data["status"]
            if data["status"] == "cancelled":
                appointment.cancelled_at = timezone.now()
                appointment.cancellation_reason = data.get("cancellation_reason", "Cancelled by care team")
        try:
            appointment.save()
        except IntegrityError:
            return _conflict()
        record_audit(
            actor=request.user,
            action=AuditLog.Action.APPOINTMENT_UPDATE,
            patient=appointment.patient,
            hospital=appointment.hospital,
            description=f"Updated appointment to {appointment.get_status_display().lower()}",
            request=request,
            resource_type="appointment",
            resource_id=appointment.id,
        )
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        appointment = self.get_queryset().filter(pk=pk).first()
        if not appointment:
            return Response(
                {"detail": "Appointment not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if request.user.role == "patient" and appointment.patient.user_id != request.user.id:
            return _forbidden()
        if appointment.status in {"completed", "cancelled", "no_show"}:
            return Response(
                {"detail": "This appointment can no longer be cancelled.", "code": "validation_error", "fields": {}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        reason = (request.data.get("reason") or "Cancelled by patient").strip()[:300]
        appointment.status = Appointment.Status.CANCELLED
        appointment.cancelled_at = timezone.now()
        appointment.cancellation_reason = reason
        appointment.save(update_fields=["status", "cancelled_at", "cancellation_reason", "updated_at"])
        record_audit(
            actor=request.user,
            action=AuditLog.Action.APPOINTMENT_CANCEL,
            patient=appointment.patient,
            hospital=appointment.hospital,
            description=f"Cancelled appointment: {reason}",
            request=request,
            resource_type="appointment",
            resource_id=appointment.id,
        )
        if request.user.role == "patient" and appointment.doctor:
            notify(
                appointment.doctor,
                "Appointment cancelled",
                f"{appointment.patient.user.full_name} cancelled the {appointment.scheduled_at:%d %b, %H:%M} appointment.",
                type=Notification.Type.APPOINTMENT,
            )
        if appointment.patient and request.user.role != "patient":
            notify(
                appointment.patient.user,
                "Appointment cancelled",
                f"Your appointment on {appointment.scheduled_at:%d %b %Y, %H:%M} was cancelled. Reason: {reason}",
                type=Notification.Type.APPOINTMENT,
                link="/appointments",
            )
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=True, methods=["post"])
    def reschedule(self, request, pk=None):
        appointment = self.get_queryset().filter(pk=pk).first()
        if not appointment:
            return Response(
                {"detail": "Appointment not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if request.user.role == "patient" and appointment.patient.user_id != request.user.id:
            return _forbidden()
        if appointment.status not in {"requested", "confirmed"}:
            return Response(
                {"detail": "Only requested or confirmed appointments can be rescheduled.", "code": "validation_error", "fields": {}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = AppointmentUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_time = serializer.validated_data.get("scheduled_at")
        if not new_time:
            return Response(
                {"detail": "Choose a new time.", "code": "validation_error", "fields": {"scheduled_at": "This field is required."}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if Appointment.objects.filter(
            doctor=appointment.doctor, scheduled_at=new_time, status__in=ACTIVE
        ).exclude(pk=appointment.pk).exists():
            return _conflict()
        previous = appointment.scheduled_at
        appointment.scheduled_at = new_time
        appointment.status = Appointment.Status.CONFIRMED
        try:
            appointment.save(update_fields=["scheduled_at", "status", "updated_at"])
        except IntegrityError:
            return _conflict()
        record_audit(
            actor=request.user,
            action=AuditLog.Action.APPOINTMENT_UPDATE,
            patient=appointment.patient,
            hospital=appointment.hospital,
            description=f"Rescheduled from {previous:%d %b %H:%M} to {new_time:%d %b %H:%M}",
            request=request,
            resource_type="appointment",
            resource_id=appointment.id,
        )
        if appointment.patient:
            notify(
                appointment.patient.user,
                "Appointment rescheduled",
                f"Your appointment is now {new_time:%d %b %Y, %H:%M} with Dr {appointment.doctor.full_name}.",
                type=Notification.Type.APPOINTMENT,
                link="/appointments",
            )
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=True, methods=["post"], url_path="check-in")
    def check_in(self, request, pk=None):
        appointment = self.get_queryset().filter(pk=pk).first()
        if not appointment:
            return Response(
                {"detail": "Appointment not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if appointment.status not in {"requested", "confirmed"}:
            return Response(
                {"detail": "Only confirmed appointments can be checked in.", "code": "validation_error", "fields": {}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        appointment.status = Appointment.Status.CHECKED_IN
        appointment.checked_in_at = timezone.now()
        appointment.assign_token()
        appointment.save(update_fields=["status", "checked_in_at", "token_number", "updated_at"])
        record_audit(
            actor=request.user,
            action=AuditLog.Action.CHECK_IN,
            patient=appointment.patient,
            hospital=appointment.hospital,
            description=f"Checked in patient — token {appointment.token_number}",
            request=request,
            resource_type="appointment",
            resource_id=appointment.id,
        )
        if appointment.patient:
            notify(
                appointment.patient.user,
                f"Checked in — token {appointment.token_number}",
                f"You are checked in at {appointment.hospital.name}. Please wait for your token to be called.",
                type=Notification.Type.APPOINTMENT,
                link="/appointments",
            )
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        appointment = self.get_queryset().filter(pk=pk).first()
        if not appointment:
            return Response(
                {"detail": "Appointment not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if request.user.role not in {"doctor", "nurse", "hospital_admin", "super_admin"}:
            return _forbidden("Only the care team can start a consultation.")
        if appointment.doctor_id != request.user.id and request.user.role == "doctor":
            return _forbidden("This appointment belongs to another doctor.")
        if appointment.status not in {"confirmed", "checked_in"}:
            return Response(
                {"detail": "This appointment cannot be started.", "code": "validation_error", "fields": {}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        appointment.status = Appointment.Status.IN_CONSULTATION
        appointment.save(update_fields=["status", "updated_at"])
        record_audit(
            actor=request.user,
            action=AuditLog.Action.APPOINTMENT_UPDATE,
            patient=appointment.patient,
            hospital=appointment.hospital,
            description="Started consultation",
            request=request,
            resource_type="appointment",
            resource_id=appointment.id,
        )
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        appointment = self.get_queryset().filter(pk=pk).first()
        if not appointment:
            return Response(
                {"detail": "Appointment not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        if request.user.role not in {"doctor", "nurse", "hospital_admin", "super_admin"}:
            return _forbidden("Only the care team can complete a consultation.")
        appointment.status = Appointment.Status.COMPLETED
        appointment.save(update_fields=["status", "updated_at"])
        record_audit(
            actor=request.user,
            action=AuditLog.Action.APPOINTMENT_UPDATE,
            patient=appointment.patient,
            hospital=appointment.hospital,
            description="Completed consultation",
            request=request,
            resource_type="appointment",
            resource_id=appointment.id,
        )
        if appointment.patient:
            notify(
                appointment.patient.user,
                "Consultation completed",
                f"Your visit with Dr {appointment.doctor.full_name} is complete. Records and prescriptions are in your timeline.",
                type=Notification.Type.APPOINTMENT,
                link="/records",
            )
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=True, methods=["post"], url_path="no-show")
    def no_show(self, request, pk=None):
        appointment = self.get_queryset().filter(pk=pk).first()
        if not appointment:
            return Response(
                {"detail": "Appointment not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        appointment.status = Appointment.Status.NO_SHOW
        appointment.save(update_fields=["status", "updated_at"])
        record_audit(
            actor=request.user,
            action=AuditLog.Action.APPOINTMENT_UPDATE,
            patient=appointment.patient,
            hospital=appointment.hospital,
            description="Marked no-show",
            request=request,
            resource_type="appointment",
            resource_id=appointment.id,
        )
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=True, methods=["post"])
    def confirm(self, request, pk=None):
        appointment = self.get_queryset().filter(pk=pk).first()
        if not appointment:
            return Response(
                {"detail": "Appointment not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        appointment.status = Appointment.Status.CONFIRMED
        appointment.save(update_fields=["status", "updated_at"])
        record_audit(
            actor=request.user,
            action=AuditLog.Action.APPOINTMENT_UPDATE,
            patient=appointment.patient,
            hospital=appointment.hospital,
            description="Confirmed appointment",
            request=request,
            resource_type="appointment",
            resource_id=appointment.id,
        )
        return Response(AppointmentSerializer(appointment).data)

    @action(detail=False, methods=["get"])
    def queue(self, request):
        date = parse_date(request.query_params.get("date", "")) or timezone.localdate()
        hospital = request.query_params.get("hospital") or (
            str(request.user.hospital.id) if request.user.hospital else None
        )
        department = request.query_params.get("department")
        qs = queue_for(request.user, hospital, department, date)
        data = QueueEntrySerializer(qs, many=True).data
        return Response(
            {
                "date": date.isoformat(),
                "count": len(data),
                "checked_in": sum(1 for row in data if row["status"] == "checked_in"),
                "in_consultation": sum(1 for row in data if row["status"] == "in_consultation"),
                "results": data,
            }
        )

    @action(detail=False, methods=["get"], url_path="guest-requests")
    def guest_requests(self, request):
        qs = self.get_queryset().filter(is_guest=True).order_by("-created_at")
        status_param = request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)
        page = self.paginate_queryset(qs)
        return self.get_paginated_response(AppointmentSerializer(page, many=True).data)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        today = timezone.localdate()
        qs = self.get_queryset().filter(scheduled_at__date=today)
        if request.user.role == "doctor":
            qs = qs.filter(doctor=request.user)
        return Response(
            {
                "date": today.isoformat(),
                "today_total": qs.exclude(status="cancelled").count(),
                "checked_in": qs.filter(status="checked_in").count(),
                "in_consultation": qs.filter(status="in_consultation").count(),
                "completed": qs.filter(status="completed").count(),
                "upcoming": qs.filter(status="confirmed", scheduled_at__gte=timezone.now()).count(),
            }
        )


class GuestRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"
    serializer_class = GuestRequestSerializer

    @extend_schema(
        tags=["appointments"],
        request=GuestRequestSerializer,
        responses={
            201: inline_serializer(
                name="GuestRequestResponse",
                fields={
                    "detail": drf_serializers.CharField(),
                    "request_id": drf_serializers.UUIDField(),
                    "scheduled_at": drf_serializers.DateTimeField(),
                },
            )
        },
    )
    def post(self, request):
        serializer = GuestRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        appointment = Appointment(
            patient=None,
            doctor=data["doctor_obj"],
            hospital=data["hospital_obj"],
            department=data["department_obj"],
            scheduled_at=data["scheduled_at"],
            status=Appointment.Status.REQUESTED,
            reason=data.get("reason", ""),
            is_guest=True,
            guest_name=data["name"].strip(),
            guest_phone=data["phone"].strip(),
            guest_email=data.get("email", ""),
        )
        try:
            appointment.save()
        except IntegrityError:
            return _conflict()
        record_audit(
            action=AuditLog.Action.GUEST_REQUEST,
            hospital=appointment.hospital,
            description=f"Guest appointment request from {appointment.guest_name}",
            request=request,
            resource_type="appointment",
            resource_id=appointment.id,
            metadata={"phone": appointment.guest_phone},
        )
        admins = User.objects.filter(
            role="hospital_admin", staff_profile_record__hospital=appointment.hospital, is_active=True
        )
        for admin in admins:
            notify(
                admin,
                "New guest appointment request",
                f"{appointment.guest_name} requested {appointment.scheduled_at:%d %b, %H:%M}"
                f"{' in ' + appointment.department.name if appointment.department else ''}.",
                type=Notification.Type.APPOINTMENT,
                link="/admin/guest-requests",
            )
        return Response(
            {
                "detail": "Request received. The hospital will call you to confirm.",
                "request_id": str(appointment.id),
                "scheduled_at": appointment.scheduled_at,
            },
            status=status.HTTP_201_CREATED,
        )

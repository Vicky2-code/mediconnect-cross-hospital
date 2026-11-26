from drf_spectacular.utils import extend_schema, inline_serializer
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import serializers as drf_serializers
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.appointments.models import Appointment
from apps.common.access import staff_hospital
from apps.common.permissions import IsAdminStaff, IsSuperAdmin
from apps.hospitals.models import Department, Hospital, StaffProfile
from apps.hospitals.selectors import public_departments, public_doctors, public_hospitals
from apps.hospitals.serializers import (
    AnalyticsSerializer,
    DepartmentSerializer,
    DoctorSerializer,
    HospitalDetailSerializer,
    HospitalSerializer,
    StaffListSerializer,
    StaffSerializer,
    StaffUpdateSerializer,
    StaffWriteSerializer,
)
from apps.patients.models import PatientProfile

User = get_user_model()

STAFF_DETAIL_RESPONSE = inline_serializer(
    name="StaffDetailResponse", fields={"detail": drf_serializers.CharField()}
)
STAFF_CREATE_RESPONSE = inline_serializer(
    name="StaffCreateResponse",
    fields={
        "id": drf_serializers.UUIDField(),
        "user_id": drf_serializers.UUIDField(),
        "detail": drf_serializers.CharField(),
    },
)


class HospitalViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    lookup_field = "slug"
    search_fields = ["name", "city", "address"]
    filterset_fields = ["city", "is_active"]
    ordering_fields = ["name", "beds"]

    def get_queryset(self):
        return public_hospitals()

    def get_serializer_class(self):
        return HospitalDetailSerializer if self.action == "retrieve" else HospitalSerializer


class DepartmentViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = DepartmentSerializer
    filterset_fields = ["hospital", "is_active"]
    search_fields = ["name", "code"]

    def get_queryset(self):
        return public_departments()


class DoctorViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = DoctorSerializer
    search_fields = [
        "user__first_name",
        "user__last_name",
        "designation",
        "department__name",
        "hospital__name",
        "hospital__city",
    ]
    ordering_fields = [
        "staff_profile_record__experience_years",
        "staff_profile_record__consultation_fee",
        "user__first_name",
    ]

    def get_queryset(self):
        qs = public_doctors()
        city = self.request.query_params.get("city")
        if city:
            qs = qs.filter(staff_profile_record__hospital__city__iexact=city)
        hospital = self.request.query_params.get("hospital")
        if hospital:
            qs = qs.filter(staff_profile_record__hospital_id=hospital)
        hospital_slug = self.request.query_params.get("hospital_slug")
        if hospital_slug:
            qs = qs.filter(staff_profile_record__hospital__slug=hospital_slug)
        department = self.request.query_params.get("department")
        if department:
            qs = qs.filter(staff_profile_record__department_id=department)
        available = self.request.query_params.get("is_available")
        if available is not None:
            qs = qs.filter(staff_profile_record__is_available=available.lower() == "true")
        return qs


class StaffViewSet(viewsets.ViewSet):
    permission_classes = [IsAdminStaff]
    serializer_class = StaffSerializer
    queryset = StaffProfile.objects.none()

    def _scope(self, request):
        qs = StaffProfile.objects.select_related("user", "hospital", "department")
        if request.user.role == "hospital_admin":
            qs = qs.filter(hospital=request.user.hospital)
        return qs

    @extend_schema(responses=StaffListSerializer)
    def list(self, request):
        qs = self._scope(request)
        role = request.query_params.get("role")
        if role:
            qs = qs.filter(user__role=role)
        hospital = request.query_params.get("hospital")
        if hospital:
            qs = qs.filter(hospital_id=hospital)
        search = request.query_params.get("search")
        if search:
            qs = qs.filter(
                Q(user__first_name__icontains=search)
                | Q(user__last_name__icontains=search)
                | Q(user__email__icontains=search)
                | Q(designation__icontains=search)
            )
        data = [
            {
                "id": str(profile.id),
                "user_id": str(profile.user_id),
                "full_name": profile.user.full_name,
                "email": profile.user.email,
                "phone": profile.user.phone,
                "role": profile.user.role,
                "hospital_id": str(profile.hospital_id),
                "hospital_name": profile.hospital.name,
                "department_id": str(profile.department_id) if profile.department_id else None,
                "department_name": profile.department.name if profile.department else None,
                "designation": profile.designation,
                "employee_id": profile.employee_id,
                "experience_years": profile.experience_years,
                "is_active": profile.user.is_active,
                "photo": profile.photo,
            }
            for profile in qs.order_by("user__first_name")
        ]
        return Response({"count": len(data), "results": data})

    @extend_schema(request=StaffWriteSerializer, responses={201: STAFF_CREATE_RESPONSE})
    @transaction.atomic
    def create(self, request):
        serializer = StaffWriteSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if User.objects.filter(email__iexact=data["email"]).exists():
            return Response(
                {
                    "detail": "Please correct the highlighted fields.",
                    "code": "validation_error",
                    "fields": {"email": "An account with this email already exists."},
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        user = User.objects.create_user(
            email=data["email"].lower().strip(),
            password=data.get("password") or "MediConnect@2026",
            first_name=data["first_name"],
            last_name=data.get("last_name", ""),
            phone=data.get("phone", ""),
            role=data["role"],
        )
        profile = StaffProfile.objects.create(
            user=user,
            hospital=data["hospital"],
            department=data.get("department"),
            employee_id=data.get("employee_id", ""),
            designation=data["designation"],
            license_number=data.get("license_number", ""),
            qualifications=data.get("qualifications", ""),
            experience_years=data.get("experience_years", 0),
            bio=data.get("bio", ""),
            photo=data.get("photo", ""),
            consultation_fee=data.get("consultation_fee", 0),
            languages=data.get("languages", "English, Tamil"),
        )
        return Response(
            {"id": str(profile.id), "user_id": str(user.id), "detail": "Staff account created."},
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(request=StaffUpdateSerializer, responses=STAFF_DETAIL_RESPONSE)
    def partial_update(self, request, pk=None):
        profile = self._scope(request).filter(pk=pk).first()
        if not profile:
            return Response(
                {"detail": "Staff member not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        for field in ("designation", "employee_id", "license_number", "qualifications", "bio", "photo", "languages"):
            if field in request.data:
                setattr(profile, field, request.data[field])
        for field in ("experience_years", "consultation_fee", "is_available"):
            if field in request.data:
                setattr(profile, field, request.data[field])
        if "department" in request.data:
            dept_id = request.data["department"]
            profile.department = (
                Department.objects.filter(pk=dept_id, hospital=profile.hospital).first() if dept_id else None
            )
        profile.save()
        for field in ("first_name", "last_name", "phone"):
            if field in request.data:
                setattr(profile.user, field, request.data[field])
        if "is_active" in request.data:
            profile.user.is_active = bool(request.data["is_active"])
        profile.user.save()
        return Response({"detail": "Staff member updated."})

    @extend_schema(request=None, responses=STAFF_DETAIL_RESPONSE)
    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        profile = self._scope(request).filter(pk=pk).first()
        if not profile:
            return Response(
                {"detail": "Staff member not found.", "code": "not_found", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        profile.user.is_active = False
        profile.user.save(update_fields=["is_active"])
        return Response({"detail": "Staff account deactivated."})


class AdminDepartmentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminStaff]
    serializer_class = DepartmentSerializer
    filterset_fields = ["hospital", "is_active"]
    search_fields = ["name", "code"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Department.objects.none()
        qs = Department.objects.select_related("hospital").order_by("hospital__name", "name")
        if self.request.user.role == "hospital_admin":
            qs = qs.filter(hospital=self.request.user.hospital)
        return qs

    def perform_create(self, serializer):
        hospital = serializer.validated_data.get("hospital")
        if self.request.user.role == "hospital_admin":
            hospital = self.request.user.hospital
        serializer.save(hospital=hospital)


class AdminHospitalViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = HospitalSerializer
    queryset = Hospital.objects.all().order_by("name")
    filterset_fields = ["city", "is_active"]
    search_fields = ["name", "city"]

    def perform_create(self, serializer):
        serializer.save()


class AnalyticsView(APIView):
    permission_classes = [IsAdminStaff]

    @extend_schema(responses=AnalyticsSerializer)
    def get(self, request):
        hospital = request.user.hospital
        hospitals = Hospital.objects.filter(is_active=True)
        if request.user.role == "hospital_admin":
            hospitals = hospitals.filter(id=hospital.id)

        appointments = Appointment.objects.filter(hospital__in=hospitals)
        today = timezone.localdate()
        patient_ids = (
            Appointment.objects.filter(hospital__in=hospitals).values_list("patient_id", flat=True)
        )
        from apps.clinical.models import Encounter

        encounter_patient_ids = Encounter.objects.filter(hospital__in=hospitals).values_list(
            "patient_id", flat=True
        )
        total_patients = PatientProfile.objects.filter(
            Q(id__in=patient_ids) | Q(id__in=encounter_patient_ids)
        ).distinct().count()

        status_counts = {
            row["status"]: row["count"]
            for row in appointments.values("status").annotate(count=Count("id"))
        }
        department_rows = (
            appointments.values("department__name")
            .annotate(count=Count("id"))
            .order_by("-count")[:6]
        )
        recent = appointments.select_related("patient__user", "doctor", "department").order_by("-created_at")[:8]
        series = []
        for offset in range(6, -1, -1):
            day = today - timezone.timedelta(days=offset)
            series.append(
                {
                    "date": day.isoformat(),
                    "label": day.strftime("%a"),
                    "appointments": appointments.filter(scheduled_at__date=day).count(),
                }
            )

        return Response(
            {
                "scope": "hospital" if request.user.role == "hospital_admin" else "network",
                "hospital_name": hospital.name if request.user.role == "hospital_admin" else "All hospitals",
                "total_patients": total_patients,
                "appointments_today": appointments.filter(scheduled_at__date=today)
                .exclude(status__in=["cancelled", "no_show"])
                .count(),
                "appointments_total": appointments.count(),
                "completed_this_month": appointments.filter(
                    status="completed", scheduled_at__year=today.year, scheduled_at__month=today.month
                ).count(),
                "pending_guest_requests": appointments.filter(is_guest=True, status="requested").count(),
                "doctors": StaffProfile.objects.filter(hospital__in=hospitals, user__role="doctor").count(),
                "nurses": StaffProfile.objects.filter(hospital__in=hospitals, user__role="nurse").count(),
                "departments": Department.objects.filter(hospital__in=hospitals, is_active=True).count(),
                "status_counts": status_counts,
                "department_breakdown": [
                    {"department": row["department__name"] or "Unassigned", "count": row["count"]}
                    for row in department_rows
                ],
                "weekly": series,
                "recent_appointments": [
                    {
                        "id": str(appt.id),
                        "patient": appt.patient.user.full_name if appt.patient else appt.guest_name,
                        "doctor": appt.doctor.full_name if appt.doctor else "Unassigned",
                        "department": appt.department.name if appt.department else None,
                        "scheduled_at": appt.scheduled_at,
                        "status": appt.status,
                    }
                    for appt in recent
                ],
            }
        )

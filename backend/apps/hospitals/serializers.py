from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.hospitals.models import Department, Hospital, StaffProfile

User = get_user_model()


class DepartmentSerializer(serializers.ModelSerializer):
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)

    class Meta:
        model = Department
        fields = ("id", "hospital", "hospital_name", "name", "code", "description", "floor", "phone", "is_active")
        read_only_fields = ("id", "hospital_name")


class HospitalSerializer(serializers.ModelSerializer):
    department_count = serializers.IntegerField(read_only=True, required=False)
    doctor_count = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = Hospital
        fields = (
            "id",
            "name",
            "slug",
            "city",
            "state",
            "address",
            "pincode",
            "phone",
            "emergency_phone",
            "email",
            "description",
            "beds",
            "established_year",
            "image",
            "is_active",
            "department_count",
            "doctor_count",
        )
        read_only_fields = ("id", "slug")


class HospitalDetailSerializer(HospitalSerializer):
    departments = DepartmentSerializer(many=True, read_only=True)

    class Meta(HospitalSerializer.Meta):
        fields = HospitalSerializer.Meta.fields + ("departments",)


class DoctorSerializer(serializers.ModelSerializer):
    """Public directory representation.

    The viewset returns active ``User`` rows filtered by role; their clinical
    profile lives on ``user.staff_profile``. Sourcing from the user model keeps
    the user UUID as the stable public identifier used for appointment booking.
    """

    hospital_id = serializers.UUIDField(source="staff_profile.hospital.id", read_only=True)
    hospital_name = serializers.CharField(source="staff_profile.hospital.name", read_only=True)
    hospital_city = serializers.CharField(source="staff_profile.hospital.city", read_only=True)
    department_id = serializers.UUIDField(source="staff_profile.department.id", read_only=True, allow_null=True)
    department_name = serializers.CharField(source="staff_profile.department.name", read_only=True, allow_null=True)
    specialization = serializers.CharField(source="staff_profile.designation", read_only=True)
    qualifications = serializers.CharField(source="staff_profile.qualifications", read_only=True)
    experience_years = serializers.IntegerField(source="staff_profile.experience_years", read_only=True)
    bio = serializers.CharField(source="staff_profile.bio", read_only=True)
    photo = serializers.URLField(source="staff_profile.photo", read_only=True)
    consultation_fee = serializers.DecimalField(
        source="staff_profile.consultation_fee", max_digits=8, decimal_places=2, read_only=True
    )
    languages = serializers.CharField(source="staff_profile.languages", read_only=True)
    is_available = serializers.BooleanField(source="staff_profile.is_available", read_only=True)

    class Meta:
        model = User
        fields = (
            "id",
            "full_name",
            "email",
            "phone",
            "hospital_id",
            "hospital_name",
            "hospital_city",
            "department_id",
            "department_name",
            "specialization",
            "qualifications",
            "experience_years",
            "bio",
            "photo",
            "consultation_fee",
            "languages",
            "is_available",
        )
        read_only_fields = fields


class StaffSerializer(serializers.ModelSerializer):
    """Staff directory representation used by the admin API."""

    user_id = serializers.UUIDField(source="user.id", read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    phone = serializers.CharField(source="user.phone", read_only=True)
    role = serializers.CharField(source="user.role", read_only=True)
    hospital_id = serializers.UUIDField(source="hospital.id", read_only=True)
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    department_id = serializers.UUIDField(source="department.id", read_only=True, allow_null=True)
    department_name = serializers.CharField(source="department.name", read_only=True, allow_null=True)
    is_active = serializers.BooleanField(source="user.is_active", read_only=True)

    class Meta:
        model = StaffProfile
        fields = (
            "id",
            "user_id",
            "full_name",
            "email",
            "phone",
            "role",
            "hospital_id",
            "hospital_name",
            "department_id",
            "department_name",
            "designation",
            "employee_id",
            "experience_years",
            "is_active",
            "photo",
        )
        read_only_fields = fields


class StaffListSerializer(serializers.Serializer):
    count = serializers.IntegerField()
    results = StaffSerializer(many=True)


class StaffUpdateSerializer(serializers.Serializer):
    designation = serializers.CharField(max_length=120, required=False)
    employee_id = serializers.CharField(max_length=30, allow_blank=True, required=False)
    license_number = serializers.CharField(max_length=60, allow_blank=True, required=False)
    qualifications = serializers.CharField(max_length=200, allow_blank=True, required=False)
    bio = serializers.CharField(allow_blank=True, required=False)
    photo = serializers.URLField(allow_blank=True, required=False)
    languages = serializers.CharField(max_length=160, allow_blank=True, required=False)
    experience_years = serializers.IntegerField(min_value=0, max_value=60, required=False)
    consultation_fee = serializers.DecimalField(max_digits=8, decimal_places=2, required=False)
    is_available = serializers.BooleanField(required=False)
    department = serializers.UUIDField(required=False, allow_null=True)
    first_name = serializers.CharField(max_length=80, required=False)
    last_name = serializers.CharField(max_length=80, allow_blank=True, required=False)
    phone = serializers.CharField(max_length=20, allow_blank=True, required=False)
    is_active = serializers.BooleanField(required=False)


class AnalyticsDepartmentBreakdownSerializer(serializers.Serializer):
    department = serializers.CharField(allow_null=True)
    count = serializers.IntegerField()


class AnalyticsWeeklyPointSerializer(serializers.Serializer):
    date = serializers.DateField()
    label = serializers.CharField()
    appointments = serializers.IntegerField()


class AnalyticsRecentAppointmentSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    patient = serializers.CharField()
    doctor = serializers.CharField()
    department = serializers.CharField(allow_null=True)
    scheduled_at = serializers.DateTimeField()
    status = serializers.CharField()


class AnalyticsSerializer(serializers.Serializer):
    scope = serializers.CharField()
    hospital_name = serializers.CharField()
    total_patients = serializers.IntegerField()
    appointments_today = serializers.IntegerField()
    appointments_total = serializers.IntegerField()
    completed_this_month = serializers.IntegerField()
    pending_guest_requests = serializers.IntegerField()
    doctors = serializers.IntegerField()
    nurses = serializers.IntegerField()
    departments = serializers.IntegerField()
    status_counts = serializers.DictField(child=serializers.IntegerField())
    department_breakdown = AnalyticsDepartmentBreakdownSerializer(many=True)
    weekly = AnalyticsWeeklyPointSerializer(many=True)
    recent_appointments = AnalyticsRecentAppointmentSerializer(many=True)


class StaffWriteSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=10, required=False)
    first_name = serializers.CharField(max_length=80)
    last_name = serializers.CharField(max_length=80, allow_blank=True)
    phone = serializers.CharField(max_length=20, allow_blank=True)
    role = serializers.ChoiceField(choices=["doctor", "nurse", "hospital_admin"])
    hospital = serializers.PrimaryKeyRelatedField(queryset=Hospital.objects.all(), required=False)
    department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(), required=False, allow_null=True
    )
    employee_id = serializers.CharField(max_length=30, allow_blank=True, required=False)
    designation = serializers.CharField(max_length=120)
    license_number = serializers.CharField(max_length=60, allow_blank=True, required=False)
    qualifications = serializers.CharField(max_length=200, allow_blank=True, required=False)
    experience_years = serializers.IntegerField(min_value=0, max_value=60, required=False)
    bio = serializers.CharField(allow_blank=True, required=False)
    photo = serializers.URLField(allow_blank=True, required=False)
    consultation_fee = serializers.DecimalField(max_digits=8, decimal_places=2, required=False)
    languages = serializers.CharField(max_length=160, required=False)

    def validate(self, attrs):
        request = self.context["request"]
        if request.user.role == "hospital_admin":
            attrs["hospital"] = request.user.hospital
        if not attrs.get("hospital"):
            raise serializers.ValidationError({"hospital": "A hospital is required."})
        if attrs.get("department") and attrs["department"].hospital_id != attrs["hospital"].id:
            raise serializers.ValidationError({"department": "That department is at another hospital."})
        return attrs

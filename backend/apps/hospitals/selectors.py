from django.contrib.auth import get_user_model
from django.db.models import Count, Q

from apps.hospitals.models import Department, Hospital, StaffProfile

User = get_user_model()


def public_hospitals():
    return (
        Hospital.objects.filter(is_active=True)
        .annotate(
            department_count=Count("departments", filter=Q(departments__is_active=True), distinct=True),
            doctor_count=Count(
                "staff", filter=Q(staff__user__role="doctor", staff__user__is_active=True), distinct=True
            ),
        )
        .order_by("name")
    )


def public_departments():
    return Department.objects.filter(is_active=True, hospital__is_active=True).select_related("hospital")


def public_doctors():
    return (
        User.objects.filter(
            role=User.Role.DOCTOR,
            is_active=True,
            staff_profile_record__isnull=False,
            staff_profile_record__is_available=True,
            staff_profile_record__hospital__is_active=True,
        )
        .select_related("staff_profile_record", "staff_profile_record__hospital", "staff_profile_record__department")
        .order_by("first_name", "last_name")
    )


def doctors_for_hospital(hospital):
    return public_doctors().filter(staff_profile_record__hospital=hospital)


def staff_for_hospital(hospital):
    return StaffProfile.objects.filter(hospital=hospital).select_related("user", "department")

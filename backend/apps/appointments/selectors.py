from django.db.models import Q

from apps.common.access import staff_hospital
from apps.appointments.models import Appointment


def appointments_for(user):
    qs = Appointment.objects.select_related(
        "patient__user", "doctor", "hospital", "department", "booked_by"
    )
    if user.role == "patient":
        profile = getattr(user, "patient_profile", None)
        return qs.filter(patient=profile) if profile else qs.none()
    if user.role == "doctor":
        return qs.filter(Q(doctor=user) | Q(hospital=staff_hospital(user))).distinct()
    if user.role == "nurse":
        return qs.filter(hospital=staff_hospital(user))
    if user.role == "hospital_admin":
        return qs.filter(hospital=user.hospital)
    if user.role == "super_admin":
        return qs
    return qs.none()


def queue_for(user, hospital_id=None, department_id=None, date=None):
    qs = appointments_for(user).filter(
        status__in=[
            Appointment.Status.CONFIRMED,
            Appointment.Status.CHECKED_IN,
            Appointment.Status.IN_CONSULTATION,
        ]
    )
    if date:
        qs = qs.filter(scheduled_at__date=date)
    if hospital_id:
        qs = qs.filter(hospital_id=hospital_id)
    if department_id:
        qs = qs.filter(department_id=department_id)
    if user.role == "doctor":
        qs = qs.filter(doctor=user)
    return qs.order_by("scheduled_at")

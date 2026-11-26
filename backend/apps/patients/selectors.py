from django.db.models import Q
from django.utils import timezone

from apps.common.access import active_consent, staff_hospital
from apps.patients.models import PatientProfile


def patient_for_user(user):
    return getattr(user, "patient_profile", None)


def scoped_patients(user):
    """Patients a staff member may discover, based on care relationship or consent."""
    qs = PatientProfile.objects.select_related("user")
    if user.role == "super_admin":
        return qs
    hospital = staff_hospital(user)
    if not hospital:
        return PatientProfile.objects.none()
    now = timezone.now()
    return qs.filter(
        Q(appointments__hospital=hospital)
        | Q(encounters__hospital=hospital)
        | Q(consents__granted_to_hospital=hospital, consents__status="active", consents__expires_at__gt=now)
        | Q(consents__granted_to_user=user, consents__status="active", consents__expires_at__gt=now)
    ).distinct()


def search_patients(user, query):
    qs = scoped_patients(user)
    if query:
        qs = qs.filter(
            Q(unified_id__icontains=query)
            | Q(user__first_name__icontains=query)
            | Q(user__last_name__icontains=query)
            | Q(user__email__icontains=query)
            | Q(phone__icontains=query)
        )
    return qs.order_by("user__first_name", "user__last_name")


def patient_has_active_consent(patient, user, scope="full_record"):
    return active_consent(patient, user, scope) is not None

from django.db.models import Q

from apps.common.access import staff_hospital
from apps.clinical.models import Encounter, LabReport, Prescription, Vitals


def encounters_for(user):
    qs = Encounter.objects.select_related("patient__user", "doctor", "hospital", "department")
    if user.role == "patient":
        profile = getattr(user, "patient_profile", None)
        return qs.filter(patient=profile) if profile else qs.none()
    if user.role == "doctor":
        hospital = staff_hospital(user)
        return qs.filter(Q(doctor=user) | Q(hospital=hospital))
    if user.role == "nurse":
        return qs.filter(hospital=staff_hospital(user))
    if user.role == "hospital_admin":
        return qs.filter(hospital=user.hospital)
    if user.role == "super_admin":
        return qs
    return qs.none()


def prescriptions_for(user):
    qs = Prescription.objects.select_related("patient__user", "doctor", "hospital")
    if user.role == "patient":
        profile = getattr(user, "patient_profile", None)
        return qs.filter(patient=profile) if profile else qs.none()
    if user.role == "doctor":
        return qs.filter(Q(doctor=user) | Q(hospital=staff_hospital(user)))
    if user.role == "nurse":
        return qs.filter(hospital=staff_hospital(user))
    if user.role == "hospital_admin":
        return qs.filter(hospital=user.hospital)
    if user.role == "super_admin":
        return qs
    return qs.none()


def lab_reports_for(user):
    qs = LabReport.objects.select_related("patient__user", "hospital", "uploaded_by")
    if user.role == "patient":
        profile = getattr(user, "patient_profile", None)
        return qs.filter(patient=profile) if profile else qs.none()
    if user.role == "doctor":
        return qs.filter(Q(hospital=staff_hospital(user)) | Q(patient__appointments__doctor=user)).distinct()
    if user.role == "nurse":
        return qs.filter(hospital=staff_hospital(user))
    if user.role == "hospital_admin":
        return qs.filter(hospital=user.hospital)
    if user.role == "super_admin":
        return qs
    return qs.none()


def vitals_for(user):
    qs = Vitals.objects.select_related("patient__user", "recorded_by", "encounter")
    if user.role == "patient":
        profile = getattr(user, "patient_profile", None)
        return qs.filter(patient=profile) if profile else qs.none()
    if user.role in {"doctor", "nurse"}:
        hospital = staff_hospital(user)
        return qs.filter(
            Q(patient__encounters__hospital=hospital) | Q(encounter__hospital=hospital)
        ).distinct()
    if user.role == "hospital_admin":
        return qs.filter(patient__encounters__hospital=user.hospital).distinct()
    if user.role == "super_admin":
        return qs
    return qs.none()

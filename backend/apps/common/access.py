from django.utils import timezone

from apps.consents.models import Consent

SCOPE_FIELDS = {
    "full_record": ("full_record",),
    "encounters": ("encounters", "full_record"),
    "prescriptions": ("prescriptions", "full_record"),
    "lab_reports": ("lab_reports", "full_record"),
    "appointments": ("appointments", "full_record"),
}


def staff_hospital(user):
    profile = getattr(user, "staff_profile", None)
    return getattr(profile, "hospital", None) if profile else None


def active_consent(patient, user, scope="full_record"):
    """Return an active consent row granting ``user`` access to ``scope``."""
    if not user or not user.is_authenticated:
        return None
    now = timezone.now()
    hospital = staff_hospital(user)
    qs = Consent.objects.filter(
        patient=patient,
        status=Consent.Status.ACTIVE,
        valid_from__lte=now,
    ).filter(expires_at__gt=now)
    grants = qs.filter(granted_to_user=user)
    if hospital:
        grants = grants | qs.filter(granted_to_hospital=hospital)
    allowed_scopes = SCOPE_FIELDS.get(scope, (scope,))
    for consent in grants.distinct():
        if consent.scope in allowed_scopes:
            return consent
    return None


def has_hospital_relationship(patient, user):
    """True when the patient has care activity at the staff member's hospital."""
    hospital = staff_hospital(user)
    if hospital is None:
        return False
    from apps.clinical.models import Encounter

    # A booked appointment is a scheduling record, not a care relationship. Only a
    # completed/clinical encounter at the staff member's hospital grants record access
    # without consent; revocation must therefore block a cross-hospital clinician.
    return Encounter.objects.filter(patient=patient, hospital=hospital).exists()


def can_access_patient(user, patient, scope="full_record"):
    """Central object-level access decision.

    Returns ``(allowed, reason, consent)``. Reasons are safe to show to the user
    and are recorded in the audit trail when access is denied.
    """
    role = getattr(user, "role", None)
    if role == "patient":
        allowed = patient.user_id == user.id
        return allowed, "self" if allowed else "not_your_record", None
    if role == "super_admin":
        return True, "super_admin", None
    if role not in {"doctor", "nurse", "hospital_admin"}:
        return False, "role_not_permitted", None

    consent = active_consent(patient, user, scope)
    if consent:
        return True, "consent", consent

    if has_hospital_relationship(patient, user):
        return True, "hospital_care_team", None

    return False, "no_consent_or_care_relationship", None

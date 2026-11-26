from django.utils import timezone

from apps.consents.models import Consent


def revoke_consent(consent, by_user):
    consent.status = Consent.Status.REVOKED
    consent.revoked_at = timezone.now()
    consent.save(update_fields=["status", "revoked_at", "updated_at"])
    return consent


def create_emergency_consent(*, patient, doctor, hospital, reason):
    consent = Consent.objects.create(
        patient=patient,
        granted_to_user=doctor,
        granted_to_hospital=None,
        granted_by=doctor,
        scope=Consent.Scope.FULL_RECORD,
        status=Consent.Status.ACTIVE,
        valid_from=timezone.now(),
        expires_at=timezone.now() + timezone.timedelta(hours=12),
        reason=reason,
        is_emergency=True,
    )
    return consent

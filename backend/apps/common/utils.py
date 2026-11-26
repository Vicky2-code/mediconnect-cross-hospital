import secrets
import string

UNIFIED_ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def generate_unified_id() -> str:
    """Return a unique-looking MC-XXXXXXXX identifier."""
    from apps.patients.models import PatientProfile

    for _ in range(20):
        suffix = "".join(secrets.choice(UNIFIED_ID_ALPHABET) for _ in range(8))
        candidate = f"MC-{suffix}"
        if not PatientProfile.objects.filter(unified_id=candidate).exists():
            return candidate
    raise RuntimeError("Unable to allocate a unified patient ID")


def client_ip(request) -> str | None:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def user_agent(request) -> str:
    return request.META.get("HTTP_USER_AGENT", "")[:400]

import logging

from apps.common.utils import client_ip, user_agent

logger = logging.getLogger(__name__)


def record_audit(
    *,
    action,
    actor=None,
    patient=None,
    hospital=None,
    resource_type="",
    resource_id="",
    description="",
    request=None,
    metadata=None,
    is_emergency=False,
):
    from apps.audit.models import AuditLog

    try:
        return AuditLog.objects.create(
            action=action,
            actor=actor if getattr(actor, "is_authenticated", False) else None,
            actor_role=getattr(actor, "role", "") or "",
            patient=patient,
            hospital=hospital,
            resource_type=resource_type,
            resource_id=str(resource_id) if resource_id else "",
            description=description[:300],
            ip_address=client_ip(request) if request else None,
            user_agent=user_agent(request) if request else "",
            metadata=metadata or {},
            is_emergency=is_emergency,
        )
    except Exception:  # auditing must never break a clinical workflow
        logger.exception("Failed to write audit log for action=%s", action)
        return None

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.audit.models import AuditLog
from apps.audit.serializers import AuditLogSerializer
from apps.audit.services import record_audit
from rest_framework.permissions import IsAuthenticated


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AuditLogSerializer
    # The queryset below is role-scoped, so any authenticated user may read only
    # the entries they are entitled to (patients see their own record's access log).
    permission_classes = [IsAuthenticated]
    filterset_fields = ["action", "hospital", "is_emergency", "patient"]
    ordering_fields = ["created_at"]
    search_fields = ["description", "actor__first_name", "actor__last_name", "patient__unified_id"]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return AuditLog.objects.none()
        user = self.request.user
        qs = AuditLog.objects.select_related("actor", "patient__user", "hospital")
        if user.role == "patient":
            patient = getattr(user, "patient_profile", None)
            if not patient:
                return AuditLog.objects.none()
            return qs.filter(Q(patient=patient) | Q(actor=user))
        if user.role == "hospital_admin":
            return qs.filter(hospital=user.hospital)
        if user.role == "super_admin":
            return qs
        return qs.filter(actor=user)

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        if request.user.role in {"hospital_admin", "super_admin"}:
            record_audit(
                actor=request.user,
                action=AuditLog.Action.VIEW_AUDIT,
                hospital=request.user.hospital,
                description="Viewed audit log",
                request=request,
            )
        return response

    @action(detail=False, methods=["get"])
    def summary(self, request):
        qs = self.get_queryset()
        since = timezone.now() - timezone.timedelta(days=30)
        recent = qs.filter(created_at__gte=since)
        by_action = list(
            recent.values("action").annotate(count=Count("id")).order_by("-count")[:8]
        )
        return Response(
            {
                "total": qs.count(),
                "last_30_days": recent.count(),
                "emergency_accesses": qs.filter(is_emergency=True).count(),
                "denied_attempts": qs.filter(action=AuditLog.Action.ACCESS_DENIED).count(),
                "by_action": by_action,
            }
        )

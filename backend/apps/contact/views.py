from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from apps.audit.models import AuditLog
from apps.audit.services import record_audit
from apps.common.permissions import IsAdminStaff
from apps.contact.models import ContactMessage
from apps.contact.serializers import ContactMessageSerializer
from apps.hospitals.models import Hospital
from apps.notifications.models import Notification
from apps.notifications.services import notify


class ContactMessageViewSet(viewsets.GenericViewSet):
    serializer_class = ContactMessageSerializer

    def get_permissions(self):
        if self.action == "create":
            return [AllowAny()]
        return [IsAdminStaff()]

    def get_throttles(self):
        if self.action == "create":
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def get_throttle_scope(self):
        return "auth" if self.action == "create" else None

    def get_queryset(self):
        qs = ContactMessage.objects.select_related("hospital")
        user = self.request.user
        if user.is_authenticated and user.role == "hospital_admin":
            return qs.filter(hospital=user.hospital)
        return qs

    def create(self, request):
        serializer = ContactMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        hospital = None
        if serializer.validated_data.get("hospital"):
            hospital = Hospital.objects.filter(pk=serializer.validated_data["hospital"].pk).first()
        message = serializer.save(hospital=hospital)
        record_audit(
            action=AuditLog.Action.GUEST_REQUEST,
            hospital=hospital,
            description=f"Contact message: {message.subject}",
            request=request,
            resource_type="contact_message",
            resource_id=message.id,
        )
        from django.contrib.auth import get_user_model

        User = get_user_model()
        admins = User.objects.filter(role="hospital_admin", is_active=True)
        if hospital:
            admins = admins.filter(staff_profile_record__hospital=hospital)
        for admin in admins[:5]:
            notify(
                admin,
                "New website enquiry",
                f"{message.name}: {message.subject}",
                type=Notification.Type.SYSTEM,
                link="/admin/messages",
            )
        return Response(
            {"detail": "Thank you. Our patient relations team will respond within one working day."},
            status=201,
        )

    def list(self, request):
        qs = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(qs)
        return self.get_paginated_response(ContactMessageSerializer(page, many=True).data)

    def retrieve(self, request, pk=None):
        message = self.get_queryset().filter(pk=pk).first()
        if not message:
            return Response(
                {"detail": "Message not found.", "code": "not_found", "fields": {}},
                status=404,
            )
        return Response(ContactMessageSerializer(message).data)

    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        message = self.get_queryset().filter(pk=pk).first()
        if not message:
            return Response(
                {"detail": "Message not found.", "code": "not_found", "fields": {}},
                status=404,
            )
        message.status = ContactMessage.Status.RESOLVED
        message.handled_by = request.user
        message.save(update_fields=["status", "handled_by", "updated_at"])
        return Response(ContactMessageSerializer(message).data)

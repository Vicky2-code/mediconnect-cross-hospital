from django.contrib import admin

from apps.consents.models import Consent


@admin.register(Consent)
class ConsentAdmin(admin.ModelAdmin):
    list_display = ("patient", "target_name", "scope", "status", "is_emergency", "expires_at")
    list_filter = ("status", "scope", "is_emergency")
    search_fields = ("patient__unified_id", "patient__user__first_name", "patient__user__last_name")
    raw_id_fields = ("patient", "granted_to_user", "granted_to_hospital", "granted_by")

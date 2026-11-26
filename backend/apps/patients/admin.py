from django.contrib import admin

from apps.patients.models import PatientProfile


@admin.register(PatientProfile)
class PatientProfileAdmin(admin.ModelAdmin):
    list_display = ("unified_id", "user", "city", "blood_group")
    search_fields = ("unified_id", "user__first_name", "user__last_name", "user__email", "phone")
    list_filter = ("blood_group", "gender", "city")
    raw_id_fields = ("user",)

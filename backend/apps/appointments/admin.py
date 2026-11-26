from django.contrib import admin

from apps.appointments.models import Appointment


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ("patient_name", "doctor", "hospital", "scheduled_at", "status", "token_number", "is_guest")
    list_filter = ("hospital", "status", "is_guest")
    search_fields = ("patient__unified_id", "patient__user__first_name", "guest_name", "guest_phone")
    raw_id_fields = ("patient", "doctor", "booked_by", "rescheduled_from")
    date_hierarchy = "scheduled_at"

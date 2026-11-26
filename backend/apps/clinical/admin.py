from django.contrib import admin

from apps.clinical.models import (
    Diagnosis,
    Encounter,
    LabReport,
    Prescription,
    PrescriptionItem,
    Vaccination,
    Vitals,
)


class DiagnosisInline(admin.TabularInline):
    model = Diagnosis
    extra = 0


class PrescriptionItemInline(admin.TabularInline):
    model = PrescriptionItem
    extra = 0


@admin.register(Encounter)
class EncounterAdmin(admin.ModelAdmin):
    list_display = ("patient", "doctor", "hospital", "encounter_type", "status", "started_at")
    list_filter = ("hospital", "encounter_type", "status")
    search_fields = ("patient__unified_id", "patient__user__first_name", "patient__user__last_name")
    raw_id_fields = ("patient", "doctor", "appointment")
    inlines = [DiagnosisInline]


@admin.register(Prescription)
class PrescriptionAdmin(admin.ModelAdmin):
    list_display = ("patient", "doctor", "hospital", "issued_at")
    search_fields = ("patient__unified_id", "doctor__first_name", "doctor__last_name")
    raw_id_fields = ("patient", "doctor", "encounter")
    inlines = [PrescriptionItemInline]


@admin.register(LabReport)
class LabReportAdmin(admin.ModelAdmin):
    list_display = ("title", "patient", "hospital", "test_type", "report_date", "status")
    list_filter = ("hospital", "status", "test_type")
    search_fields = ("title", "patient__unified_id")
    raw_id_fields = ("patient", "uploaded_by", "encounter")


@admin.register(Vitals)
class VitalsAdmin(admin.ModelAdmin):
    list_display = ("patient", "recorded_at", "pulse_bpm", "spo2", "recorded_by")
    raw_id_fields = ("patient", "recorded_by", "encounter")


@admin.register(Vaccination)
class VaccinationAdmin(admin.ModelAdmin):
    list_display = ("name", "patient", "dose_number", "administered_on", "hospital")
    search_fields = ("name", "patient__unified_id")
    raw_id_fields = ("patient", "created_by")

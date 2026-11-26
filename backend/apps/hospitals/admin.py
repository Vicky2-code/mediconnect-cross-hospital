from django.contrib import admin

from apps.hospitals.models import Department, Hospital, StaffProfile


class DepartmentInline(admin.TabularInline):
    model = Department
    extra = 0


@admin.register(Hospital)
class HospitalAdmin(admin.ModelAdmin):
    list_display = ("name", "city", "beds", "is_active")
    list_filter = ("city", "is_active")
    search_fields = ("name", "city")
    prepopulated_fields = {"slug": ("name",)}
    inlines = [DepartmentInline]


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ("name", "hospital", "code", "is_active")
    list_filter = ("hospital", "is_active")
    search_fields = ("name", "code")


@admin.register(StaffProfile)
class StaffProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "hospital", "designation", "is_available")
    list_filter = ("hospital", "user__role", "is_available")
    search_fields = ("user__first_name", "user__last_name", "user__email", "license_number")

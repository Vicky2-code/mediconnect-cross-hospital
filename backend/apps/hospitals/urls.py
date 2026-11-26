from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.hospitals.views import (
    AdminDepartmentViewSet,
    AdminHospitalViewSet,
    AnalyticsView,
    DepartmentViewSet,
    DoctorViewSet,
    HospitalViewSet,
    StaffViewSet,
)

router = DefaultRouter()
router.register("hospitals", HospitalViewSet, basename="hospital")
router.register("departments", DepartmentViewSet, basename="department")
router.register("doctors", DoctorViewSet, basename="doctor")
router.register("admin/staff", StaffViewSet, basename="admin-staff")
router.register("admin/departments", AdminDepartmentViewSet, basename="admin-department")
router.register("admin/hospitals", AdminHospitalViewSet, basename="admin-hospital")

urlpatterns = [
    path("admin/analytics/", AnalyticsView.as_view(), name="admin-analytics"),
    path("", include(router.urls)),
]

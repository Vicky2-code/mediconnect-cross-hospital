from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.appointments.views import AppointmentViewSet, GuestRequestView

router = DefaultRouter()
router.register("appointments", AppointmentViewSet, basename="appointment")

urlpatterns = [
    path("appointments/guest/", GuestRequestView.as_view(), name="guest-request"),
    path("", include(router.urls)),
]

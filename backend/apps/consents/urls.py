from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.consents.views import ConsentViewSet, EmergencyAccessView

router = DefaultRouter()
router.register("consents", ConsentViewSet, basename="consent")

urlpatterns = [
    path("emergency-access/", EmergencyAccessView.as_view(), name="emergency-access"),
    path("", include(router.urls)),
]

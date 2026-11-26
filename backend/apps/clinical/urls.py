from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.clinical.views import EncounterViewSet, LabReportViewSet, PrescriptionViewSet, VitalsViewSet

router = DefaultRouter()
router.register("encounters", EncounterViewSet, basename="encounter")
router.register("prescriptions", PrescriptionViewSet, basename="prescription")
router.register("lab-reports", LabReportViewSet, basename="lab-report")
router.register("vitals", VitalsViewSet, basename="vitals")

urlpatterns = [path("", include(router.urls))]

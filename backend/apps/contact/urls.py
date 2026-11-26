from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.contact.views import ContactMessageViewSet

router = DefaultRouter()
router.register("contact", ContactMessageViewSet, basename="contact")
router.register("admin/messages", ContactMessageViewSet, basename="admin-message")

urlpatterns = [path("", include(router.urls))]

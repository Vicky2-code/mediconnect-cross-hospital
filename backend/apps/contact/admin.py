from django.contrib import admin

from apps.contact.models import ContactMessage


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ("subject", "name", "hospital", "status", "created_at")
    list_filter = ("status", "hospital")
    search_fields = ("name", "email", "subject", "message")

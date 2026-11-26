from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.appointments.models import Appointment
from apps.notifications.models import Notification
from apps.notifications.services import notify


class Command(BaseCommand):
    help = "Create 24-hour reminders for upcoming confirmed appointments."

    def add_arguments(self, parser):
        parser.add_argument("--hours", type=int, default=24)

    def handle(self, *args, **options):
        now = timezone.now()
        until = now + timezone.timedelta(hours=options["hours"])
        appointments = Appointment.objects.filter(
            status=Appointment.Status.CONFIRMED,
            scheduled_at__gte=now,
            scheduled_at__lte=until,
            patient__isnull=False,
        ).select_related("patient__user", "doctor", "hospital", "department")
        created = 0
        for appointment in appointments:
            already = Notification.objects.filter(
                user=appointment.patient.user,
                type=Notification.Type.APPOINTMENT,
                metadata__appointment_id=str(appointment.id),
                title__startswith="Reminder",
            ).exists()
            if already:
                continue
            notify(
                appointment.patient.user,
                "Reminder: appointment tomorrow",
                f"{appointment.department.name if appointment.department else 'Consultation'} with Dr "
                f"{appointment.doctor.full_name} at {appointment.hospital.name} on "
                f"{appointment.scheduled_at:%d %b, %H:%M}.",
                type=Notification.Type.APPOINTMENT,
                link="/appointments",
                metadata={"appointment_id": str(appointment.id)},
            )
            created += 1
        self.stdout.write(self.style.SUCCESS(f"Created {created} appointment reminders."))

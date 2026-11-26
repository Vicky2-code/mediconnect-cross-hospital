from apps.notifications.models import Notification


def notify(user, title, message, *, type=Notification.Type.SYSTEM, link="", metadata=None):
    return Notification.objects.create(
        user=user,
        title=title[:160],
        message=message[:500],
        type=type,
        link=link,
        metadata=metadata or {},
    )

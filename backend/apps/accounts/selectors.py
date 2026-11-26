from django.contrib.auth import get_user_model
from django.db.models import Q

User = get_user_model()


def get_user_by_email(email):
    return User.objects.filter(email__iexact=email.strip()).first()


def search_users(query, role=None):
    qs = User.objects.all()
    if role:
        qs = qs.filter(role=role)
    if query:
        qs = qs.filter(
            Q(first_name__icontains=query)
            | Q(last_name__icontains=query)
            | Q(email__icontains=query)
            | Q(phone__icontains=query)
        )
    return qs

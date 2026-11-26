from django.db import transaction
from django.utils import timezone
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import User
from apps.patients.services import create_patient_profile


@transaction.atomic
def register_patient(*, email, password, first_name, last_name, phone="", **profile_data):
    user = User.objects.create_user(
        email=email.lower().strip(),
        password=password,
        first_name=first_name.strip(),
        last_name=last_name.strip(),
        phone=phone,
        role=User.Role.PATIENT,
    )
    profile = create_patient_profile(user=user, **profile_data)
    return user, profile


def issue_tokens(user):
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


def mark_login(user):
    user.last_login = timezone.now()
    user.save(update_fields=["last_login"])

import base64
import io

import qrcode

from apps.common.utils import generate_unified_id
from apps.patients.models import PatientProfile


def create_patient_profile(user, **data):
    allowed = {
        "date_of_birth",
        "gender",
        "blood_group",
        "phone",
        "address",
        "city",
        "state",
        "pincode",
        "emergency_contact_name",
        "emergency_contact_phone",
        "allergies",
        "chronic_conditions",
        "current_medications",
        "height_cm",
        "weight_kg",
        "photo",
        "preferred_language",
    }
    payload = {key: value for key, value in data.items() if key in allowed and value is not None}
    payload.setdefault("phone", user.phone)
    profile = PatientProfile.objects.create(
        user=user,
        unified_id=generate_unified_id(),
        **payload,
    )
    from apps.notifications.models import Notification
    from apps.notifications.services import notify

    notify(
        user,
        "Your unified patient ID is ready",
        f"Use {profile.unified_id} at any MediConnect hospital. Your QR code is available in Records.",
        type=Notification.Type.SYSTEM,
        link="/records",
    )
    return profile


def qr_data_uri(profile):
    image = qrcode.make(profile.unified_id)
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def qr_png_bytes(profile):
    image = qrcode.make(profile.unified_id)
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()

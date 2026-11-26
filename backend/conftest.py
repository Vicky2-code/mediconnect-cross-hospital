import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APIClient

from apps.clinical.models import Encounter
from apps.hospitals.models import Department, Hospital, StaffProfile
from apps.patients.models import PatientProfile

User = get_user_model()
PASSWORD = "Test@12345!"


@pytest.fixture(autouse=True)
def fast_passwords(settings):
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def network(db):
    h1 = Hospital.objects.create(
        name="Kaveri Test Hospital",
        slug="kaveri-test",
        city="Chennai",
        address="1 Test Road",
        pincode="600001",
        phone="+91 44 4000 1000",
        emergency_phone="+91 44 4000 1999",
        email="test@kaveri.in",
        beds=120,
    )
    h2 = Hospital.objects.create(
        name="Vaigai Test Hospital",
        slug="vaigai-test",
        city="Madurai",
        address="2 Test Road",
        pincode="625001",
        phone="+91 452 4000 1000",
        emergency_phone="+91 452 4000 1999",
        email="test@vaigai.in",
        beds=90,
    )
    d1 = Department.objects.create(hospital=h1, name="Cardiology", code="CARD")
    d2 = Department.objects.create(hospital=h1, name="General Medicine", code="GENM")
    d3 = Department.objects.create(hospital=h2, name="Cardiology", code="CARD")

    def staff(email, role, hospital, department, first, last):
        user = User.objects.create_user(
            email=email,
            password=PASSWORD,
            first_name=first,
            last_name=last,
            role=role,
            phone="+91 98400 00000",
        )
        StaffProfile.objects.create(
            user=user,
            hospital=hospital,
            department=department,
            designation="Consultant" if role == "doctor" else "Staff Nurse",
            license_number="TN-12345",
            consultation_fee=500,
        )
        return user

    doctor1 = staff("doctor1@test.in", "doctor", h1, d1, "Arjun", "Patel")
    doctor2 = staff("doctor2@test.in", "doctor", h2, d3, "Meera", "Krishnan")
    nurse1 = staff("nurse1@test.in", "nurse", h1, d2, "Kavitha", "Murugan")
    admin1 = staff("admin1@test.in", "hospital_admin", h1, d1, "Rukmini", "Iyer")
    admin2 = staff("admin2@test.in", "hospital_admin", h2, d3, "Sundar", "Pillai")
    super_admin = User.objects.create_user(
        email="super@test.in",
        password=PASSWORD,
        first_name="Nandhini",
        last_name="Vasudevan",
        role="super_admin",
    )

    patient_user = User.objects.create_user(
        email="patient1@test.in",
        password=PASSWORD,
        first_name="Ananya",
        last_name="Raman",
        role="patient",
        phone="+91 98410 11111",
    )
    patient = PatientProfile.objects.create(
        user=patient_user,
        unified_id="MC-TEST1234",
        date_of_birth=timezone.localdate().replace(year=1991),
        gender="female",
        blood_group="O+",
        phone="+91 98410 11111",
        city="Chennai",
    )
    other_user = User.objects.create_user(
        email="patient2@test.in",
        password=PASSWORD,
        first_name="Ravi",
        last_name="Shankar",
        role="patient",
    )
    other = PatientProfile.objects.create(
        user=other_user,
        unified_id="MC-TEST5678",
        date_of_birth=timezone.localdate().replace(year=1985),
        gender="male",
        blood_group="B+",
        phone="+91 98410 22222",
        city="Chennai",
    )
    Encounter.objects.create(
        patient=patient,
        doctor=doctor1,
        hospital=h1,
        department=d1,
        chief_complaint="Annual review",
        status="closed",
    )
    return {
        "h1": h1,
        "h2": h2,
        "d1": d1,
        "d2": d2,
        "d3": d3,
        "doctor1": doctor1,
        "doctor2": doctor2,
        "nurse1": nurse1,
        "admin1": admin1,
        "admin2": admin2,
        "super": super_admin,
        "patient": patient,
        "patient_user": patient_user,
        "other": other,
        "other_user": other_user,
    }


def auth(client, user):
    from rest_framework_simplejwt.tokens import RefreshToken

    token = RefreshToken.for_user(user)
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token.access_token}")
    return client


@pytest.fixture
def as_patient(network):
    client = APIClient()
    auth(client, network["patient_user"])
    return client


@pytest.fixture
def as_doctor1(network):
    client = APIClient()
    auth(client, network["doctor1"])
    return client


@pytest.fixture
def as_doctor2(network):
    client = APIClient()
    auth(client, network["doctor2"])
    return client


@pytest.fixture
def as_nurse(network):
    client = APIClient()
    auth(client, network["nurse1"])
    return client


@pytest.fixture
def as_admin(network):
    client = APIClient()
    auth(client, network["admin1"])
    return client


@pytest.fixture
def as_super(network):
    client = APIClient()
    auth(client, network["super"])
    return client


@pytest.fixture
def encounter(network):
    return Encounter.objects.create(
        patient=network["patient"],
        doctor=network["doctor1"],
        hospital=network["h1"],
        department=network["d1"],
        chief_complaint="Chest tightness",
        status="open",
    )

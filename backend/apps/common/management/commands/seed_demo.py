"""Seed the MediConnect demo network with realistic Tamil Nadu data."""
import io
import random
from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.contrib.auth.hashers import make_password
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

from apps.accounts.models import User
from apps.appointments.models import Appointment
from apps.audit.models import AuditLog
from apps.audit.services import record_audit
from apps.clinical.models import (
    Diagnosis,
    Encounter,
    LabReport,
    Prescription,
    PrescriptionItem,
    Vaccination,
    Vitals,
)
from apps.common.utils import generate_unified_id
from apps.consents.models import Consent
from apps.contact.models import ContactMessage
from apps.hospitals.models import Department, Hospital, StaffProfile
from apps.notifications.models import Notification
from apps.notifications.services import notify
from apps.patients.models import PatientProfile

random.seed(20261125)

HOSPITALS = [
    {
        "name": "Kaveri Multispeciality Hospital",
        "slug": "kaveri-multispeciality-chennai",
        "city": "Chennai",
        "address": "18, Sardar Patel Road, Guindy",
        "pincode": "600032",
        "phone": "+91 44 4285 1100",
        "emergency_phone": "+91 44 4285 1199",
        "email": "care@kaverihospital.in",
        "description": (
            "A 420-bed multispeciality hospital in south Chennai, serving the Guindy, Adyar and "
            "Velachery belt with 24-hour emergency, cardiology and maternity care."
        ),
        "beds": 420,
        "established_year": 1998,
        "image": "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1600&q=80",
    },
    {
        "name": "Vaigai Central Hospital",
        "slug": "vaigai-central-madurai",
        "city": "Madurai",
        "address": "7, Bypass Road, Anna Nagar",
        "pincode": "625020",
        "phone": "+91 452 253 8800",
        "emergency_phone": "+91 452 253 8899",
        "email": "frontdesk@vaigaicentral.in",
        "description": (
            "Madurai's 300-bed referral hospital for cardiology, dialysis and trauma, with a "
            "dedicated stroke unit and a 12-bay emergency department."
        ),
        "beds": 300,
        "established_year": 2004,
        "image": "https://images.unsplash.com/photo-1538108149393-fbbd81895907?auto=format&fit=crop&w=1600&q=80",
    },
    {
        "name": "Nilgiri Care Hospital",
        "slug": "nilgiri-care-coimbatore",
        "city": "Coimbatore",
        "address": "42, Avinashi Road, Peelamedu",
        "pincode": "641004",
        "phone": "+91 422 257 3300",
        "emergency_phone": "+91 422 257 3399",
        "email": "hello@nilgiricare.in",
        "description": (
            "A 220-bed hospital in Peelamedu focused on orthopaedics, paediatrics and women's "
            "health, with a rehabilitation centre and day-surgery unit."
        ),
        "beds": 220,
        "established_year": 2011,
        "image": "https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=1600&q=80",
    },
]

DEPARTMENTS = [
    ("Cardiology", "CARD", "Heart failure, coronary care, arrhythmia and preventive cardiology.", "3rd floor", "1101"),
    ("General Medicine", "GENM", "Adult primary care, diabetes, hypertension and infectious disease.", "1st floor", "1102"),
    ("Orthopaedics", "ORTH", "Joint replacement, sports injury, spine and fracture care.", "2nd floor", "1103"),
    ("Paediatrics", "PAED", "Newborn care, immunisation, growth and paediatric emergencies.", "4th floor", "1104"),
    ("Obstetrics & Gynaecology", "OBGY", "Antenatal care, high-risk pregnancy and gynaecological surgery.", "5th floor", "1105"),
]

DOCTORS = [
    # Kaveri — Chennai
    ("arjun.patel@mediconnect.in", "Arjun", "Patel", "male", "Cardiology", "Senior Consultant — Interventional Cardiology", "MD, DM (Cardiology)", 18, "MDR-34129", 900, "Arjun Patel", 32),
    ("lakshmi.narayanan@mediconnect.in", "Lakshmi", "Narayanan", "female", "General Medicine", "Consultant Physician", "MBBS, MD (Internal Medicine)", 12, "MDR-40218", 650, "Lakshmi Narayanan", 44),
    ("suresh.kumar@mediconnect.in", "Suresh", "Kumar", "male", "Orthopaedics", "Consultant Orthopaedic Surgeon", "MS (Orthopaedics)", 15, "MDR-37711", 800, "Suresh Kumar", 53),
    ("priya.raghavan@mediconnect.in", "Priya", "Raghavan", "female", "Paediatrics", "Consultant Paediatrician", "MBBS, DCH", 9, "MDR-45120", 600, "Priya Raghavan", 65),
    # Vaigai — Madurai
    ("meera.krishnan@mediconnect.in", "Meera", "Krishnan", "female", "Cardiology", "Consultant Cardiologist", "MD, DM (Cardiology)", 14, "TNM-21044", 850, "Meera Krishnan", 47),
    ("karthik.subramanian@mediconnect.in", "Karthik", "Subramanian", "male", "General Medicine", "Consultant Physician & Diabetologist", "MBBS, MD, PGD (Diabetes)", 11, "TNM-33208", 700, "Karthik Subramanian", 12),
    ("revathi.selvam@mediconnect.in", "Revathi", "Selvam", "female", "Obstetrics & Gynaecology", "Senior Consultant — Obstetrics", "MS (Obstetrics & Gynaecology)", 17, "TNM-28803", 900, "Revathi Selvam", 26),
    ("vignesh.raman@mediconnect.in", "Vignesh", "Raman", "male", "Orthopaedics", "Consultant Spine Surgeon", "MS (Orthopaedics), Fellowship (Spine)", 10, "TNM-36771", 750, "Vignesh Raman", 59),
    # Nilgiri — Coimbatore
    ("anitha.joseph@mediconnect.in", "Anitha", "Joseph", "female", "Paediatrics", "Consultant Paediatrician & Neonatologist", "MBBS, MD (Paediatrics)", 13, "TNC-19023", 650, "Anitha Joseph", 45),
    ("rajesh.menon@mediconnect.in", "Rajesh", "Menon", "male", "Orthopaedics", "Consultant Joint Replacement Surgeon", "MS (Orthopaedics)", 20, "TNC-15440", 950, "Rajesh Menon", 41),
    ("divya.balasubramanian@mediconnect.in", "Divya", "Balasubramanian", "female", "General Medicine", "Consultant Physician", "MBBS, MD (General Medicine)", 8, "TNC-42991", 550, "Divya Balasubramanian", 24),
    ("hari.prasad@mediconnect.in", "Hari", "Prasad", "male", "Cardiology", "Consultant Cardiologist", "MD, DM (Cardiology)", 12, "TNC-30118", 800, "Hari Prasad", 61),
]

NURSES = [
    ("nurse.kaveri@mediconnect.in", "Kavitha", "Murugan", "female", "Chennai", "Senior Staff Nurse — Cardiology", 8),
    ("nurse.kaveri2@mediconnect.in", "Deepa", "Sekar", "female", "Chennai", "Staff Nurse — General Medicine", 5),
    ("nurse.vaigai@mediconnect.in", "Saranya", "Prakash", "female", "Madurai", "Senior Staff Nurse — Emergency", 10),
    ("nurse.vaigai2@mediconnect.in", "Bhavani", "Ravi", "female", "Madurai", "Staff Nurse — Obstetrics", 6),
    ("nurse.nilgiri@mediconnect.in", "Nandhini", "Kumar", "female", "Coimbatore", "Staff Nurse — Paediatrics", 7),
    ("nurse.nilgiri2@mediconnect.in", "Shalini", "Ganesh", "female", "Coimbatore", "Staff Nurse — Orthopaedics", 4),
]

PATIENT_NAMES = [
    ("Ananya", "Raman", "female", 1991, "O+", "Chennai"),
    ("Ravi", "Shankar", "male", 1978, "B+", "Chennai"),
    ("Deepa", "Venkatesan", "female", 1985, "A+", "Chennai"),
    ("Mohan", "Raj", "male", 1962, "AB+", "Chennai"),
    ("Sridevi", "Iyer", "female", 1968, "O-", "Chennai"),
    ("Karthik", "Raja", "male", 1995, "B+", "Chennai"),
    ("Fathima", "Beevi", "female", 1982, "A+", "Chennai"),
    ("Naveen", "Chandra", "male", 1999, "O+", "Chennai"),
    ("Gayathri", "Sundaram", "female", 1974, "B-", "Chennai"),
    ("Ashok", "Kumar", "male", 1958, "A+", "Chennai"),
    ("Pooja", "Nair", "female", 1993, "AB-", "Chennai"),
    ("Vikram", "Sethu", "male", 1988, "O+", "Chennai"),
    ("Meenakshi", "Devi", "female", 1955, "B+", "Madurai"),
    ("Senthil", "Murugan", "male", 1970, "O+", "Madurai"),
    ("Kalaivani", "Balan", "female", 1986, "A-", "Madurai"),
    ("Prakash", "Raj", "male", 1992, "B+", "Madurai"),
    ("Ramya", "Suresh", "female", 1997, "O+", "Madurai"),
    ("Muthu", "Vel", "male", 1965, "AB+", "Madurai"),
    ("Janani", "Krishnan", "female", 1989, "A+", "Madurai"),
    ("Arun", "Pandian", "male", 2001, "B+", "Madurai"),
    ("Saravanan", "Pillai", "male", 1976, "O-", "Madurai"),
    ("Nithya", "Sree", "female", 1994, "A+", "Madurai"),
    ("Bala", "Subramani", "male", 1983, "B-", "Coimbatore"),
    ("Chitra", "Raman", "female", 1971, "O+", "Coimbatore"),
    ("Dinesh", "Kumar", "male", 1990, "A+", "Coimbatore"),
    ("Esther", "Daniel", "female", 1980, "AB+", "Coimbatore"),
    ("Ganesh", "Moorthy", "male", 1967, "O+", "Coimbatore"),
    ("Hema", "Latha", "female", 1998, "B+", "Coimbatore"),
    ("Irfan", "Ali", "male", 1987, "A-", "Coimbatore"),
    ("Jayanthi", "Selvi", "female", 1959, "O+", "Coimbatore"),
    ("Kiran", "Bedford", "male", 2005, "B+", "Coimbatore"),
    ("Lalitha", "Pillai", "female", 1949, "AB-", "Coimbatore"),
    ("Manikandan", "R", "male", 1996, "O+", "Coimbatore"),
    ("Nandini", "Rao", "female", 1992, "A+", "Coimbatore"),
    ("Om", "Prakash", "male", 1984, "B+", "Chennai"),
    ("Preethi", "Vasan", "female", 2000, "O+", "Chennai"),
    ("Rahul", "Verma", "male", 1979, "A+", "Madurai"),
    ("Sowmya", "Bhat", "female", 1988, "B+", "Coimbatore"),
    ("Tharun", "Kumar", "male", 2003, "O-", "Madurai"),
    ("Uma", "Maheshwari", "female", 1963, "AB+", "Chennai"),
]

MEDICINES = [
    ("Metformin 500 mg", "1 tablet", "Twice daily after meals", 30, "Oral", "Do not skip meals"),
    ("Amlodipine 5 mg", "1 tablet", "Once daily in the morning", 30, "Oral", ""),
    ("Atorvastatin 10 mg", "1 tablet", "Once daily at night", 30, "Oral", ""),
    ("Paracetamol 650 mg", "1 tablet", "Every 8 hours if fever", 5, "Oral", "Maximum 3 g per day"),
    ("Azithromycin 500 mg", "1 tablet", "Once daily", 3, "Oral", "Take before food"),
    ("Pantoprazole 40 mg", "1 tablet", "Once daily before breakfast", 14, "Oral", ""),
    ("Cetirizine 10 mg", "1 tablet", "Once daily at night", 7, "Oral", "May cause drowsiness"),
    ("Levothyroxine 50 mcg", "1 tablet", "Once daily on empty stomach", 90, "Oral", "30 minutes before breakfast"),
    ("Amoxicillin + Clavulanate 625 mg", "1 tablet", "Thrice daily", 5, "Oral", "Complete the course"),
    ("ORS sachets", "1 sachet", "After each loose stool", 3, "Oral", "Mix in 1 litre water"),
    ("Iron + Folic Acid", "1 tablet", "Once daily at night", 90, "Oral", "May darken stools"),
    ("Calcium + Vitamin D3", "1 tablet", "Once daily", 90, "Oral", ""),
    ("Salbutamol inhaler", "2 puffs", "As needed, maximum 4 times daily", 30, "Inhalation", "Rinse mouth after use"),
    ("Insulin Glargine 10 units", "10 units", "Once daily at bedtime", 30, "Subcutaneous", "Rotate injection sites"),
    ("Telmisartan 40 mg", "1 tablet", "Once daily", 30, "Oral", ""),
]

DIAGNOSES = [
    ("E11.9", "Type 2 diabetes mellitus without complications"),
    ("I10", "Essential (primary) hypertension"),
    ("J06.9", "Acute upper respiratory infection"),
    ("M54.5", "Low back pain"),
    ("K21.0", "Gastro-oesophageal reflux disease"),
    ("I25.10", "Atherosclerotic heart disease"),
    ("E78.5", "Hyperlipidaemia"),
    ("J45.20", "Mild intermittent asthma"),
    ("N39.0", "Urinary tract infection"),
    ("D50.9", "Iron deficiency anaemia"),
    ("O26.89", "Other pregnancy-related conditions"),
    ("A09", "Infectious gastroenteritis"),
    ("H52.1", "Myopia"),
    ("L40.0", "Psoriasis vulgaris"),
    ("G43.9", "Migraine"),
    ("M17.9", "Osteoarthritis of knee"),
]

LAB_TESTS = [
    ("Complete Blood Count", "Haematology"),
    ("HbA1c", "Biochemistry"),
    ("Lipid Profile", "Biochemistry"),
    ("Liver Function Test", "Biochemistry"),
    ("Renal Function Test", "Biochemistry"),
    ("Thyroid Profile", "Endocrinology"),
    ("Chest X-Ray (PA view)", "Radiology"),
    ("Ultrasound Abdomen & Pelvis", "Radiology"),
    ("ECG — 12 lead", "Cardiology"),
    ("Echocardiogram", "Cardiology"),
    ("Urine Routine & Microscopy", "Pathology"),
    ("Vitamin D Total", "Biochemistry"),
]

VACCINES = [
    ("Influenza (Quadrivalent)", 1),
    ("Tetanus Toxoid", 1),
    ("Hepatitis B", 3),
    ("HPV (Quadrivalent)", 2),
    ("COVID-19 (Covishield)", 2),
    ("Pneumococcal (PCV13)", 1),
]


def _hash(password):
    return make_password(password)


def _phone():
    return f"+91 9{random.randint(100000000, 999999999)}"


def _lab_pdf(title, patient_name, unified_id, hospital_name):
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm, topMargin=20 * mm)
    styles = getSampleStyleSheet()
    story = [
        Paragraph(f"<b>{hospital_name}</b>", styles["Title"]),
        Paragraph("Department of Laboratory Medicine", styles["Normal"]),
        Spacer(1, 10),
        Paragraph(f"<b>{title}</b>", styles["Heading2"]),
        Paragraph(f"Patient: {patient_name} ({unified_id})", styles["Normal"]),
        Paragraph(f"Reported: {timezone.localdate():%d %b %Y}", styles["Normal"]),
        Spacer(1, 12),
        Paragraph(
            "Results within reference range. This is a demonstration report generated for the "
            "MediConnect seed dataset and is not a real clinical result.",
            styles["Normal"],
        ),
        Spacer(1, 20),
        Paragraph("Dr S. Raman, MD (Pathology)", styles["Normal"]),
        Paragraph("Consultant Pathologist", styles["Normal"]),
    ]
    doc.build(story)
    return buffer.getvalue()


class Command(BaseCommand):
    help = "Seed 3 hospitals, staff, 40 patients and 6–24 months of cross-hospital history."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete seeded data first")

    @transaction.atomic
    def handle(self, *args, **options):
        if Hospital.objects.exists() and not options["reset"]:
            self.stdout.write(
                self.style.WARNING(
                    "Demo data already exists. Re-run with --reset to rebuild it."
                )
            )
            return
        if options["reset"]:
            self._reset()

        now = timezone.now()
        today = timezone.localdate()
        user_password = _hash("Demo@12345")

        hospitals = []
        for row in HOSPITALS:
            hospital = Hospital.objects.create(**row)
            hospitals.append(hospital)
            for name, code, description, floor, extension in DEPARTMENTS:
                Department.objects.create(
                    hospital=hospital,
                    name=name,
                    code=code,
                    description=description,
                    floor=floor,
                    phone=hospital.phone,
                )
        hospital_by_city = {hospital.city: hospital for hospital in hospitals}
        departments = {(dept.hospital_id, dept.name): dept for dept in Department.objects.all()}

        # --- Staff ---------------------------------------------------------
        staff_profiles = {}
        for index, row in enumerate(DOCTORS):
            (
                email,
                first,
                last,
                gender,
                department_name,
                designation,
                qualifications,
                experience,
                license_number,
                fee,
                photo_name,
                photo_num,
            ) = row
            hospital = hospitals[index // 4]
            department = departments[(hospital.id, department_name)]
            user = User.objects.create(
                email=email,
                password=user_password,
                first_name=first,
                last_name=last,
                role=User.Role.DOCTOR,
                phone=_phone(),
                is_active=True,
            )
            photo = (
                f"https://randomuser.me/api/portraits/{'women' if gender == 'female' else 'men'}/{photo_num}.jpg"
            )
            profile = StaffProfile.objects.create(
                user=user,
                hospital=hospital,
                department=department,
                employee_id=f"{hospital.slug[:3].upper()}-D{index + 1:03d}",
                designation=designation,
                license_number=license_number,
                qualifications=qualifications,
                experience_years=experience,
                bio=(
                    f"Dr {first} {last} practises {department_name.lower()} at {hospital.name}. "
                    f"{experience} years of clinical experience in Tamil Nadu."
                ),
                photo=photo,
                consultation_fee=Decimal(fee),
                languages="English, Tamil" + (", Hindi" if index % 3 == 0 else ""),
            )
            staff_profiles[email] = profile
        doctor_users = {profile.user.email: profile.user for profile in staff_profiles.values()}

        nurse_users = []
        for index, (email, first, last, gender, city, designation, experience) in enumerate(NURSES):
            hospital = hospital_by_city[city]
            dept_name = "Cardiology" if "Cardiology" in designation else (
                "Paediatrics" if "Paediatric" in designation else (
                    "Obstetrics & Gynaecology" if "Obstetric" in designation else (
                        "Orthopaedics" if "Orthopaedic" in designation else "General Medicine"
                    )
                )
            )
            user = User.objects.create(
                email=email,
                password=user_password,
                first_name=first,
                last_name=last,
                role=User.Role.NURSE,
                phone=_phone(),
            )
            StaffProfile.objects.create(
                user=user,
                hospital=hospital,
                department=departments[(hospital.id, dept_name)],
                employee_id=f"{hospital.slug[:3].upper()}-N{index + 1:03d}",
                designation=designation,
                license_number=f"TN-NUR-{20000 + index * 37}",
                qualifications="B.Sc. Nursing",
                experience_years=experience,
                photo=f"https://randomuser.me/api/portraits/women/{(index * 3) % 90 + 5}.jpg",
                languages="English, Tamil",
            )
            nurse_users.append(user)

        admin_users = []
        for index, hospital in enumerate(hospitals):
            user = User.objects.create(
                email=f"admin.{hospital.city.lower()}@mediconnect.in",
                password=_hash("Admin@12345"),
                first_name=["Rukmini", "Sundar", "Vasanthi"][index],
                last_name=["Iyer", "Pillai", "Rao"][index],
                role=User.Role.HOSPITAL_ADMIN,
                phone=_phone(),
            )
            StaffProfile.objects.create(
                user=user,
                hospital=hospital,
                designation="Hospital Administrator",
                employee_id=f"{hospital.slug[:3].upper()}-A001",
                experience_years=10 + index,
                languages="English, Tamil",
            )
            admin_users.append(user)

        super_admin = User.objects.create(
            email="super@mediconnect.in",
            password=_hash("Super@12345"),
            first_name="Nandhini",
            last_name="Vasudevan",
            role=User.Role.SUPER_ADMIN,
            phone=_phone(),
            is_staff=True,
            is_superuser=True,
        )

        # --- Patients ------------------------------------------------------
        patients = []
        for index, (first, last, gender, birth_year, blood_group, city) in enumerate(PATIENT_NAMES):
            email = (
                "ananya.raman@mediconnect.in"
                if index == 0
                else f"{first.lower()}.{last.lower().replace(' ', '')[:10]}{index}@example.com"
            )
            user = User.objects.create(
                email=email,
                password=_hash("Patient@12345") if index == 0 else user_password,
                first_name=first,
                last_name=last,
                role=User.Role.PATIENT,
                phone=_phone(),
            )
            dob = date(birth_year, random.randint(1, 12), random.randint(1, 28))
            profile = PatientProfile.objects.create(
                user=user,
                unified_id=generate_unified_id(),
                date_of_birth=dob,
                gender=gender,
                blood_group=blood_group,
                phone=user.phone,
                address=f"{random.randint(1, 120)}, {random.choice(['Gandhi Street', 'Lake View Road', 'Bharathi Nagar', 'Kamaraj Salai', 'Anna Nagar 2nd Main'])}",
                city=city,
                state="Tamil Nadu",
                pincode=random.choice(["600032", "600041", "625020", "641004", "600028", "641012"]),
                emergency_contact_name=f"{random.choice(['Raman', 'Sundar', 'Valli', 'Kumar', 'Priya'])} {last}",
                emergency_contact_phone=_phone(),
                allergies=random.choice(
                    ["", "Penicillin", "Sulfa drugs", "Dust and pollen", "None known"]
                ),
                chronic_conditions=random.choice(
                    [
                        "Type 2 diabetes since 2016",
                        "Hypertension since 2019",
                        "Asthma since childhood",
                        "Hypothyroidism",
                        "",
                    ]
                ),
                current_medications=random.choice(
                    ["Metformin 500 mg twice daily", "Amlodipine 5 mg daily", "Levothyroxine 50 mcg daily", ""]
                ),
                height_cm=Decimal(str(round(random.uniform(148, 184), 1))),
                weight_kg=Decimal(str(round(random.uniform(48, 96), 1))),
                photo=(
                    f"https://randomuser.me/api/portraits/{'women' if gender == 'female' else 'men'}/{(index * 7) % 90 + 3}.jpg"
                ),
                preferred_language=random.choice(["English", "Tamil"]),
            )
            patients.append(profile)

        ananya = patients[0]
        ananya.address = "12, Kasturba Nagar, Adyar"
        ananya.pincode = "600020"
        ananya.allergies = "Penicillin"
        ananya.chronic_conditions = "Type 2 diabetes (2017), hypertension (2020)"
        ananya.current_medications = "Metformin 500 mg twice daily; Telmisartan 40 mg daily"
        ananya.emergency_contact_name = "Raman Iyer"
        ananya.emergency_contact_phone = "+91 98410 22331"
        ananya.save()

        meera = staff_profiles["meera.krishnan@mediconnect.in"]
        arjun = staff_profiles["arjun.patel@mediconnect.in"]
        lakshmi = staff_profiles["lakshmi.narayanan@mediconnect.in"]
        rajesh = staff_profiles["rajesh.menon@mediconnect.in"]
        anitha = staff_profiles["anitha.joseph@mediconnect.in"]

        # --- Clinical history ---------------------------------------------
        used_doctor_slots = set()
        used_patient_slots = set()
        all_doctors = list(staff_profiles.values())
        audit_specs = []

        def allocate(doctor, patient, when):
            while (doctor.user_id, when) in used_doctor_slots or (patient.id, when) in used_patient_slots:
                when += timedelta(minutes=30)
            used_doctor_slots.add((doctor.user_id, when))
            used_patient_slots.add((patient.id, when))
            return when

        def make_encounter(patient, doctor, when, kind="consultation", with_lab=False, with_rx=True, admit_rx=None):
            when = allocate(doctor, patient, when)
            status = Encounter.Status.CLOSED if when < now else Encounter.Status.OPEN
            encounter = Encounter.objects.create(
                patient=patient,
                doctor=doctor.user,
                hospital=doctor.hospital,
                department=doctor.department,
                encounter_type=kind,
                chief_complaint=random.choice(
                    [
                        "Fever and body ache for three days",
                        "Episodic chest tightness on exertion",
                        "Knee pain worse on climbing stairs",
                        "Routine diabetes review",
                        "Persistent dry cough at night",
                        "Headache with neck stiffness",
                        "Antenatal check-up",
                        "Follow-up after discharge",
                    ]
                ),
                examination_notes=(
                    "Alert, oriented. BP and pulse recorded. No acute distress. "
                    "Systemic examination unremarkable except as noted."
                ),
                assessment="Stable. Continue current management and review in four weeks.",
                plan="Medication review, lifestyle counselling, labs as indicated.",
                nurse_notes="Vitals recorded at triage. Patient comfortable.",
                status=status,
                started_at=when,
                closed_at=when + timedelta(minutes=25) if status == "closed" else None,
            )
            diagnosis_pool = random.sample(DIAGNOSES, k=random.choice([1, 1, 2]))
            if admit_rx:
                diagnosis_pool = admit_rx
            for position, (code, description) in enumerate(diagnosis_pool):
                Diagnosis.objects.create(
                    encounter=encounter,
                    code=code,
                    description=description,
                    diagnosis_type="primary" if position == 0 else "secondary",
                    diagnosed_by=doctor.user,
                    diagnosed_at=when + timedelta(minutes=10),
                )
            Vitals.objects.create(
                patient=patient,
                encounter=encounter,
                recorded_by=random.choice(nurse_users),
                temperature_c=Decimal(str(round(random.uniform(36.4, 38.1), 1))),
                pulse_bpm=random.randint(62, 104),
                respiratory_rate=random.randint(14, 22),
                systolic=random.randint(106, 152),
                diastolic=random.randint(64, 96),
                spo2=random.randint(94, 100),
                weight_kg=patient.weight_kg,
                height_cm=patient.height_cm,
                pain_score=random.randint(0, 6),
                notes="Recorded at consultation",
                recorded_at=when + timedelta(minutes=5),
            )
            if with_rx:
                prescription = Prescription.objects.create(
                    patient=patient,
                    doctor=doctor.user,
                    hospital=doctor.hospital,
                    encounter=encounter,
                    issued_at=when + timedelta(minutes=20),
                    notes="Review earlier if symptoms worsen.",
                    valid_until=(when + timedelta(days=30)).date(),
                )
                for position, item in enumerate(random.sample(MEDICINES, k=random.randint(2, 4))):
                    name, dosage, frequency, duration, route, instructions = item
                    PrescriptionItem.objects.create(
                        prescription=prescription,
                        medicine_name=name,
                        dosage=dosage,
                        frequency=frequency,
                        duration_days=duration,
                        route=route,
                        instructions=instructions,
                        quantity=f"{duration} days",
                        sort_order=position,
                    )
            if with_lab:
                title, test_type = random.choice(LAB_TESTS)
                pdf = _lab_pdf(title, patient.user.full_name, patient.unified_id, doctor.hospital.name)
                report = LabReport(
                    patient=patient,
                    encounter=encounter,
                    hospital=doctor.hospital,
                    uploaded_by=doctor.user,
                    title=title,
                    test_type=test_type,
                    report_date=when.date(),
                    notes="Values reviewed by the treating consultant.",
                    status=random.choice(["ready", "reviewed"]),
                )
                report.file.save(
                    f"{patient.unified_id}-{title.lower().replace(' ', '-')}.pdf",
                    ContentFile(pdf),
                    save=False,
                )
                report.original_name = f"{title}.pdf"
                report.file_size = len(pdf)
                report.mime_type = "application/pdf"
                report.save()
            return encounter

        # Rich history for the demo patient: Kaveri + Nilgiri, not Vaigai.
        ananya_plan = [
            (hospitals[0], staff_profiles["arjun.patel@mediconnect.in"], 20, True, "consultation"),
            (hospitals[0], staff_profiles["lakshmi.narayanan@mediconnect.in"], 15, True, "follow_up"),
            (hospitals[2], staff_profiles["rajesh.menon@mediconnect.in"], 9, True, "consultation"),
            (hospitals[0], staff_profiles["arjun.patel@mediconnect.in"], 5, False, "follow_up"),
            (hospitals[2], staff_profiles["divya.balasubramanian@mediconnect.in"], 2, False, "consultation"),
        ]
        for hospital, doctor, months_ago, with_lab, kind in ananya_plan:
            when = now - timedelta(days=months_ago * 30 + random.randint(0, 12), hours=random.randint(1, 6))
            make_encounter(ananya, doctor, when, kind=kind, with_lab=with_lab, with_rx=True)

        for patient in patients[1:]:
            months_span = random.randint(6, 24)
            visit_count = random.randint(3, 7)
            for visit in range(visit_count):
                months_ago = max(0, months_span - int((months_span / visit_count) * visit))
                doctor = random.choice(all_doctors)
                when = now - timedelta(days=months_ago * 30 + random.randint(1, 25), hours=random.randint(0, 8))
                make_encounter(
                    patient,
                    doctor,
                    when,
                    kind=random.choice(["consultation", "consultation", "follow_up", "emergency"]),
                    with_lab=random.random() < 0.4,
                    with_rx=random.random() < 0.8,
                )

        # Vaccinations for a subset.
        for patient in random.sample(patients, 18):
            for vaccine_name, dose in random.sample(VACCINES, k=random.randint(1, 2)):
                when = today - timedelta(days=random.randint(30, 600))
                Vaccination.objects.create(
                    patient=patient,
                    hospital=random.choice(hospitals),
                    name=vaccine_name,
                    dose_number=dose,
                    administered_on=when,
                    administered_by=random.choice(nurse_users).full_name,
                    next_due_on=when + timedelta(days=365) if dose == 1 else None,
                    batch_number=f"BN-{random.randint(10000, 99999)}",
                    created_by=random.choice(nurse_users),
                )

        # --- Appointments --------------------------------------------------
        # Past completed appointment history for the demo patient.
        for doctor, days_ago in [
            (arjun, 160),
            (lakshmi, 75),
            (rajesh, 20),
        ]:
            when = allocate(doctor, ananya, now - timedelta(days=days_ago))
            Appointment.objects.create(
                patient=ananya,
                doctor=doctor.user,
                hospital=doctor.hospital,
                department=doctor.department,
                scheduled_at=when,
                status=Appointment.Status.COMPLETED,
                reason="Follow-up consultation",
                booked_by=ananya.user,
            )

        # Today's queue at Kaveri.
        queue_specs = [
            (patients[1], arjun, timezone.make_aware(datetime.combine(today, time(9, 30)))),
            (patients[2], lakshmi, timezone.make_aware(datetime.combine(today, time(10, 0)))),
            (ananya, arjun, timezone.make_aware(datetime.combine(today, time(11, 0)))),
            (patients[3], lakshmi, timezone.make_aware(datetime.combine(today, time(11, 30)))),
        ]
        for patient, doctor, when in queue_specs:
            if when < now - timedelta(hours=4):
                when = now + timedelta(minutes=random.randint(20, 180))
            appointment = Appointment.objects.create(
                patient=patient,
                doctor=doctor.user,
                hospital=doctor.hospital,
                department=doctor.department,
                scheduled_at=when,
                status=Appointment.Status.CONFIRMED,
                reason=random.choice(["Chest discomfort", "Diabetes review", "Knee pain", "Blood pressure review"]),
                booked_by=patient.user,
            )
            if patient in patients[1:3]:
                appointment.status = Appointment.Status.CHECKED_IN
                appointment.checked_in_at = now - timedelta(minutes=random.randint(10, 40))
                appointment.assign_token()
                appointment.save(update_fields=["status", "checked_in_at", "token_number"])

        # Doctor demo queue at Vaigai.
        for index, patient in enumerate([patients[13], patients[16], patients[18]]):
            when = now + timedelta(minutes=15 + index * 25)
            appointment = Appointment.objects.create(
                patient=patient,
                doctor=meera.user,
                hospital=meera.hospital,
                department=meera.department,
                scheduled_at=when,
                status=Appointment.Status.CHECKED_IN if index < 2 else Appointment.Status.CONFIRMED,
                reason="Cardiology review",
                booked_by=admin_users[1],
            )
            if index < 2:
                appointment.checked_in_at = now - timedelta(minutes=12 - index * 4)
                appointment.assign_token()
                appointment.save(update_fields=["checked_in_at", "token_number"])

        # Upcoming appointments for the demo patient.
        upcoming = [
            (meera, 1, 10, 30, "Cardiology review"),
            (arjun, 3, 9, 30, "Diabetes and BP review"),
            (anitha, 9, 15, 0, "Annual health check"),
        ]
        for doctor, days_ahead, hour, minute, reason in upcoming:
            when = timezone.make_aware(
                datetime.combine(today + timedelta(days=days_ahead), time(hour, minute))
            )
            Appointment.objects.create(
                patient=ananya,
                doctor=doctor.user,
                hospital=doctor.hospital,
                department=doctor.department,
                scheduled_at=when,
                status=Appointment.Status.CONFIRMED,
                reason=reason,
                booked_by=ananya.user,
            )

        # Guest requests.
        for index, (name, phone, days, hospital, dept_name) in enumerate(
            [
                ("S. Muthukumar", "+91 98400 11223", 2, hospitals[0], "Orthopaedics"),
                ("Ayesha Rahman", "+91 98840 55661", 4, hospitals[0], "General Medicine"),
                ("P. Selvaraj", "+91 97890 33445", 3, hospitals[1], "Cardiology"),
            ]
        ):
            doctor = random.choice([d for d in all_doctors if d.hospital_id == hospital.id])
            when = timezone.make_aware(
                datetime.combine(today + timedelta(days=days), time(10 + index, 15))
            )
            Appointment.objects.create(
                hospital=hospital,
                department=departments[(hospital.id, dept_name)],
                doctor=None,
                scheduled_at=when,
                status=Appointment.Status.REQUESTED,
                reason="Knee pain after a fall" if index == 0 else "General consultation",
                is_guest=True,
                guest_name=name,
                guest_phone=phone,
                guest_email=f"{name.split()[0].lower()}@example.com",
            )

        # --- Consents ------------------------------------------------------
        Consent.objects.create(
            patient=ananya,
            granted_to_user=meera.user,
            granted_by=ananya.user,
            scope=Consent.Scope.FULL_RECORD,
            status=Consent.Status.ACTIVE,
            expires_at=now + timedelta(days=30),
            reason="Cardiology follow-up across Chennai and Madurai.",
        )
        Consent.objects.create(
            patient=ananya,
            granted_to_hospital=hospitals[0],
            granted_by=ananya.user,
            scope=Consent.Scope.LAB_REPORTS,
            status=Consent.Status.ACTIVE,
            expires_at=now + timedelta(days=14),
            reason="Sharing recent labs with the Chennai care team.",
        )
        Consent.objects.create(
            patient=patients[1],
            granted_to_user=meera.user,
            granted_by=patients[1].user,
            scope=Consent.Scope.PRESCRIPTIONS,
            status=Consent.Status.REVOKED,
            expires_at=now + timedelta(days=10),
            revoked_at=now - timedelta(days=2),
            reason="Second opinion on medication.",
        )
        Consent.objects.create(
            patient=patients[2],
            granted_to_hospital=hospitals[1],
            granted_by=patients[2].user,
            scope=Consent.Scope.ENCOUNTERS,
            status=Consent.Status.EXPIRED,
            expires_at=now - timedelta(days=5),
            reason="Travel consultation.",
        )

        # --- Audit trail ---------------------------------------------------
        audit_rows = [
            (ananya.user, AuditLog.Action.GRANT_CONSENT, ananya, hospitals[1], "Granted full record consent to Dr Meera Krishnan", False, 22),
            (meera.user, AuditLog.Action.VIEW_RECORD, ananya, hospitals[1], "Viewed patient record (consent)", False, 21),
            (arjun.user, AuditLog.Action.VIEW_RECORD, ananya, hospitals[0], "Viewed patient record (care team)", False, 14),
            (arjun.user, AuditLog.Action.CREATE_PRESCRIPTION, ananya, hospitals[0], "Issued prescription with 3 medicines", False, 14),
            (ananya.user, AuditLog.Action.VIEW_TIMELINE, ananya, None, "Viewed cross-hospital timeline", False, 12),
            (super_admin, AuditLog.Action.VIEW_AUDIT, None, None, "Viewed network audit log", False, 10),
            (admin_users[0], AuditLog.Action.VIEW_AUDIT, None, hospitals[0], "Viewed hospital audit log", False, 8),
        ]
        for index in range(14):
            patient = random.choice(patients)
            doctor = random.choice(all_doctors)
            audit_rows.append(
                (
                    doctor.user,
                    random.choice(
                        [
                            AuditLog.Action.VIEW_RECORD,
                            AuditLog.Action.CREATE_ENCOUNTER,
                            AuditLog.Action.UPLOAD_LAB_REPORT,
                            AuditLog.Action.RECORD_VITALS,
                        ]
                    ),
                    patient,
                    doctor.hospital,
                    random.choice(
                        [
                            "Viewed patient record (care team)",
                            "Created consultation encounter",
                            "Uploaded lab report",
                            "Recorded vitals",
                        ]
                    ),
                    False,
                    random.randint(1, 80),
                )
            )
        audit_rows.append(
            (
                doctor_users["karthik.subramanian@mediconnect.in"],
                AuditLog.Action.ACCESS_DENIED,
                ananya,
                hospitals[1],
                "Denied patient record access: no_consent_or_care_relationship",
                False,
                6,
            )
        )
        audit_rows.append(
            (
                staff_profiles["hari.prasad@mediconnect.in"].user,
                AuditLog.Action.EMERGENCY_ACCESS,
                patients[6],
                hospitals[2],
                "Emergency break-glass access: suspected acute coronary syndrome in ED",
                True,
                4,
            )
        )
        for actor, action, patient, hospital, description, emergency, days_ago in audit_rows:
            log = record_audit(
                actor=actor,
                action=action,
                patient=patient,
                hospital=hospital,
                description=description,
                is_emergency=emergency,
                metadata={"seeded": True},
            )
            if log:
                AuditLog.objects.filter(pk=log.pk).update(
                    created_at=now - timedelta(days=days_ago, hours=random.randint(0, 20))
                )

        # --- Notifications -------------------------------------------------
        notify(
            ananya.user,
            "Your unified patient ID is ready",
            f"Use {ananya.unified_id} at any MediConnect hospital. Your QR code is in Records.",
            type=Notification.Type.SYSTEM,
            link="/records",
        )
        notify(
            ananya.user,
            "Dr Meera Krishnan can view your record",
            "Full record consent is active until next month. Revoke it any time from Consent.",
            type=Notification.Type.CONSENT,
            link="/consents",
        )
        notify(
            ananya.user,
            "Appointment confirmed",
            "Cardiology with Dr Meera Krishnan tomorrow at 10:30, Vaigai Central Hospital.",
            type=Notification.Type.APPOINTMENT,
            link="/appointments",
        )
        notify(
            meera.user,
            "A patient granted you record access",
            f"{ananya.user.full_name} ({ananya.unified_id}) shared their full record for 30 days.",
            type=Notification.Type.CONSENT,
            link="/doctor/patients",
        )
        notify(
            admin_users[0],
            "New guest appointment request",
            "S. Muthukumar requested Orthopaedics in two days.",
            type=Notification.Type.APPOINTMENT,
            link="/admin/guest-requests",
        )
        notify(
            admin_users[0],
            "Lab report uploaded",
            f"A new lab report was added for {ananya.user.full_name}.",
            type=Notification.Type.LAB,
            link="/admin",
        )

        # --- Contact messages ---------------------------------------------
        ContactMessage.objects.create(
            name="Vikram R",
            email="vikram.r@example.com",
            phone="+91 98410 77882",
            subject="Transfer of records from another hospital",
            message="My father was treated at a hospital in Trichy. Can his records be added to MediConnect?",
            hospital=hospitals[0],
        )
        ContactMessage.objects.create(
            name="S. Lakshmi",
            email="lakshmi.s@example.com",
            phone="+91 98840 12009",
            subject="Wheelchair assistance",
            message="Please confirm wheelchair assistance for a cardiology appointment next week.",
            hospital=hospitals[0],
            status=ContactMessage.Status.IN_PROGRESS,
        )
        ContactMessage.objects.create(
            name="Dr A. Rahman",
            email="a.rahman@example.com",
            subject="GP referral pathway",
            message="I refer patients from Dindigul. What is the process for a direct cardiology referral?",
            hospital=hospitals[1],
        )

        self.stdout.write(self.style.SUCCESS("MediConnect demo data seeded."))
        self.stdout.write("")
        self.stdout.write("Demo accounts (all patients use Demo@12345):")
        self.stdout.write(f"  patient  ananya.raman@mediconnect.in  Patient@12345  ({ananya.unified_id})")
        self.stdout.write("  doctor   meera.krishnan@mediconnect.in  Demo@12345  (Vaigai, consent to Ananya)")
        self.stdout.write("  nurse    nurse.kaveri@mediconnect.in  Demo@12345  (Kaveri)")
        self.stdout.write("  admin    admin.chennai@mediconnect.in  Admin@12345  (Kaveri)")
        self.stdout.write("  super    super@mediconnect.in  Super@12345")
        self.stdout.write("")
        self.stdout.write(
            f"  {Hospital.objects.count()} hospitals · {Department.objects.count()} departments · "
            f"{StaffProfile.objects.count()} staff · {PatientProfile.objects.count()} patients · "
            f"{Encounter.objects.count()} encounters · {Appointment.objects.count()} appointments · "
            f"{LabReport.objects.count()} lab reports"
        )

    def _reset(self):
        self.stdout.write("Resetting demo data…")
        for report in LabReport.all_objects.all():
            if report.file:
                report.file.delete(save=False)
        LabReport.all_objects.all().delete()
        Prescription.all_objects.all().delete()
        Encounter.all_objects.all().delete()
        Vitals.all_objects.all().delete()
        Vaccination.objects.all().delete()
        Appointment.objects.all().delete()
        Consent.objects.all().delete()
        Notification.objects.all().delete()
        AuditLog.objects.all().delete()
        ContactMessage.objects.all().delete()
        PatientProfile.objects.all().delete()
        StaffProfile.objects.all().delete()
        Department.objects.all().delete()
        Hospital.objects.all().delete()
        User.objects.filter(email__endswith="mediconnect.in").delete()
        User.objects.filter(email__endswith="@example.com").delete()
        self.stdout.write(self.style.SUCCESS("Demo data cleared."))


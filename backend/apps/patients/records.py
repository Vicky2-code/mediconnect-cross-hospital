from django.db.models import Prefetch

from apps.appointments.models import Appointment
from apps.clinical.models import Encounter, LabReport, Prescription, Vaccination
from apps.clinical.serializers import (
    EncounterSerializer,
    LabReportSerializer,
    PrescriptionSerializer,
    VaccinationSerializer,
)
from apps.patients.serializers import PatientProfileSerializer

SCOPE_SECTIONS = {
    "full_record": {"encounters", "prescriptions", "lab_reports", "vaccinations", "appointments", "vitals"},
    "encounters": {"encounters", "vitals"},
    "prescriptions": {"prescriptions"},
    "lab_reports": {"lab_reports"},
    "appointments": {"appointments"},
}


def _sections_for_scope(scope):
    return SCOPE_SECTIONS.get(scope, set())


def build_patient_record(patient, scope="full_record", viewer=None):
    allowed = _sections_for_scope(scope)
    encounters_qs = (
        Encounter.objects.filter(patient=patient)
        .select_related("doctor", "hospital", "department", "patient__user")
        .prefetch_related(
            "diagnoses",
            "vitals",
            Prefetch("prescriptions", queryset=Prescription.objects.prefetch_related("items")),
            "lab_reports",
        )
        .order_by("-started_at")
    )
    prescriptions_qs = (
        Prescription.objects.filter(patient=patient)
        .select_related("doctor", "hospital", "patient__user")
        .prefetch_related("items")
        .order_by("-issued_at")
    )
    labs_qs = (
        LabReport.objects.filter(patient=patient)
        .select_related("hospital", "uploaded_by", "patient__user")
        .order_by("-report_date")
    )
    vaccinations_qs = Vaccination.objects.filter(patient=patient).select_related("hospital")
    appointments_qs = (
        Appointment.objects.filter(patient=patient)
        .select_related("doctor", "hospital", "department", "patient__user")
        .order_by("-scheduled_at")
    )

    record = {
        "profile": PatientProfileSerializer(patient).data,
        "scope": scope,
        "allowed_sections": sorted(allowed),
    }

    if "encounters" in allowed:
        record["encounters"] = EncounterSerializer(encounters_qs, many=True).data
    if "prescriptions" in allowed:
        record["prescriptions"] = PrescriptionSerializer(prescriptions_qs, many=True).data
    if "lab_reports" in allowed:
        record["lab_reports"] = LabReportSerializer(labs_qs, many=True).data
    if "vaccinations" in allowed:
        record["vaccinations"] = VaccinationSerializer(vaccinations_qs, many=True).data
    if "appointments" in allowed:
        from apps.appointments.serializers import AppointmentSerializer

        record["appointments"] = AppointmentSerializer(appointments_qs[:50], many=True).data

    hospitals = {encounter.hospital.name for encounter in encounters_qs[:200]}
    last_encounter = encounters_qs.first()
    record["stats"] = {
        "total_encounters": encounters_qs.count(),
        "hospitals_visited": len(hospitals),
        "active_prescriptions": prescriptions_qs.count(),
        "lab_reports": labs_qs.count(),
        "last_visit": last_encounter.started_at.isoformat() if last_encounter else None,
        "last_hospital": last_encounter.hospital.name if last_encounter else None,
    }
    return record


def build_timeline(patient, scope="full_record"):
    allowed = _sections_for_scope(scope)
    events = []

    if "encounters" in allowed:
        encounters = (
            Encounter.objects.filter(patient=patient)
            .select_related("doctor", "hospital", "department")
            .prefetch_related("diagnoses")
            .order_by("-started_at")
        )
        for encounter in encounters:
            events.append(
                {
                    "id": str(encounter.id),
                    "type": "encounter",
                    "title": f"{encounter.get_encounter_type_display()} — {encounter.department.name if encounter.department else 'General medicine'}",
                    "subtitle": f"Dr {encounter.doctor.full_name}",
                    "date": encounter.started_at.isoformat(),
                    "hospital": encounter.hospital.name,
                    "clinician": encounter.doctor.full_name,
                    "status": encounter.get_status_display(),
                    "metadata": {
                        "chief_complaint": encounter.chief_complaint,
                        "diagnoses": [
                            f"{diagnosis.code} {diagnosis.description}".strip()
                            for diagnosis in encounter.diagnoses.all()
                        ],
                    },
                }
            )

    if "prescriptions" in allowed:
        prescriptions = (
            Prescription.objects.filter(patient=patient)
            .select_related("doctor", "hospital")
            .prefetch_related("items")
            .order_by("-issued_at")
        )
        for prescription in prescriptions:
            events.append(
                {
                    "id": str(prescription.id),
                    "type": "prescription",
                    "title": "Prescription issued",
                    "subtitle": f"Dr {prescription.doctor.full_name} · {prescription.items.count()} medicines",
                    "date": prescription.issued_at.isoformat(),
                    "hospital": prescription.hospital.name,
                    "clinician": prescription.doctor.full_name,
                    "status": "Issued",
                    "metadata": {
                        "medicines": [item.medicine_name for item in prescription.items.all()],
                        "download_url": f"/api/v1/prescriptions/{prescription.id}/pdf/",
                    },
                }
            )

    if "lab_reports" in allowed:
        labs = (
            LabReport.objects.filter(patient=patient)
            .select_related("hospital", "uploaded_by")
            .order_by("-report_date")
        )
        for report in labs:
            events.append(
                {
                    "id": str(report.id),
                    "type": "lab_report",
                    "title": report.title,
                    "subtitle": report.test_type,
                    "date": report.report_date.isoformat(),
                    "hospital": report.hospital.name,
                    "clinician": report.uploaded_by.full_name,
                    "status": report.get_status_display(),
                    "metadata": {
                        "download_url": f"/api/v1/lab-reports/{report.id}/download/",
                        "original_name": report.original_name,
                    },
                }
            )

    if "vaccinations" in allowed:
        for vaccination in Vaccination.objects.filter(patient=patient).select_related("hospital"):
            events.append(
                {
                    "id": str(vaccination.id),
                    "type": "vaccination",
                    "title": vaccination.name,
                    "subtitle": f"Dose {vaccination.dose_number}",
                    "date": vaccination.administered_on.isoformat(),
                    "hospital": vaccination.hospital.name,
                    "clinician": vaccination.administered_by,
                    "status": "Administered",
                    "metadata": {
                        "next_due_on": vaccination.next_due_on.isoformat() if vaccination.next_due_on else None,
                        "batch_number": vaccination.batch_number,
                    },
                }
            )

    if "appointments" in allowed:
        appointments = (
            Appointment.objects.filter(patient=patient)
            .select_related("doctor", "hospital", "department")
            .exclude(status__in=["cancelled", "no_show"])
            .order_by("-scheduled_at")[:80]
        )
        for appointment in appointments:
            events.append(
                {
                    "id": str(appointment.id),
                    "type": "appointment",
                    "title": f"Appointment — {appointment.department.name if appointment.department else 'Consultation'}",
                    "subtitle": f"Dr {appointment.doctor.full_name}" if appointment.doctor else "Care team",
                    "date": appointment.scheduled_at.isoformat(),
                    "hospital": appointment.hospital.name,
                    "clinician": appointment.doctor.full_name if appointment.doctor else None,
                    "status": appointment.get_status_display(),
                    "metadata": {"token_number": appointment.token_number},
                }
            )

    events.sort(key=lambda item: item["date"], reverse=True)
    return events

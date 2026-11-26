import io
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from PIL import Image
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from rest_framework.exceptions import ValidationError

NAVY = colors.HexColor("#003969")
BLUE = colors.HexColor("#005EB8")
PALE = colors.HexColor("#E6F0FA")
GREY = colors.HexColor("#58595B")
LINE = colors.HexColor("#D7E3EF")

ALLOWED_LAB_TYPES = {
    "pdf": "application/pdf",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
}


def validate_lab_file(upload):
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if upload.size > max_bytes:
        raise ValidationError(
            {"file": f"File must be smaller than {settings.MAX_UPLOAD_MB} MB."}
        )
    extension = Path(upload.name).suffix.lower().lstrip(".")
    if extension not in ALLOWED_LAB_TYPES:
        raise ValidationError({"file": "Upload a PDF, JPG or PNG file."})
    expected = ALLOWED_LAB_TYPES[extension]
    if upload.content_type and upload.content_type != expected:
        raise ValidationError({"file": "File content does not match its extension."})
    if expected == "application/pdf":
        header = upload.read(5)
        upload.seek(0)
        if header != b"%PDF-":
            raise ValidationError({"file": "This PDF appears to be damaged."})
    else:
        try:
            Image.open(upload).verify()
        except Exception as exc:
            raise ValidationError({"file": "This image appears to be damaged."}) from exc
        finally:
            upload.seek(0)
    return expected


def build_prescription_pdf(prescription):
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=18 * mm,
        title=f"Prescription {prescription.id}",
        author=prescription.doctor.full_name,
    )
    styles = getSampleStyleSheet()
    small = ParagraphStyle(
        "Small", parent=styles["Normal"], fontSize=8, leading=11, textColor=GREY
    )
    label = ParagraphStyle(
        "Label",
        parent=styles["Normal"],
        fontSize=7,
        leading=10,
        textColor=BLUE,
        spaceAfter=2,
    )
    body = ParagraphStyle("Body", parent=styles["Normal"], fontSize=10, leading=14, textColor=colors.black)
    h1 = ParagraphStyle(
        "H1", parent=styles["Heading1"], fontSize=18, leading=21, textColor=NAVY, spaceAfter=2
    )
    hospital = prescription.hospital
    doctor = prescription.doctor
    patient = prescription.patient

    header = Table(
        [
            [
                [
                    Paragraph(hospital.name, h1),
                    Paragraph(
                        f"{hospital.address}, {hospital.city} — {hospital.pincode}<br/>"
                        f"{hospital.phone} · {hospital.email}",
                        small,
                    ),
                ],
                [
                    Paragraph("PRESCRIPTION", ParagraphStyle(
                        "RightTitle", parent=label, fontSize=9, alignment=TA_RIGHT, textColor=NAVY
                    )),
                    Paragraph(
                        f"Issued {prescription.issued_at:%d %b %Y, %H:%M}<br/>"
                        f"Ref {str(prescription.id)[:8].upper()}",
                        ParagraphStyle("RightSmall", parent=small, alignment=TA_RIGHT),
                    ),
                ],
            ]
        ],
        colWidths=[112 * mm, 62 * mm],
    )
    header.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LINEBELOW", (0, 0), (-1, -1), 1.5, NAVY),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )

    patient_table = Table(
        [
            [
                [Paragraph("PATIENT", label), Paragraph(patient.user.full_name, body)],
                [Paragraph("UNIFIED ID", label), Paragraph(patient.unified_id, body)],
                [Paragraph("AGE / GENDER", label), Paragraph(f"{patient.age or '—'} / {patient.get_gender_display()}", body)],
                [Paragraph("DATE", label), Paragraph(timezone.localdate().strftime("%d %b %Y"), body)],
            ]
        ],
        colWidths=[62 * mm, 40 * mm, 38 * mm, 34 * mm],
    )
    patient_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), PALE),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )

    rows = [[
        Paragraph("MEDICINE", label),
        Paragraph("DOSAGE", label),
        Paragraph("FREQUENCY", label),
        Paragraph("DURATION", label),
        Paragraph("ROUTE", label),
    ]]
    for item in prescription.items.all():
        rows.append(
            [
                [
                    Paragraph(item.medicine_name, body),
                    Paragraph(item.instructions or "", small),
                ],
                Paragraph(item.dosage, body),
                Paragraph(item.frequency, body),
                Paragraph(f"{item.duration_days} days", body),
                Paragraph(item.route, body),
            ]
        )
    items_table = Table(rows, colWidths=[70 * mm, 28 * mm, 38 * mm, 22 * mm, 20 * mm], repeatRows=1)
    items_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LINEBELOW", (0, 0), (-1, -1), 0.5, LINE),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    for index in range(1, len(rows)):
        if index % 2 == 0:
            items_table.setStyle(TableStyle([("BACKGROUND", (0, index), (-1, index), colors.HexColor("#F6FAFE"))]))

    notes = Paragraph(
        prescription.notes or "Take medicines as prescribed. Return if symptoms worsen.",
        small,
    )
    signature = Table(
        [
            [
                [
                    Paragraph("NOTES", label),
                    notes,
                    Spacer(1, 6),
                    Paragraph(
                        "This prescription is generated from the MediConnect record. "
                        "It is valid only with the issuing clinician's signature.",
                        small,
                    ),
                ],
                [
                    Paragraph("PRESCRIBED BY", label),
                    Paragraph(f"Dr {doctor.full_name}", body),
                    Paragraph(
                        f"{getattr(doctor.staff_profile, 'designation', 'Clinician')}<br/>"
                        f"{getattr(doctor.staff_profile, 'license_number', '') or 'Registration on file'}",
                        small,
                    ),
                ],
            ]
        ],
        colWidths=[110 * mm, 64 * mm],
    )
    signature.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LINEABOVE", (0, 0), (-1, -1), 1, LINE),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )

    story = [
        header,
        Spacer(1, 12),
        patient_table,
        Spacer(1, 16),
        Paragraph("Medicines", ParagraphStyle("H2", parent=h1, fontSize=12, spaceAfter=6)),
        items_table,
        Spacer(1, 18),
        signature,
    ]
    doc.build(story)
    return buffer.getvalue()

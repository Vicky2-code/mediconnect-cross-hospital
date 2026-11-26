from rest_framework import serializers

from apps.clinical.models import (
    Diagnosis,
    Encounter,
    LabReport,
    Prescription,
    PrescriptionItem,
    Vaccination,
    Vitals,
)
from apps.hospitals.models import Department, Hospital


class DiagnosisSerializer(serializers.ModelSerializer):
    diagnosed_by_name = serializers.CharField(source="diagnosed_by.full_name", read_only=True)

    class Meta:
        model = Diagnosis
        fields = (
            "id",
            "code",
            "description",
            "diagnosis_type",
            "notes",
            "diagnosed_by_name",
            "diagnosed_at",
        )
        read_only_fields = ("id", "diagnosed_by_name", "diagnosed_at")


class DiagnosisWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Diagnosis
        fields = ("code", "description", "diagnosis_type", "notes")

    def validate_description(self, value):
        if not value.strip():
            raise serializers.ValidationError("A diagnosis description is required.")
        return value.strip()


class PrescriptionItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrescriptionItem
        fields = (
            "id",
            "medicine_name",
            "dosage",
            "frequency",
            "duration_days",
            "route",
            "instructions",
            "quantity",
        )
        read_only_fields = ("id",)


class PrescriptionSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.user.full_name", read_only=True)
    patient_unified_id = serializers.CharField(source="patient.unified_id", read_only=True)
    doctor_name = serializers.CharField(source="doctor.full_name", read_only=True)
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    items = PrescriptionItemSerializer(many=True, read_only=True)
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = Prescription
        fields = (
            "id",
            "patient",
            "patient_name",
            "patient_unified_id",
            "doctor",
            "doctor_name",
            "hospital",
            "hospital_name",
            "encounter",
            "issued_at",
            "notes",
            "valid_until",
            "items",
            "download_url",
        )

    def get_download_url(self, obj) -> str:
        return f"/api/v1/prescriptions/{obj.id}/pdf/"


class PrescriptionItemWriteSerializer(serializers.Serializer):
    medicine_name = serializers.CharField(max_length=160)
    dosage = serializers.CharField(max_length=80)
    frequency = serializers.CharField(max_length=80)
    duration_days = serializers.IntegerField(min_value=1, max_value=180, default=5)
    route = serializers.CharField(max_length=40, default="Oral")
    instructions = serializers.CharField(max_length=200, allow_blank=True, required=False)
    quantity = serializers.CharField(max_length=40, allow_blank=True, required=False)


class PrescriptionWriteSerializer(serializers.Serializer):
    patient = serializers.UUIDField()
    encounter = serializers.UUIDField(required=False, allow_null=True)
    notes = serializers.CharField(required=False, allow_blank=True)
    valid_until = serializers.DateField(required=False, allow_null=True)
    items = PrescriptionItemWriteSerializer(many=True, allow_empty=False)

    def validate_items(self, value):
        if len(value) > 20:
            raise serializers.ValidationError("A prescription can contain at most 20 medicines.")
        return value


class VitalsSerializer(serializers.ModelSerializer):
    recorded_by_name = serializers.CharField(source="recorded_by.full_name", read_only=True)
    bmi = serializers.FloatField(read_only=True)

    class Meta:
        model = Vitals
        fields = (
            "id",
            "patient",
            "encounter",
            "recorded_by_name",
            "temperature_c",
            "pulse_bpm",
            "respiratory_rate",
            "systolic",
            "diastolic",
            "spo2",
            "weight_kg",
            "height_cm",
            "bmi",
            "pain_score",
            "notes",
            "recorded_at",
        )
        read_only_fields = ("id", "patient", "encounter", "recorded_by_name", "bmi", "recorded_at")


class VitalsWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vitals
        fields = (
            "temperature_c",
            "pulse_bpm",
            "respiratory_rate",
            "systolic",
            "diastolic",
            "spo2",
            "weight_kg",
            "height_cm",
            "pain_score",
            "notes",
        )

    def validate(self, attrs):
        if not any(attrs.get(field) is not None for field in attrs):
            raise serializers.ValidationError("Record at least one vital sign.")
        systolic, diastolic = attrs.get("systolic"), attrs.get("diastolic")
        if systolic and diastolic and systolic <= diastolic:
            raise serializers.ValidationError({"diastolic": "Diastolic pressure must be lower than systolic."})
        spo2 = attrs.get("spo2")
        if spo2 is not None and not 50 <= spo2 <= 100:
            raise serializers.ValidationError({"spo2": "SpO2 must be between 50 and 100."})
        pain = attrs.get("pain_score")
        if pain is not None and not 0 <= pain <= 10:
            raise serializers.ValidationError({"pain_score": "Pain score must be between 0 and 10."})
        return attrs


class VitalsCreateSerializer(VitalsWriteSerializer):
    """Request shape accepted by ``VitalsViewSet.create``."""

    patient = serializers.UUIDField()
    encounter = serializers.UUIDField(required=False, allow_null=True)

    class Meta(VitalsWriteSerializer.Meta):
        fields = VitalsWriteSerializer.Meta.fields + ("patient", "encounter")


class LabReportSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.user.full_name", read_only=True)
    patient_unified_id = serializers.CharField(source="patient.unified_id", read_only=True)
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    uploaded_by_name = serializers.CharField(source="uploaded_by.full_name", read_only=True)
    download_url = serializers.SerializerMethodField()
    size_mb = serializers.SerializerMethodField()

    class Meta:
        model = LabReport
        fields = (
            "id",
            "patient",
            "patient_name",
            "patient_unified_id",
            "hospital",
            "hospital_name",
            "uploaded_by_name",
            "title",
            "test_type",
            "report_date",
            "original_name",
            "file_size",
            "size_mb",
            "mime_type",
            "status",
            "notes",
            "download_url",
            "created_at",
        )

    def get_download_url(self, obj) -> str:
        return f"/api/v1/lab-reports/{obj.id}/download/"

    def get_size_mb(self, obj) -> float:
        return round(obj.file_size / (1024 * 1024), 2)


class LabReportWriteSerializer(serializers.Serializer):
    patient = serializers.UUIDField()
    encounter = serializers.UUIDField(required=False, allow_null=True)
    title = serializers.CharField(max_length=160)
    test_type = serializers.CharField(max_length=80)
    report_date = serializers.DateField()
    notes = serializers.CharField(required=False, allow_blank=True)
    file = serializers.FileField()


class VaccinationSerializer(serializers.ModelSerializer):
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)

    class Meta:
        model = Vaccination
        fields = (
            "id",
            "patient",
            "hospital_name",
            "name",
            "dose_number",
            "administered_on",
            "administered_by",
            "next_due_on",
            "batch_number",
        )


class EncounterListSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.user.full_name", read_only=True)
    patient_unified_id = serializers.CharField(source="patient.unified_id", read_only=True)
    doctor_name = serializers.CharField(source="doctor.full_name", read_only=True)
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    diagnosis_count = serializers.IntegerField(source="diagnoses.count", read_only=True)

    class Meta:
        model = Encounter
        fields = (
            "id",
            "patient",
            "patient_name",
            "patient_unified_id",
            "doctor",
            "doctor_name",
            "hospital",
            "hospital_name",
            "department_name",
            "encounter_type",
            "chief_complaint",
            "status",
            "started_at",
            "closed_at",
            "diagnosis_count",
        )


class EncounterSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.user.full_name", read_only=True)
    patient_unified_id = serializers.CharField(source="patient.unified_id", read_only=True)
    patient_age = serializers.IntegerField(source="patient.age", read_only=True)
    doctor_name = serializers.CharField(source="doctor.full_name", read_only=True)
    hospital_name = serializers.CharField(source="hospital.name", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    diagnoses = DiagnosisSerializer(many=True, read_only=True)
    prescriptions = PrescriptionSerializer(many=True, read_only=True)
    vitals = VitalsSerializer(many=True, read_only=True)
    lab_reports = LabReportSerializer(many=True, read_only=True)

    class Meta:
        model = Encounter
        fields = (
            "id",
            "patient",
            "patient_name",
            "patient_unified_id",
            "patient_age",
            "doctor",
            "doctor_name",
            "hospital",
            "hospital_name",
            "department",
            "department_name",
            "appointment",
            "encounter_type",
            "chief_complaint",
            "examination_notes",
            "assessment",
            "plan",
            "nurse_notes",
            "status",
            "started_at",
            "closed_at",
            "diagnoses",
            "prescriptions",
            "vitals",
            "lab_reports",
        )


class EncounterCreateSerializer(serializers.Serializer):
    patient = serializers.UUIDField()
    appointment = serializers.UUIDField(required=False, allow_null=True)
    department = serializers.UUIDField(required=False, allow_null=True)
    encounter_type = serializers.ChoiceField(choices=Encounter.Type.choices, default=Encounter.Type.CONSULTATION)
    chief_complaint = serializers.CharField(allow_blank=True, required=False)
    examination_notes = serializers.CharField(allow_blank=True, required=False)
    assessment = serializers.CharField(allow_blank=True, required=False)
    plan = serializers.CharField(allow_blank=True, required=False)
    nurse_notes = serializers.CharField(allow_blank=True, required=False)

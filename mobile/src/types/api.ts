export type Role = "patient" | "doctor" | "nurse" | "hospital_admin" | "super_admin";

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: Role;
  phone: string;
  hospital_name: string | null;
  patient_id: string | null;
  last_login: string | null;
  date_joined: string;
}

export interface AuthResponse {
  user: User;
  access: string;
  refresh: string;
}

export interface RefreshResponse {
  access: string;
  refresh: string;
}

export interface Paginated<T> {
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Hospital {
  id: string;
  name: string;
  slug: string;
  city: string;
  state: string;
  address: string;
  pincode: string;
  phone: string;
  emergency_phone: string;
  email: string;
  description: string;
  beds: number;
  established_year: number | null;
  image: string;
  is_active: boolean;
  department_count?: number;
  doctor_count?: number;
}

export interface Doctor {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  hospital_id: string;
  hospital_name: string;
  hospital_city: string;
  department_id: string;
  department_name: string;
  specialization: string;
  qualifications: string;
  experience_years: number;
  bio: string;
  photo: string;
  consultation_fee: string;
  languages: string;
  is_available: boolean;
}

export interface PatientProfile {
  id: string;
  unified_id: string;
  full_name: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  date_of_birth: string | null;
  age: number | null;
  gender: string;
  gender_display: string;
  blood_group: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  allergies: string;
  chronic_conditions: string;
  current_medications: string;
  height_cm: string | null;
  weight_kg: string | null;
  photo: string;
  preferred_language: string;
  qr_code: string;
  created_at: string;
}

export type PatientProfileUpdate = Partial<
  Pick<
    PatientProfile,
    | "phone"
    | "date_of_birth"
    | "gender"
    | "blood_group"
    | "address"
    | "city"
    | "state"
    | "pincode"
    | "emergency_contact_name"
    | "emergency_contact_phone"
    | "allergies"
    | "chronic_conditions"
    | "current_medications"
    | "height_cm"
    | "weight_kg"
    | "preferred_language"
  >
>;

export interface PatientSummary {
  id: string;
  unified_id: string;
  full_name: string;
  age: number | null;
  gender: string;
  gender_display: string;
  blood_group: string;
  phone: string;
  city: string;
  photo: string;
  last_visit: string | null;
  hospital_name: string | null;
}

export type ConsentScope =
  | "full_record"
  | "encounters"
  | "prescriptions"
  | "lab_reports"
  | "appointments";

export interface Consent {
  id: string;
  patient: string;
  patient_name: string;
  patient_unified_id: string;
  target_name: string;
  target_type: "doctor" | "hospital";
  scope: ConsentScope;
  scope_display: string;
  status: "active" | "revoked" | "expired";
  is_expired: boolean;
  valid_from: string;
  expires_at: string;
  reason: string;
  is_emergency: boolean;
  granted_by_name: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface ConsentCreatePayload {
  target_type: "doctor" | "hospital";
  doctor?: string;
  hospital?: string;
  scope: ConsentScope;
  expires_at: string;
  reason?: string;
}

export interface ActiveConsentResponse {
  has_consent: boolean;
  consent: Consent | null;
}

export interface EmergencyAccessResult {
  consent: Consent;
  expires_in_hours: number;
}

export type AppointmentStatus =
  | "requested"
  | "confirmed"
  | "checked_in"
  | "in_consultation"
  | "completed"
  | "cancelled"
  | "no_show";

export interface Appointment {
  id: string;
  patient: string | null;
  patient_name: string;
  patient_unified_id: string | null;
  patient_phone: string | null;
  doctor: string | null;
  doctor_name: string;
  doctor_photo: string;
  doctor_specialty: string;
  hospital: string;
  hospital_name: string;
  department: string | null;
  department_name: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: AppointmentStatus;
  status_display: string;
  reason: string;
  notes: string;
  token_number: string;
  checked_in_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string;
  is_guest: boolean;
  guest_name: string;
  guest_phone: string;
  guest_email: string;
  created_at: string;
  wait_minutes?: number | null;
}

export interface AppointmentListParams {
  status?: AppointmentStatus;
  hospital?: string;
  department?: string;
  doctor?: string;
  date?: string;
  upcoming?: boolean;
}

export interface QueueResponse {
  date: string;
  count: number;
  checked_in: number;
  in_consultation: number;
  results: Appointment[];
}

export interface AppointmentSummary {
  date: string;
  today_total: number;
  checked_in: number;
  in_consultation: number;
  completed: number;
  upcoming: number;
}

export interface Analytics {
  scope: "hospital" | "network";
  hospital_name: string;
  total_patients: number;
  appointments_today: number;
  appointments_total: number;
  completed_this_month: number;
  pending_guest_requests: number;
  doctors: number;
  nurses: number;
  departments: number;
  status_counts: Record<string, number>;
  department_breakdown: { department: string; count: number }[];
  weekly: { date: string; label: string; appointments: number }[];
  recent_appointments: {
    id: string;
    patient: string;
    doctor: string;
    department: string | null;
    scheduled_at: string;
    status: string;
  }[];
}

export interface Diagnosis {
  id: string;
  code: string;
  description: string;
  diagnosis_type: "primary" | "secondary";
  notes: string;
  diagnosed_by_name: string;
  diagnosed_at: string;
}

export interface PrescriptionItem {
  id: string;
  medicine_name: string;
  dosage: string;
  frequency: string;
  duration_days: number;
  route: string;
  instructions: string;
  quantity: string;
}

export interface Prescription {
  id: string;
  patient: string;
  patient_name: string;
  patient_unified_id: string;
  doctor: string;
  doctor_name: string;
  hospital: string;
  hospital_name: string;
  encounter: string | null;
  issued_at: string;
  notes: string;
  valid_until: string | null;
  items: PrescriptionItem[];
  download_url: string;
}

export interface Vitals {
  id: string;
  patient: string;
  encounter: string | null;
  recorded_by_name: string;
  temperature_c: string | null;
  pulse_bpm: number | null;
  respiratory_rate: number | null;
  systolic: number | null;
  diastolic: number | null;
  spo2: number | null;
  weight_kg: string | null;
  height_cm: string | null;
  bmi: number | null;
  pain_score: number | null;
  notes: string;
  recorded_at: string;
}

export interface LabReport {
  id: string;
  patient: string;
  patient_name: string;
  patient_unified_id: string;
  hospital: string;
  hospital_name: string;
  uploaded_by_name: string;
  title: string;
  test_type: string;
  report_date: string;
  original_name: string;
  file_size: number;
  size_mb: number;
  mime_type: string;
  status: "pending" | "ready" | "reviewed";
  notes: string;
  download_url: string;
  created_at: string;
}

export interface LabUploadPayload {
  patient: string;
  title: string;
  test_type: string;
  report_date: string;
  notes?: string;
  encounter?: string;
  asset: {
    uri: string;
    name: string;
    type: string;
    blob?: Blob;
  };
}

export interface Vaccination {
  id: string;
  patient: string;
  hospital_name: string;
  name: string;
  dose_number: number;
  administered_on: string;
  administered_by: string;
  next_due_on: string | null;
  batch_number: string;
}

export interface Encounter {
  id: string;
  patient: string;
  patient_name: string;
  patient_unified_id: string;
  patient_age: number | null;
  doctor: string;
  doctor_name: string;
  hospital: string;
  hospital_name: string;
  department: string | null;
  department_name: string | null;
  appointment: string | null;
  encounter_type: "consultation" | "follow_up" | "emergency" | "inpatient";
  chief_complaint: string;
  examination_notes: string;
  assessment: string;
  plan: string;
  nurse_notes: string;
  status: "open" | "closed";
  started_at: string;
  closed_at: string | null;
  diagnoses: Diagnosis[];
  prescriptions: Prescription[];
  vitals: Vitals[];
  lab_reports: LabReport[];
}

export interface EncounterListItem {
  id: string;
  patient: string;
  patient_name: string;
  patient_unified_id: string;
  doctor: string;
  doctor_name: string;
  hospital: string;
  hospital_name: string;
  department_name: string | null;
  encounter_type: Encounter["encounter_type"];
  chief_complaint: string;
  status: Encounter["status"];
  started_at: string;
  closed_at: string | null;
  diagnosis_count: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: "appointment" | "consent" | "lab" | "prescription" | "system";
  type_display: string;
  link: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface UnreadCount {
  unread: number;
}

export interface AuditLog {
  id: string;
  actor_name: string;
  actor_role: string;
  patient_name: string | null;
  patient_unified_id: string | null;
  hospital_name: string | null;
  action: string;
  action_display: string;
  resource_type: string;
  resource_id: string | null;
  description: string;
  ip_address: string | null;
  is_emergency: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AuditSummary {
  total: number;
  last_30_days: number;
  emergency_accesses: number;
  denied_attempts: number;
  by_action: { action: string; count: number }[];
}

export interface PatientRecord {
  profile: PatientProfile;
  scope: ConsentScope;
  allowed_sections: string[];
  encounters?: Encounter[];
  prescriptions?: Prescription[];
  lab_reports?: LabReport[];
  vaccinations?: Vaccination[];
  appointments?: Appointment[];
  stats: {
    total_encounters: number;
    hospitals_visited: number;
    active_prescriptions: number;
    lab_reports: number;
    last_visit: string | null;
    last_hospital: string | null;
  };
}

export interface TimelineEvent {
  id: string;
  type: "encounter" | "prescription" | "lab_report" | "vaccination" | "appointment";
  title: string;
  subtitle: string;
  date: string;
  hospital: string;
  clinician: string | null;
  status: string;
  metadata: {
    chief_complaint?: string;
    diagnoses?: string[];
    medicines?: string[];
    download_url?: string;
    original_name?: string;
    next_due_on?: string | null;
    batch_number?: string;
    token_number?: string;
  };
}

export interface TimelineResponse {
  patient_id: string;
  count: number;
  events: TimelineEvent[];
}

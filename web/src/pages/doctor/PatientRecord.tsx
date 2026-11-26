import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  Activity,
  AlertTriangle,
  Download,
  FileText,
  FlaskConical,
  History,
  Pill,
  Plus,
  QrCode,
  ShieldAlert,
  Stethoscope,
  Syringe,
} from "lucide-react";

import { api, downloadFile, errorDetail, toApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { formatDate, formatDateTime } from "../../lib/format";
import { TimelineList } from "../../components/Timeline";
import {
  useLabReports,
  usePatientRecord,
  usePatientSummary,
  usePatientTimeline,
  usePrescriptions,
  useVaccinations,
  useVitals,
} from "../../lib/useWorkspace";
import type { Encounter } from "../../types/api";
import {
  Avatar,
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Notice,
  PageHeader,
  Select,
  Skeleton,
  Stat,
  StatBand,
  StatusChip,
  Tabs,
  Textarea,
} from "../../components/ui";

type TabId = "timeline" | "encounters" | "vitals" | "prescriptions" | "labs" | "vaccinations";

const encounterSchema = z.object({
  encounter_type: z.enum(["consultation", "follow_up", "emergency", "inpatient"]),
  chief_complaint: z.string().min(3, "Describe the chief complaint."),
  examination_notes: z.string().optional(),
  assessment: z.string().optional(),
  plan: z.string().optional(),
});
type EncounterValues = z.infer<typeof encounterSchema>;

const vitalsSchema = z.object({
  temperature_c: z.string().optional(),
  pulse_bpm: z.string().optional(),
  respiratory_rate: z.string().optional(),
  systolic: z.string().optional(),
  diastolic: z.string().optional(),
  spo2: z.string().optional(),
  weight_kg: z.string().optional(),
  height_cm: z.string().optional(),
  pain_score: z.string().optional(),
  notes: z.string().optional(),
});
type VitalsValues = z.infer<typeof vitalsSchema>;

const diagnosisSchema = z.object({
  description: z.string().min(3, "Enter a diagnosis."),
  code: z.string().optional(),
  diagnosis_type: z.enum(["primary", "secondary"]),
  notes: z.string().optional(),
});
type DiagnosisValues = z.infer<typeof diagnosisSchema>;

const prescriptionSchema = z.object({
  notes: z.string().optional(),
  valid_until: z.string().optional(),
  medicine_name: z.string().min(1, "Enter a medicine."),
  dosage: z.string().min(1, "Enter the dosage."),
  frequency: z.string().min(1, "Enter the frequency."),
  duration_days: z.string().optional(),
  route: z.string().optional(),
  instructions: z.string().optional(),
  quantity: z.string().optional(),
});
type PrescriptionValues = z.infer<typeof prescriptionSchema>;

const labSchema = z.object({
  title: z.string().min(3, "Enter a report title."),
  test_type: z.string().min(2, "Enter the test type."),
  report_date: z.string().min(1, "Choose the report date."),
  notes: z.string().optional(),
});
type LabValues = z.infer<typeof labSchema>;

const emergencySchema = z.object({
  reason: z.string().min(15, "Give a reason of at least 15 characters.").max(500),
});
type EmergencyValues = z.infer<typeof emergencySchema>;

const nurseNoteSchema = z.object({ notes: z.string().min(3, "Enter a nursing note.") });
type NurseNoteValues = z.infer<typeof nurseNoteSchema>;

export function PatientRecordPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabId>("timeline");
  const [dialog, setDialog] = useState<null | "encounter" | "vitals" | "prescription" | "lab" | "emergency">(null);
  const [activeEncounter, setActiveEncounter] = useState<Encounter | null>(null);
  const [nurseEncounter, setNurseEncounter] = useState<Encounter | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isDoctor = user?.role === "doctor";
  const isNurse = user?.role === "nurse";
  const isSuperAdmin = user?.role === "super_admin";

  const patient = usePatientSummary(patientId);
  const record = usePatientRecord(patientId);
  const timeline = usePatientTimeline(patientId);
  const vitals = useVitals(patientId);
  const prescriptions = usePrescriptions(patientId);
  const labs = useLabReports(patientId);
  const vaccinations = useVaccinations(patientId);

  const encounters = useMemo(() => record.data?.encounters ?? [], [record.data]);
  const openEncounters = encounters.filter((encounter) => encounter.status === "open");

  const invalidateAll = () => queryClient.invalidateQueries();

  const closeEncounter = useMutation({
    mutationFn: async (id: string) => api.post(`/encounters/${id}/close/`),
    onSuccess: () => { setNotice("Encounter closed."); invalidateAll(); },
    onError: (error) => setActionError(errorDetail(error)),
  });

  const download = async (path: string, filename: string) => {
    try {
      await downloadFile(path, filename);
    } catch (error) {
      setActionError(errorDetail(error));
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Patient record"
        title={patient.data ? patient.data.full_name : "Patient record"}
        description="A unified view of care across the network, limited to the sections you are permitted to see."
        actions={
          <>
            {isDoctor && (
              <Button variant="primary" size="sm" onClick={() => { setActionError(null); setDialog("encounter"); }}>
                <Plus aria-hidden="true" className="h-3.5 w-3.5" /> New encounter
              </Button>
            )}
            {isSuperAdmin && record.isError && (
              <Button variant="secondary" size="sm" onClick={() => setDialog("emergency")}>
                <ShieldAlert aria-hidden="true" className="h-3.5 w-3.5" /> Emergency access
              </Button>
            )}
          </>
        }
      />

      {notice && <div className="mb-5"><Notice tone="success" onDismiss={() => setNotice(null)}>{notice}</Notice></div>}
      {actionError && <div className="mb-5"><Notice tone="error" onDismiss={() => setActionError(null)}>{actionError}</Notice></div>}

      {record.isLoading && (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <div className="grid gap-4 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-16" />)}</div>
          <Skeleton className="h-80 w-full" />
        </div>
      )}

      {record.isError && (
        <div className="space-y-5">
          <ErrorState
            title="Record not available"
            message={toApiError(record.error).message + " If this is an emergency, use break-glass access and provide a reason; the access will be flagged in the patient's audit log."}
            onRetry={() => record.refetch()}
          />
          {isDoctor && (
            <div className="border border-red/25 bg-red/5 p-5">
              <p className="inline-flex items-center gap-2 text-[13px] font-bold text-navy">
                <ShieldAlert aria-hidden="true" className="h-4 w-4 text-red" /> Emergency break-glass
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-grey">
                Emergency access grants 12 hours of read access, requires a written reason and is always flagged.
              </p>
              <Button variant="secondary" size="sm" className="mt-3" onClick={() => setDialog("emergency")}>
                Request emergency access
              </Button>
            </div>
          )}
        </div>
      )}

      {record.data && (
        <>
          <section className="grid gap-5 border border-grey-line bg-white p-5 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="flex items-start gap-4">
              <Avatar name={record.data.profile.full_name} src={record.data.profile.photo} size="lg" />
              <div className="min-w-0">
                <p className="text-[18px] font-bold tracking-[-0.02em] text-navy">{record.data.profile.full_name}</p>
                <p className="mt-1 font-mono text-[11px] text-blue">{record.data.profile.unified_id}</p>
                <p className="mt-1 text-[12px] text-grey">
                  {record.data.profile.age ? `${record.data.profile.age} years` : "Age not recorded"} ·{" "}
                  {record.data.profile.gender_display} · {record.data.profile.blood_group || "Blood group not recorded"}
                </p>
                {(record.data.profile.allergies || record.data.profile.chronic_conditions) && (
                  <p className="mt-2 max-w-[70ch] text-[11px] leading-relaxed text-grey-light">
                    {record.data.profile.allergies ? `Allergies: ${record.data.profile.allergies}. ` : ""}
                    {record.data.profile.chronic_conditions ? `Conditions: ${record.data.profile.chronic_conditions}.` : ""}
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => download(`/patients/${patientId}/qr/`, `${record.data.profile.unified_id}.png`)}>
                <QrCode aria-hidden="true" className="h-3.5 w-3.5" /> QR card
              </Button>
              {(isDoctor || isSuperAdmin) && (
                <Button variant="secondary" size="sm" onClick={() => setDialog("emergency")}>
                  <ShieldAlert aria-hidden="true" className="h-3.5 w-3.5" /> Break-glass
                </Button>
              )}
            </div>
          </section>

          <p className="mt-3 text-[11px] text-grey-light">
            Access scope: <strong className="font-bold text-navy">{record.data.scope.replace(/_/g, " ")}</strong> ·{" "}
            {record.data.allowed_sections.join(", ")} · patient consent and care-relationship rules apply
          </p>

          <section className="mt-6 border-y border-grey-line py-6">
            <StatBand>
              <div className="pr-4"><Stat value={record.data.stats.total_encounters} label="Consultations" /></div>
              <div className="px-4"><Stat value={record.data.stats.hospitals_visited} label="Hospitals visited" /></div>
              <div className="px-4"><Stat value={record.data.stats.active_prescriptions} label="Active prescriptions" /></div>
              <div className="pl-4"><Stat value={record.data.stats.lab_reports} label="Lab reports" /></div>
            </StatBand>
          </section>

          <div className="mt-7">
            <Tabs
              label="Record sections"
              value={tab}
              onChange={(value) => setTab(value as TabId)}
              tabs={[
                { id: "timeline", label: "Timeline", count: timeline.data?.count },
                { id: "encounters", label: "Consultations", count: encounters.length },
                { id: "vitals", label: "Vitals", count: vitals.data?.count },
                { id: "prescriptions", label: "Prescriptions", count: prescriptions.data?.count },
                { id: "labs", label: "Lab reports", count: labs.data?.count },
                { id: "vaccinations", label: "Vaccinations", count: vaccinations.data?.count },
              ]}
            />
          </div>

          <div className="mt-6">
            {tab === "timeline" && (
              <div>
                {timeline.isLoading && <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>}
                {timeline.isError && <ErrorState message="Timeline could not be loaded." onRetry={() => timeline.refetch()} />}
                {timeline.data?.events.length === 0 && (
                  <EmptyState icon={<History aria-hidden="true" className="h-4 w-4" />} title="No history yet" description="Consultations and reports from network hospitals will appear here." />
                )}
                {timeline.data && timeline.data.events.length > 0 && (
                  <div className="border border-grey-line bg-white p-5 sm:p-6"><TimelineList events={timeline.data.events} /></div>
                )}
              </div>
            )}

            {tab === "encounters" && (
              <div className="space-y-4">
                {encounters.length === 0 && (
                  <EmptyState
                    icon={<Stethoscope aria-hidden="true" className="h-4 w-4" />}
                    title="No consultations in this record"
                    description={isDoctor ? "Start a new encounter to record a consultation." : "Consultations appear here after a doctor records them."}
                    action={isDoctor ? <Button size="sm" onClick={() => setDialog("encounter")}>New encounter</Button> : undefined}
                  />
                )}
                {encounters.map((encounter) => (
                  <EncounterCard
                    key={encounter.id}
                    encounter={encounter}
                    isDoctor={!!isDoctor}
                    isNurse={!!isNurse}
                    closing={closeEncounter.isPending}
                    onDiagnosis={() => setActiveEncounter(encounter)}
                    onNurseNote={() => setNurseEncounter(encounter)}
                    onClose={() => closeEncounter.mutate(encounter.id)}
                    onDownload={(path, name) => download(path, name)}
                  />
                ))}
              </div>
            )}

            {tab === "vitals" && (
              <div>
                <div className="mb-4 flex justify-end">
                  {(isDoctor || isNurse) && (
                    <Button variant="secondary" size="sm" onClick={() => setDialog("vitals")}>
                      <Plus aria-hidden="true" className="h-3.5 w-3.5" /> Record vitals
                    </Button>
                  )}
                </div>
                {vitals.isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>}
                {vitals.isError && <ErrorState message="Vitals could not be loaded." onRetry={() => vitals.refetch()} />}
                {vitals.data?.results.length === 0 && (
                  <EmptyState icon={<Activity aria-hidden="true" className="h-4 w-4" />} title="No vitals recorded" description="Temperature, pulse, blood pressure and oxygen saturation recorded during visits will appear here." />
                )}
                {vitals.data && vitals.data.results.length > 0 && (
                  <div className="table-wrap border border-grey-line bg-white">
                    <table className="data-table">
                      <thead><tr><th>Recorded</th><th>Temp</th><th>Pulse</th><th>BP</th><th>SpO₂</th><th>Weight</th><th>By</th></tr></thead>
                      <tbody>
                        {vitals.data.results.map((row) => (
                          <tr key={row.id}>
                            <td className="whitespace-nowrap">{formatDateTime(row.recorded_at)}</td>
                            <td>{row.temperature_c ? `${row.temperature_c} °C` : "—"}</td>
                            <td>{row.pulse_bpm ? `${row.pulse_bpm} bpm` : "—"}</td>
                            <td>{row.systolic && row.diastolic ? `${row.systolic}/${row.diastolic}` : "—"}</td>
                            <td>{row.spo2 ? `${row.spo2}%` : "—"}</td>
                            <td>{row.weight_kg ? `${row.weight_kg} kg` : "—"}</td>
                            <td>{row.recorded_by_name}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {tab === "prescriptions" && (
              <div>
                <div className="mb-4 flex justify-end">
                  {isDoctor && <Button variant="secondary" size="sm" onClick={() => setDialog("prescription")}><Plus aria-hidden="true" className="h-3.5 w-3.5" /> Issue prescription</Button>}
                </div>
                {prescriptions.isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>}
                {prescriptions.isError && <ErrorState message="Prescriptions could not be loaded." onRetry={() => prescriptions.refetch()} />}
                {prescriptions.data?.results.length === 0 && (
                  <EmptyState icon={<Pill aria-hidden="true" className="h-4 w-4" />} title="No prescriptions" description="Prescriptions issued by network doctors appear here with a downloadable PDF." />
                )}
                <div className="space-y-3">
                  {(prescriptions.data?.results ?? []).map((item) => (
                    <article key={item.id} className="border border-grey-line bg-white">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-grey-line px-5 py-3.5">
                        <div>
                          <p className="text-[14px] font-bold text-navy">Dr {item.doctor_name}</p>
                          <p className="mt-0.5 text-[11px] text-grey">{formatDate(item.issued_at)} · {item.hospital_name}</p>
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => download(item.download_url, `prescription-${item.id.slice(0, 8)}.pdf`)}>
                          <Download aria-hidden="true" className="h-3.5 w-3.5" /> PDF
                        </Button>
                      </div>
                      <div className="table-wrap">
                        <table className="data-table">
                          <thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th></tr></thead>
                          <tbody>
                            {item.items.map((medicine) => (
                              <tr key={medicine.id}>
                                <td className="font-semibold">{medicine.medicine_name}</td>
                                <td>{medicine.dosage}</td>
                                <td>{medicine.frequency}</td>
                                <td>{medicine.duration_days} days</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {tab === "labs" && (
              <div>
                <div className="mb-4 flex justify-end">
                  {(isDoctor || isNurse) && <Button variant="secondary" size="sm" onClick={() => setDialog("lab")}><Plus aria-hidden="true" className="h-3.5 w-3.5" /> Upload report</Button>}
                </div>
                {labs.isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>}
                {labs.isError && <ErrorState message="Lab reports could not be loaded." onRetry={() => labs.refetch()} />}
                {labs.data?.results.length === 0 && (
                  <EmptyState icon={<FlaskConical aria-hidden="true" className="h-4 w-4" />} title="No lab reports" description="Validated PDF, JPG or PNG reports uploaded by network hospitals appear here." />
                )}
                <div className="space-y-3">
                  {(labs.data?.results ?? []).map((lab) => (
                    <div key={lab.id} className="flex flex-wrap items-center justify-between gap-3 border border-grey-line bg-white px-5 py-4">
                      <div>
                        <p className="text-[14px] font-bold text-navy">{lab.title}</p>
                        <p className="mt-0.5 text-[11px] text-grey">{lab.test_type} · {formatDate(lab.report_date)} · {lab.hospital_name}</p>
                        <p className="mt-0.5 text-[10px] text-grey-light">{lab.original_name} · {lab.size_mb} MB · uploaded by {lab.uploaded_by_name}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusChip status={lab.status} />
                        <Button variant="ghost" size="sm" onClick={() => download(lab.download_url, lab.original_name)}><Download aria-hidden="true" className="h-3.5 w-3.5" /> Download</Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "vaccinations" && (
              <div>
                {vaccinations.isLoading && <Skeleton className="h-40" />}
                {vaccinations.isError && <ErrorState message="Vaccinations could not be loaded." />}
                {vaccinations.data?.results.length === 0 && (
                  <EmptyState icon={<Syringe aria-hidden="true" className="h-4 w-4" />} title="No vaccinations recorded" description="Vaccinations given at network hospitals appear here with batch details." />
                )}
                {vaccinations.data && vaccinations.data.results.length > 0 && (
                  <div className="table-wrap border border-grey-line bg-white">
                    <table className="data-table">
                      <thead><tr><th>Vaccine</th><th>Dose</th><th>Administered</th><th>Hospital</th><th>Batch</th><th>Next due</th></tr></thead>
                      <tbody>
                        {vaccinations.data.results.map((row) => (
                          <tr key={row.id}>
                            <td className="font-semibold">{row.name}</td>
                            <td>{row.dose_number}</td>
                            <td>{formatDate(row.administered_on)}</td>
                            <td>{row.hospital_name}</td>
                            <td className="font-mono text-[11px]">{row.batch_number || "—"}</td>
                            <td>{formatDate(row.next_due_on)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      <EncounterDialog
        open={dialog === "encounter"}
        patientId={patientId!}
        onClose={() => setDialog(null)}
        onSuccess={() => { setDialog(null); setNotice("Encounter created."); invalidateAll(); }}
        onError={setActionError}
      />
      <VitalsDialog
        open={dialog === "vitals"}
        patientId={patientId!}
        encounters={encounters}
        onClose={() => setDialog(null)}
        onSuccess={() => { setDialog(null); setNotice("Vitals recorded."); invalidateAll(); }}
        onError={setActionError}
      />
      <PrescriptionDialog
        open={dialog === "prescription"}
        patientId={patientId!}
        encounters={encounters}
        onClose={() => setDialog(null)}
        onSuccess={() => { setDialog(null); setNotice("Prescription issued."); invalidateAll(); }}
        onError={setActionError}
      />
      <LabUploadDialog
        open={dialog === "lab"}
        patientId={patientId!}
        encounters={encounters}
        onClose={() => setDialog(null)}
        onSuccess={() => { setDialog(null); setNotice("Lab report uploaded."); invalidateAll(); }}
        onError={setActionError}
      />
      <EmergencyDialog
        open={dialog === "emergency"}
        patientId={patientId!}
        onClose={() => setDialog(null)}
        onSuccess={() => { setDialog(null); setNotice("Emergency access granted for 12 hours. This access is flagged."); invalidateAll(); }}
        onError={setActionError}
      />
      <DiagnosisDialog
        encounter={activeEncounter}
        onClose={() => setActiveEncounter(null)}
        onSuccess={() => { setActiveEncounter(null); setNotice("Diagnosis added."); invalidateAll(); }}
        onError={setActionError}
      />
      <NurseNoteDialog
        encounter={nurseEncounter}
        onClose={() => setNurseEncounter(null)}
        onSuccess={() => { setNurseEncounter(null); setNotice("Nursing note saved."); invalidateAll(); }}
        onError={setActionError}
      />
    </>
  );
}

function EncounterCard({
  encounter,
  isDoctor,
  isNurse,
  closing,
  onDiagnosis,
  onNurseNote,
  onClose,
  onDownload,
}: {
  encounter: Encounter;
  isDoctor: boolean;
  isNurse: boolean;
  closing: boolean;
  onDiagnosis: () => void;
  onNurseNote: () => void;
  onClose: () => void;
  onDownload: (path: string, name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <article className="border border-grey-line bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-grey-line px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip status={encounter.status} />
            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-grey-light">
              {encounter.encounter_type.replace(/_/g, " ")}
            </span>
          </div>
          <h3 className="mt-1.5 text-[15px] font-bold text-navy">{encounter.chief_complaint || "Consultation"}</h3>
          <p className="mt-0.5 text-[11px] text-grey">
            Dr {encounter.doctor_name} · {encounter.hospital_name} · {formatDateTime(encounter.started_at)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setOpen((value) => !value)} className="inline-flex h-9 items-center gap-1.5 border border-[#C9D6E3] px-3 text-[10px] font-bold uppercase tracking-[0.08em] text-navy hover:border-navy hover:bg-blue-tint">
            {open ? "Hide details" : "View details"}
          </button>
          {isDoctor && encounter.status === "open" && (
            <>
              <Button variant="secondary" size="sm" onClick={onDiagnosis}><Plus aria-hidden="true" className="h-3.5 w-3.5" /> Diagnosis</Button>
              <Button variant="ghost" size="sm" loading={closing} onClick={onClose}>Close</Button>
            </>
          )}
          {isNurse && encounter.status === "open" && (
            <Button variant="secondary" size="sm" onClick={onNurseNote}><Plus aria-hidden="true" className="h-3.5 w-3.5" /> Nursing note</Button>
          )}
        </div>
      </div>
      {open && (
        <div className="space-y-4 px-5 py-4 text-[13px] leading-relaxed text-grey">
          {encounter.diagnoses.length > 0 && (
            <div>
              <p className="eyebrow text-grey-light">Diagnoses</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {encounter.diagnoses.map((diagnosis) => (
                  <span key={diagnosis.id} className="border border-blue/20 bg-blue-tint px-2 py-1 text-[11px] font-semibold text-navy">
                    {diagnosis.code && <span className="mr-1 font-mono text-[10px] text-blue">{diagnosis.code}</span>}
                    {diagnosis.description} <span className="text-[9px] uppercase text-grey-light">{diagnosis.diagnosis_type}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
          {[
            ["Examination", encounter.examination_notes],
            ["Assessment", encounter.assessment],
            ["Plan", encounter.plan],
            ["Nursing notes", encounter.nurse_notes],
          ].map(([label, value]) => value ? (
            <div key={label}>
              <p className="eyebrow text-grey-light">{label}</p>
              <p className="mt-1 whitespace-pre-line">{value}</p>
            </div>
          ) : null)}
          {encounter.vitals.length > 0 && (
            <div>
              <p className="eyebrow text-grey-light">Vitals</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {encounter.vitals.map((row) => (
                  <div key={row.id} className="border border-grey-line bg-grey-paper px-3 py-2 text-[11px]">
                    <span className="block text-grey-light">{formatDateTime(row.recorded_at)}</span>
                    {row.temperature_c}°C · {row.pulse_bpm} bpm · {row.systolic}/{row.diastolic} · SpO₂ {row.spo2}%
                  </div>
                ))}
              </div>
            </div>
          )}
          {encounter.prescriptions.length > 0 && (
            <div>
              <p className="eyebrow text-grey-light">Prescriptions</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {encounter.prescriptions.map((prescription) => (
                  <button
                    key={prescription.id}
                    type="button"
                    onClick={() => onDownload(prescription.download_url, `prescription-${prescription.id.slice(0, 8)}.pdf`)}
                    className="inline-flex items-center gap-1.5 border border-grey-line px-2.5 py-1.5 text-[10px] font-bold uppercase text-navy hover:border-blue hover:bg-blue-tint"
                  >
                    <FileText aria-hidden="true" className="h-3 w-3" /> {formatDate(prescription.issued_at)} PDF
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function FormFooter({ onClose, label, loading }: { onClose: () => void; label: string; loading: boolean }) {
  return (
    <>
      <Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button type="submit" form="record-form" loading={loading}>{label}</Button>
    </>
  );
}

function submitError(error: unknown, setError: (field: string, message: string) => void): string {
  const apiError = toApiError(error);
  Object.entries(apiError.fields).forEach(([field, message]) => setError(field, String(message)));
  return apiError.message;
}

function EncounterDialog({ open, patientId, onClose, onSuccess, onError }: {
  open: boolean; patientId: string; onClose: () => void; onSuccess: () => void; onError: (message: string) => void;
}) {
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<EncounterValues>({
    resolver: zodResolver(encounterSchema),
    defaultValues: { encounter_type: "consultation", chief_complaint: "", examination_notes: "", assessment: "", plan: "" },
  });
  const onSubmit = async (values: EncounterValues) => {
    try {
      await api.post("/encounters/", { ...values, patient: patientId });
      reset(); onSuccess();
    } catch (error) { onError(submitError(error, (field, message) => setError(field as keyof EncounterValues, { message }))); }
  };
  return (
    <Dialog open={open} onClose={onClose} title="Start a consultation" description="Create a clinical encounter linked to this patient's unified record." footer={<FormFooter onClose={onClose} label="Create encounter" loading={isSubmitting} />}>
      <form id="record-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Encounter type" htmlFor="encounter-type" required>
          <Select id="encounter-type" {...register("encounter_type")}>
            <option value="consultation">Consultation</option>
            <option value="follow_up">Follow-up</option>
            <option value="emergency">Emergency</option>
            <option value="inpatient">Inpatient</option>
          </Select>
        </Field>
        <Field label="Chief complaint" htmlFor="encounter-complaint" required error={errors.chief_complaint?.message}>
          <Input id="encounter-complaint" {...register("chief_complaint")} error={!!errors.chief_complaint} />
        </Field>
        <Field label="Examination notes" htmlFor="encenter-exam">
          <Textarea id="encenter-exam" rows={3} {...register("examination_notes")} />
        </Field>
        <Field label="Assessment" htmlFor="encounter-assessment">
          <Textarea id="encounter-assessment" rows={3} {...register("assessment")} />
        </Field>
        <Field label="Plan" htmlFor="encounter-plan">
          <Textarea id="encounter-plan" rows={3} {...register("plan")} />
        </Field>
      </form>
    </Dialog>
  );
}

function VitalsDialog({ open, patientId, encounters, onClose, onSuccess, onError }: {
  open: boolean; patientId: string; encounters: Encounter[]; onClose: () => void; onSuccess: () => void; onError: (message: string) => void;
}) {
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<VitalsValues>({
    resolver: zodResolver(vitalsSchema),
    defaultValues: { temperature_c: "", pulse_bpm: "", respiratory_rate: "", systolic: "", diastolic: "", spo2: "", weight_kg: "", height_cm: "", pain_score: "", notes: "" },
  });
  const onSubmit = async (values: VitalsValues) => {
    const payload: Record<string, string | number> = { patient: patientId };
    Object.entries(values).forEach(([key, value]) => { if (value) payload[key] = key === "notes" ? value : Number(value); });
    if (Object.keys(payload).length === 1) { onError("Enter at least one measurement."); return; }
    try { await api.post("/vitals/", payload); reset(); onSuccess(); }
    catch (error) { onError(submitError(error, (field, message) => setError(field as keyof VitalsValues, { message }))); }
  };
  const numberField = (name: keyof VitalsValues, label: string) => (
    <Field key={name} label={label} htmlFor={`vitals-${name}`} error={errors[name]?.message}>
      <Input id={`vitals-${name}`} type="number" step="any" {...register(name)} error={!!errors[name]} />
    </Field>
  );
  return (
    <Dialog open={open} onClose={onClose} title="Record vitals" description="Measurements are attached to this patient's record and to the selected encounter." footer={<FormFooter onClose={onClose} label="Save vitals" loading={isSubmitting} />}>
      <form id="record-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
        {numberField("temperature_c", "Temperature (°C)")}
        {numberField("pulse_bpm", "Pulse (bpm)")}
        {numberField("respiratory_rate", "Respiratory rate")}
        <Field label="Blood pressure" htmlFor="vitals-bp">
          <div className="flex items-center gap-2">
            <Input id="vitals-bp" type="number" aria-label="Systolic" placeholder="Systolic" {...register("systolic")} />
            <span className="text-grey">/</span>
            <Input type="number" aria-label="Diastolic" placeholder="Diastolic" {...register("diastolic")} />
          </div>
        </Field>
        {numberField("spo2", "SpO₂ (%)")}
        {numberField("pain_score", "Pain score (0–10)")}
        {numberField("weight_kg", "Weight (kg)")}
        {numberField("height_cm", "Height (cm)")}
        <Field label="Notes" htmlFor="vitals-notes" className="sm:col-span-2">
          <Textarea id="vitals-notes" rows={2} {...register("notes")} />
        </Field>
      </form>
    </Dialog>
  );
}

function DiagnosisDialog({ encounter, onClose, onSuccess, onError }: {
  encounter: Encounter | null; onClose: () => void; onSuccess: () => void; onError: (message: string) => void;
}) {
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<DiagnosisValues>({
    resolver: zodResolver(diagnosisSchema),
    defaultValues: { description: "", code: "", diagnosis_type: "primary", notes: "" },
  });
  const onSubmit = async (values: DiagnosisValues) => {
    if (!encounter) return;
    try { await api.post(`/encounters/${encounter.id}/diagnoses/`, values); reset(); onSuccess(); }
    catch (error) { onError(submitError(error, (field, message) => setError(field as keyof DiagnosisValues, { message }))); }
  };
  return (
    <Dialog open={!!encounter} onClose={onClose} title="Add a diagnosis" description={encounter ? `${encounter.chief_complaint} · ${formatDate(encounter.started_at)}` : undefined} footer={<FormFooter onClose={onClose} label="Add diagnosis" loading={isSubmitting} />}>
      <form id="record-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Diagnosis" htmlFor="diagnosis-description" required error={errors.description?.message}>
          <Input id="diagnosis-description" {...register("description")} error={!!errors.description} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" htmlFor="diagnosis-code" hint="Optional ICD code">
            <Input id="diagnosis-code" {...register("code")} />
          </Field>
          <Field label="Type" htmlFor="diagnosis-type">
            <Select id="diagnosis-type" {...register("diagnosis_type")}>
              <option value="primary">Primary</option>
              <option value="secondary">Secondary</option>
            </Select>
          </Field>
        </div>
        <Field label="Notes" htmlFor="diagnosis-notes">
          <Textarea id="diagnosis-notes" rows={2} {...register("notes")} />
        </Field>
      </form>
    </Dialog>
  );
}

function PrescriptionDialog({ open, patientId, encounters, onClose, onSuccess, onError }: {
  open: boolean; patientId: string; encounters: Encounter[]; onClose: () => void; onSuccess: () => void; onError: (message: string) => void;
}) {
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<PrescriptionValues>({
    resolver: zodResolver(prescriptionSchema),
    defaultValues: { notes: "", valid_until: "", medicine_name: "", dosage: "", frequency: "", duration_days: "5", route: "Oral", instructions: "", quantity: "" },
  });
  const [encounterId, setEncounterId] = useState("");
  const onSubmit = async (values: PrescriptionValues) => {
    try {
      await api.post("/prescriptions/", {
        patient: patientId,
        encounter: encounterId || null,
        notes: values.notes || "",
        valid_until: values.valid_until || null,
        items: [{
          medicine_name: values.medicine_name,
          dosage: values.dosage,
          frequency: values.frequency,
          duration_days: Number(values.duration_days || 5),
          route: values.route || "Oral",
          instructions: values.instructions || "",
          quantity: values.quantity || "",
        }],
      });
      reset(); setEncounterId(""); onSuccess();
    } catch (error) { onError(submitError(error, (field, message) => setError(field as keyof PrescriptionValues, { message }))); }
  };
  return (
    <Dialog open={open} onClose={onClose} title="Issue a prescription" description="Creates a signed prescription PDF that the patient can download." width="lg" footer={<FormFooter onClose={onClose} label="Issue prescription" loading={isSubmitting} />}>
      <form id="record-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Field label="Link to encounter" htmlFor="prescription-encounter" hint="Optional, but recommended for continuity of care.">
          <Select id="prescription-encounter" value={encounterId} onChange={(event) => setEncounterId(event.target.value)}>
            <option value="">No encounter</option>
            {encounters.map((encounter) => (
              <option key={encounter.id} value={encounter.id}>{formatDate(encounter.started_at)} — {encounter.chief_complaint}</option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Medicine" htmlFor="prescription-medicine" required error={errors.medicine_name?.message}>
            <Input id="prescription-medicine" {...register("medicine_name")} error={!!errors.medicine_name} />
          </Field>
          <Field label="Dosage" htmlFor="prescription-dosage" required error={errors.dosage?.message}>
            <Input id="prescription-dosage" {...register("dosage")} error={!!errors.dosage} placeholder="e.g. 500 mg" />
          </Field>
          <Field label="Frequency" htmlFor="prescription-frequency" required error={errors.frequency?.message}>
            <Input id="prescription-frequency" {...register("frequency")} error={!!errors.frequency} placeholder="e.g. twice daily" />
          </Field>
          <Field label="Duration (days)" htmlFor="prescription-duration">
            <Input id="prescription-duration" type="number" {...register("duration_days")} />
          </Field>
          <Field label="Route" htmlFor="prescription-route">
            <Input id="prescription-route" {...register("route")} />
          </Field>
          <Field label="Quantity" htmlFor="prescription-quantity">
            <Input id="prescription-quantity" {...register("quantity")} />
          </Field>
        </div>
        <Field label="Instructions" htmlFor="prescription-instructions">
          <Textarea id="prescription-instructions" rows={2} {...register("instructions")} placeholder="e.g. Take after food" />
        </Field>
        <Field label="Notes" htmlFor="prescription-notes">
          <Textarea id="prescription-notes" rows={2} {...register("notes")} />
        </Field>
        <Field label="Valid until" htmlFor="prescription-valid">
          <Input id="prescription-valid" type="date" {...register("valid_until")} />
        </Field>
      </form>
    </Dialog>
  );
}

function LabUploadDialog({ open, patientId, encounters, onClose, onSuccess, onError }: {
  open: boolean; patientId: string; encounters: Encounter[]; onClose: () => void; onSuccess: () => void; onError: (message: string) => void;
}) {
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<LabValues>({
    resolver: zodResolver(labSchema),
    defaultValues: { title: "", test_type: "", report_date: new Date().toISOString().slice(0, 10), notes: "" },
  });
  const [file, setFile] = useState<File | null>(null);
  const [encounterId, setEncounterId] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);

  const onSubmit = async (values: LabValues) => {
    if (!file) { setFileError("Choose a PDF, JPG or PNG report."); return; }
    if (file.size > 5 * 1024 * 1024) { setFileError("The file must be 5 MB or smaller."); return; }
    const body = new FormData();
    body.append("patient", patientId);
    if (encounterId) body.append("encounter", encounterId);
    Object.entries(values).forEach(([key, value]) => body.append(key, value ?? ""));
    body.append("file", file);
    try { await api.post("/lab-reports/", body, { headers: { "Content-Type": "multipart/form-data" } }); reset(); setFile(null); setEncounterId(""); onSuccess(); }
    catch (error) { onError(submitError(error, (field, message) => setError(field as keyof LabValues, { message }))); }
  };

  return (
    <Dialog open={open} onClose={onClose} title="Upload a lab report" description="Only PDF, JPG and PNG files up to 5 MB are accepted. File contents are validated on the server." footer={<FormFooter onClose={onClose} label="Upload report" loading={isSubmitting} />}>
      <form id="record-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Report title" htmlFor="lab-title" required error={errors.title?.message}>
            <Input id="lab-title" {...register("title")} error={!!errors.title} />
          </Field>
          <Field label="Test type" htmlFor="lab-type" required error={errors.test_type?.message}>
            <Input id="lab-type" {...register("test_type")} error={!!errors.test_type} placeholder="e.g. Complete blood count" />
          </Field>
          <Field label="Report date" htmlFor="lab-date" required error={errors.report_date?.message}>
            <Input id="lab-date" type="date" {...register("report_date")} error={!!errors.report_date} />
          </Field>
          <Field label="Link to encounter" htmlFor="lab-encounter">
            <Select id="lab-encounter" value={encounterId} onChange={(event) => setEncounterId(event.target.value)}>
              <option value="">No encounter</option>
              {encounters.map((encounter) => (
                <option key={encounter.id} value={encounter.id}>{formatDate(encounter.started_at)} — {encounter.chief_complaint}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Report file" htmlFor="lab-file" required error={fileError ?? undefined} hint="PDF, JPG, JPEG or PNG · maximum 5 MB">
          <Input
            id="lab-file"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={(event) => { setFile(event.target.files?.[0] ?? null); setFileError(null); }}
            className="py-2"
          />
        </Field>
        {file && <p className="text-[11px] text-grey-light">Selected: {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</p>}
        <Field label="Notes" htmlFor="lab-notes">
          <Textarea id="lab-notes" rows={2} {...register("notes")} />
        </Field>
      </form>
    </Dialog>
  );
}

function EmergencyDialog({ open, patientId, onClose, onSuccess, onError }: {
  open: boolean; patientId: string; onClose: () => void; onSuccess: () => void; onError: (message: string) => void;
}) {
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<EmergencyValues>({
    resolver: zodResolver(emergencySchema),
    defaultValues: { reason: "" },
  });
  const onSubmit = async (values: EmergencyValues) => {
    try { await api.post("/emergency-access/", { patient: patientId, reason: values.reason }); reset(); onSuccess(); }
    catch (error) { onError(errorDetail(error)); }
  };
  return (
    <Dialog open={open} onClose={onClose} title="Emergency break-glass access" description="Access is limited to 12 hours and is always shown in the patient's access log." footer={<FormFooter onClose={onClose} label="Request access" loading={isSubmitting} />}>
      <div className="mb-4 flex items-start gap-3 border border-red/25 bg-red/5 px-4 py-3">
        <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-red" />
        <p className="text-[12px] leading-relaxed text-grey">Use only when immediate care is required and ordinary consent is not available. The reason is recorded and the patient is notified.</p>
      </div>
      <form id="record-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field label="Reason for emergency access" htmlFor="emergency-reason" required error={errors.reason?.message} hint="At least 15 characters.">
          <Textarea id="emergency-reason" rows={4} {...register("reason")} error={!!errors.reason} />
        </Field>
      </form>
    </Dialog>
  );
}

function NurseNoteDialog({ encounter, onClose, onSuccess, onError }: {
  encounter: Encounter | null; onClose: () => void; onSuccess: () => void; onError: (message: string) => void;
}) {
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<NurseNoteValues>({
    resolver: zodResolver(nurseNoteSchema),
    defaultValues: { notes: "" },
  });
  const onSubmit = async (values: NurseNoteValues) => {
    if (!encounter) return;
    try { await api.patch(`/encounters/${encounter.id}/`, { nurse_notes: values.notes }); reset(); onSuccess(); }
    catch (error) { onError(errorDetail(error)); }
  };
  return (
    <Dialog open={!!encounter} onClose={onClose} title="Add a nursing note" description="Nursing notes are saved to the encounter. Diagnoses remain with the treating doctor." footer={<FormFooter onClose={onClose} label="Save note" loading={isSubmitting} />}>
      <form id="record-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field label="Note" htmlFor="nurse-note" required error={errors.notes?.message}>
          <Textarea id="nurse-note" rows={4} {...register("notes")} error={!!errors.notes} />
        </Field>
      </form>
    </Dialog>
  );
}

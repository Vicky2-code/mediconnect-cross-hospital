import { useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  Download,
  FileText,
  FlaskConical,
  Pill,
  Search,
  Syringe,
  CalendarDays,
} from "lucide-react";

import { downloadFile } from "../../lib/api";
import { formatDate, formatDateTime, formatRelative } from "../../lib/format";
import { useMyRecord, useMyTimeline } from "../../lib/usePatient";
import { TimelineList } from "../../components/Timeline";
import {
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Skeleton,
  StatusChip,
  Tabs,
} from "../../components/ui";

type TabId = "timeline" | "consultations" | "prescriptions" | "labs" | "vaccinations" | "appointments";

export function RecordsPage() {
  const { profile, record } = useMyRecord();
  const [tab, setTab] = useState<TabId>("timeline");
  const [search, setSearch] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);

  const data = record.data;
  const term = search.trim().toLowerCase();

  const encounters = useMemo(() => {
    const rows = data?.encounters ?? [];
    if (!term) return rows;
    return rows.filter((encounter) =>
      `${encounter.chief_complaint} ${encounter.doctor_name} ${encounter.hospital_name} ${encounter.department_name ?? ""} ${encounter.diagnoses
        .map((diagnosis) => diagnosis.description)
        .join(" ")}`
        .toLowerCase()
        .includes(term),
    );
  }, [data?.encounters, term]);

  const prescriptions = useMemo(() => {
    const rows = data?.prescriptions ?? [];
    if (!term) return rows;
    return rows.filter((prescription) =>
      `${prescription.doctor_name} ${prescription.hospital_name} ${prescription.items
        .map((item) => item.medicine_name)
        .join(" ")}`
        .toLowerCase()
        .includes(term),
    );
  }, [data?.prescriptions, term]);

  const labs = useMemo(() => {
    const rows = data?.lab_reports ?? [];
    if (!term) return rows;
    return rows.filter((lab) => `${lab.title} ${lab.test_type} ${lab.hospital_name}`.toLowerCase().includes(term));
  }, [data?.lab_reports, term]);

  const vaccinations = useMemo(() => {
    const rows = data?.vaccinations ?? [];
    if (!term) return rows;
    return rows.filter((row) => `${row.name} ${row.hospital_name}`.toLowerCase().includes(term));
  }, [data?.vaccinations, term]);

  const download = async (path: string, filename: string) => {
    setFileError(null);
    try {
      await downloadFile(path, filename);
    } catch {
      setFileError("The file could not be downloaded. Check that the API is running and try again.");
    }
  };

  const tabs = [
    { id: "timeline", label: "Timeline" },
    { id: "consultations", label: "Consultations", count: data?.encounters?.length },
    { id: "prescriptions", label: "Prescriptions", count: data?.prescriptions?.length },
    { id: "labs", label: "Lab reports", count: data?.lab_reports?.length },
    { id: "vaccinations", label: "Vaccinations", count: data?.vaccinations?.length },
    { id: "appointments", label: "Appointments", count: data?.appointments?.length },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Health records"
        title="Everything in one timeline."
        description="Consultations, medicines, lab reports and vaccinations from every network hospital — with the source attached."
      />

      {profile.data && (
        <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 border border-grey-line bg-blue-tint px-4 py-3">
          <span className="font-mono text-[11px] tracking-[0.04em] text-navy">{profile.data.unified_id}</span>
          <span className="text-[11px] text-grey">
            {profile.data.full_name} · {profile.data.age ? `${profile.data.age} yrs` : "Age not recorded"} ·{" "}
            {profile.data.blood_group || "Blood group not recorded"}
          </span>
          <span className="text-[11px] text-grey-light">
            Last visit: {data?.stats.last_visit ? formatDate(data.stats.last_visit) : "—"}
            {data?.stats.last_hospital ? ` · ${data.stats.last_hospital}` : ""}
          </span>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs tabs={tabs} value={tab} onChange={(id) => setTab(id as TabId)} label="Record sections" />
        <div className="relative sm:w-72">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-grey-light" />
          <Input
            aria-label="Filter this record"
            placeholder="Filter this record"
            className="h-10 pl-9 text-[13px]"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      {fileError && (
        <p role="alert" className="mt-4 border border-red/25 bg-red/5 px-4 py-3 text-[12px] text-red">
          {fileError}
        </p>
      )}

      {record.isLoading && (
        <div className="mt-6 space-y-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="border border-grey-line p-5">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="mt-3 h-5 w-2/3" />
              <Skeleton className="mt-2 h-3 w-1/2" />
            </div>
          ))}
        </div>
      )}

      {record.isError && (
        <div className="mt-6">
          <ErrorState
            message="Your record could not be loaded. If this persists, contact the patient relations desk."
            onRetry={() => record.refetch()}
          />
        </div>
      )}

      {data && (
        <div className="mt-6">
          {tab === "timeline" && (
            <TimelineTab />
          )}

          {tab === "consultations" && (
            <div className="space-y-4">
              {encounters.length === 0 && (
                <EmptyState
                  icon={<Activity aria-hidden="true" className="h-4 w-4" />}
                  title="No consultations match"
                  description="Clear the filter, or book a visit at a network hospital. New consultations appear here after the clinician closes the encounter."
                />
              )}
              {encounters.map((encounter) => (
                <article key={encounter.id} className="border border-grey-line bg-white">
                  <div className="flex flex-col gap-3 border-b border-grey-line px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-grey-light">
                          {formatDate(encounter.started_at)}
                        </span>
                        <StatusChip status={encounter.status} />
                        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-grey-light">
                          {encounter.encounter_type.replace(/_/g, " ")}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-[16px] font-bold tracking-[-0.02em] text-navy">
                        {encounter.chief_complaint || "General consultation"}
                      </h2>
                      <p className="mt-0.5 text-[12px] text-grey">
                        Dr {encounter.doctor_name} · {encounter.department_name || "General"} ·{" "}
                        {encounter.hospital_name}
                      </p>
                    </div>
                    <p className="shrink-0 text-[11px] text-grey-light">{formatDateTime(encounter.started_at)}</p>
                  </div>

                  <div className="px-5 py-4">
                    {encounter.diagnoses.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {encounter.diagnoses.map((diagnosis) => (
                          <span
                            key={diagnosis.id}
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-blue/20 bg-blue-tint px-2 py-1 text-[10px] font-semibold text-navy"
                          >
                            {diagnosis.code && <span className="font-mono text-[9px] text-blue">{diagnosis.code}</span>}
                            {diagnosis.description}
                            <span className="text-[9px] uppercase text-grey-light">{diagnosis.diagnosis_type}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    <details className="group mt-3">
                      <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-blue marker:hidden">
                        Clinical notes
                        <ArrowRight aria-hidden="true" className="h-3 w-3 transition-transform group-open:rotate-90" />
                      </summary>
                      <div className="mt-3 space-y-4 border-t border-grey-line pt-3 text-[13px] leading-relaxed text-grey">
                        {encounter.assessment && (
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-grey-light">Assessment</p>
                            <p className="mt-1 whitespace-pre-line">{encounter.assessment}</p>
                          </div>
                        )}
                        {encounter.plan && (
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-grey-light">Plan</p>
                            <p className="mt-1 whitespace-pre-line">{encounter.plan}</p>
                          </div>
                        )}
                        {encounter.examination_notes && (
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-grey-light">Examination</p>
                            <p className="mt-1 whitespace-pre-line">{encounter.examination_notes}</p>
                          </div>
                        )}
                        {encounter.nurse_notes && (
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-grey-light">Nursing notes</p>
                            <p className="mt-1 whitespace-pre-line">{encounter.nurse_notes}</p>
                          </div>
                        )}
                        {encounter.vitals.length > 0 && (
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-grey-light">Vitals</p>
                            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                              {encounter.vitals.map((vitals) => (
                                <div key={vitals.id} className="border border-grey-line bg-grey-paper px-3 py-2">
                                  <p className="text-[10px] text-grey-light">{formatDateTime(vitals.recorded_at)}</p>
                                  <p className="mt-1 text-[12px] font-semibold text-navy">
                                    {vitals.temperature_c ? `${vitals.temperature_c}°C` : "—"} ·{" "}
                                    {vitals.pulse_bpm ? `${vitals.pulse_bpm} bpm` : "—"}
                                  </p>
                                  <p className="text-[11px] text-grey">
                                    {vitals.systolic && vitals.diastolic ? `${vitals.systolic}/${vitals.diastolic} mmHg` : "BP —"}
                                    {vitals.spo2 ? ` · SpO₂ ${vitals.spo2}%` : ""}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </details>

                    {encounter.prescriptions.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-grey-line pt-3">
                        {encounter.prescriptions.map((prescription) => (
                          <button
                            key={prescription.id}
                            type="button"
                            onClick={() => download(prescription.download_url, `prescription-${prescription.id.slice(0, 8)}.pdf`)}
                            className="inline-flex items-center gap-1.5 border border-grey-line px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-navy transition-colors hover:border-blue hover:bg-blue-tint"
                          >
                            <Download aria-hidden="true" className="h-3 w-3" /> Prescription PDF
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          {tab === "prescriptions" && (
            <div className="space-y-4">
              {prescriptions.length === 0 && (
                <EmptyState
                  icon={<Pill aria-hidden="true" className="h-4 w-4" />}
                  title="No prescriptions match"
                  description="Prescriptions issued at network hospitals appear here with a downloadable PDF."
                />
              )}
              {prescriptions.map((prescription) => (
                <article key={prescription.id} className="border border-grey-line bg-white">
                  <div className="flex flex-col gap-2 border-b border-grey-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-grey-light">
                        Issued {formatDate(prescription.issued_at)}
                      </p>
                      <p className="mt-1 text-[15px] font-bold text-navy">
                        Dr {prescription.doctor_name}
                        <span className="ml-2 text-[12px] font-normal text-grey">{prescription.hospital_name}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => download(prescription.download_url, `prescription-${prescription.id.slice(0, 8)}.pdf`)}
                      className="inline-flex h-9 items-center gap-1.5 self-start rounded-[3px] border border-[#C9D6E3] px-3 text-[10px] font-bold uppercase tracking-[0.06em] text-navy hover:border-navy hover:bg-blue-tint"
                    >
                      <Download aria-hidden="true" className="h-3.5 w-3.5" /> PDF
                    </button>
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Medicine</th>
                          <th>Dosage</th>
                          <th>Frequency</th>
                          <th>Duration</th>
                          <th>Route</th>
                        </tr>
                      </thead>
                      <tbody>
                        {prescription.items.map((item) => (
                          <tr key={item.id}>
                            <td className="font-semibold">{item.medicine_name}</td>
                            <td>{item.dosage}</td>
                            <td>{item.frequency}</td>
                            <td>{item.duration_days} days</td>
                            <td>{item.route}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {prescription.notes && (
                    <p className="border-t border-grey-line px-5 py-3 text-[12px] leading-relaxed text-grey">
                      {prescription.notes}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}

          {tab === "labs" && (
            <div className="space-y-3">
              {labs.length === 0 && (
                <EmptyState
                  icon={<FlaskConical aria-hidden="true" className="h-4 w-4" />}
                  title="No lab reports match"
                  description="Laboratory reports uploaded by network hospitals appear here. Files are validated before they are accepted."
                />
              )}
              {labs.map((lab) => (
                <div key={lab.id} className="flex flex-col gap-3 border border-grey-line bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-blue/20 text-blue">
                      <FlaskConical aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[14px] font-bold text-navy">{lab.title}</p>
                      <p className="mt-0.5 text-[11px] text-grey">
                        {lab.test_type} · {lab.hospital_name} · {formatDate(lab.report_date)}
                      </p>
                      <p className="mt-0.5 text-[10px] text-grey-light">
                        {lab.original_name} · {lab.size_mb} MB · uploaded by {lab.uploaded_by_name}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusChip status={lab.status} />
                    <button
                      type="button"
                      onClick={() => download(lab.download_url, lab.original_name || `lab-${lab.id.slice(0, 8)}`)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-[3px] border border-[#C9D6E3] px-3 text-[10px] font-bold uppercase tracking-[0.06em] text-navy hover:border-navy hover:bg-blue-tint"
                    >
                      <Download aria-hidden="true" className="h-3.5 w-3.5" /> Download
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "vaccinations" && (
            <div>
              {vaccinations.length === 0 ? (
                <EmptyState
                  icon={<Syringe aria-hidden="true" className="h-4 w-4" />}
                  title="No vaccinations recorded"
                  description="Vaccinations administered at network hospitals appear here, with the batch number and next due date."
                />
              ) : (
                <div className="table-wrap border border-grey-line bg-white">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Vaccine</th>
                        <th>Dose</th>
                        <th>Administered</th>
                        <th>Hospital</th>
                        <th>Next due</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vaccinations.map((row) => (
                        <tr key={row.id}>
                          <td className="font-semibold">{row.name}</td>
                          <td>{row.dose_number}</td>
                          <td>{formatDate(row.administered_on)}</td>
                          <td>{row.hospital_name}</td>
                          <td>{row.next_due_on ? formatDate(row.next_due_on) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === "appointments" && (
            <div>
              {(data.appointments ?? []).length === 0 ? (
                <EmptyState
                  icon={<CalendarDays aria-hidden="true" className="h-4 w-4" />}
                  title="No appointments in this record"
                  description="Book a visit at any network hospital to start your appointment history."
                />
              ) : (
                <ul className="divide-y divide-grey-line border-y border-grey-line">
                  {(data.appointments ?? []).map((appointment) => (
                    <li key={appointment.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13px] font-bold text-navy">
                            Dr {appointment.doctor_name} · {appointment.department_name || "Consultation"}
                          </p>
                          <StatusChip status={appointment.status} label={appointment.status_display} />
                        </div>
                        <p className="mt-1 text-[11px] text-grey">
                          {formatDateTime(appointment.scheduled_at)} · {appointment.hospital_name}
                        </p>
                      </div>
                      <p className="text-[10px] text-grey-light">{formatRelative(appointment.scheduled_at)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

function TimelineTab() {
  const timeline = useMyTimeline();
  if (timeline.isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-20 w-full" />
        ))}
      </div>
    );
  }
  if (timeline.isError) {
    return <ErrorState message="The timeline could not be loaded." onRetry={() => timeline.refetch()} />;
  }
  if (!timeline.data?.events.length) {
    return (
      <EmptyState
        icon={<FileText aria-hidden="true" className="h-4 w-4" />}
        title="No events yet"
        description="Consultations, prescriptions and lab reports will appear here as they are added by hospitals."
      />
    );
  }
  return (
    <div className="border border-grey-line bg-white p-5 sm:p-6">
      <TimelineList events={timeline.data.events} />
    </div>
  );
}

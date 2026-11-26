import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Download,
  FileText,
  History,
  QrCode,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";

import { api } from "../../lib/api";
import { formatDate, formatDateTime, formatRelative } from "../../lib/format";
import {
  useMyAppointments,
  useMyAudit,
  useMyConsents,
  useMyProfile,
  useMyRecord,
  useMyTimeline,
} from "../../lib/usePatient";
import { TimelineList } from "../../components/Timeline";
import {
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  LinkButton,
  PageHeader,
  Skeleton,
  Stat,
  StatBand,
  StatusChip,
} from "../../components/ui";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function PatientOverview() {
  const profile = useMyProfile();
  const { record } = useMyRecord();
  const timeline = useMyTimeline();
  const appointments = useMyAppointments();
  const consents = useMyConsents();
  const audit = useMyAudit();

  const upcoming = (appointments.data?.results ?? [])
    .filter((appointment) =>
      ["requested", "confirmed", "checked_in", "in_consultation"].includes(appointment.status),
    )
    .filter((appointment) => new Date(appointment.scheduled_at).getTime() > Date.now() - 3600_000)
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())[0];

  const activeConsents = (consents.data?.results ?? []).filter((consent) => consent.status === "active");
  const recentAudit = (audit.data?.results ?? []).slice(0, 4);
  const stats = record.data?.stats;

  const downloadQr = async () => {
    if (!profile.data) return;
    const response = await api.get<Blob>(`/patients/${profile.data.id}/qr/`, { responseType: "blob" });
    const href = URL.createObjectURL(response.data);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = `${profile.data.unified_id}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(href);
  };

  return (
    <>
      <PageHeader
        eyebrow="Your health"
        title={profile.data ? `${greeting()}, ${profile.data.first_name}.` : `${greeting()}.`}
        description="Your cross-hospital record, appointments and consent — in one place."
        actions={
          <>
            <LinkButton to="/book" variant="secondary" size="sm">
              <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" /> Book a visit
            </LinkButton>
            <LinkButton to="/app/records" variant="primary" size="sm">
              Full record <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </LinkButton>
          </>
        }
      />

      {profile.isError && (
        <ErrorState
          title="Your profile could not be loaded"
          message="The patient record service did not respond. Check that the API is running, then try again."
          onRetry={() => profile.refetch()}
        />
      )}

      {profile.isLoading && (
        <div className="space-y-4">
          <Skeleton className="h-[132px] w-full" />
          <div className="grid gap-4 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-20 w-full" />
            ))}
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      )}

      {profile.data && (
        <>
          <section className="grid gap-6 border border-grey-line bg-white p-5 sm:p-6 lg:grid-cols-[1.45fr_1fr]">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <Avatar name={profile.data.full_name} src={profile.data.photo} size="lg" />
                <div className="min-w-0">
                  <p className="text-[18px] font-bold tracking-[-0.02em] text-navy">{profile.data.full_name}</p>
                  <p className="mt-0.5 text-[12px] text-grey">
                    {profile.data.age ? `${profile.data.age} years` : "Age not recorded"} ·{" "}
                    {profile.data.gender_display}
                    {profile.data.blood_group ? ` · ${profile.data.blood_group}` : ""}
                  </p>
                  <p className="mt-1 font-mono text-[11px] tracking-[0.04em] text-blue">{profile.data.unified_id}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={downloadQr}>
                  <QrCode aria-hidden="true" className="h-3.5 w-3.5" /> QR card
                </Button>
                <LinkButton to="/app/profile" variant="ghost" size="sm">
                  Edit profile
                </LinkButton>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-grey-line pt-4 sm:grid-cols-3 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <div>
                <dt className="eyebrow text-grey-light">Phone</dt>
                <dd className="mt-1 truncate text-[12px] font-semibold text-navy">{profile.data.phone || "—"}</dd>
              </div>
              <div>
                <dt className="eyebrow text-grey-light">City</dt>
                <dd className="mt-1 truncate text-[12px] font-semibold text-navy">{profile.data.city || "—"}</dd>
              </div>
              <div>
                <dt className="eyebrow text-grey-light">Language</dt>
                <dd className="mt-1 truncate text-[12px] font-semibold text-navy">{profile.data.preferred_language || "English"}</dd>
              </div>
            </dl>
          </section>

          {upcoming ? (
            <section className="mt-6 border-l-[3px] border-blue bg-blue-tint p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                  <div className="shrink-0 border border-blue/20 bg-white px-3 py-2 text-center">
                    <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-grey-light">
                      {new Intl.DateTimeFormat("en-IN", { month: "short" }).format(new Date(upcoming.scheduled_at))}
                    </p>
                    <p className="text-[22px] font-extrabold leading-none tracking-[-0.04em] text-navy">
                      {new Date(upcoming.scheduled_at).getDate()}
                    </p>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="eyebrow text-blue">Next appointment</p>
                      <StatusChip status={upcoming.status} label={upcoming.status_display} />
                    </div>
                    <p className="mt-1.5 text-[16px] font-bold tracking-[-0.02em] text-navy">
                      Dr {upcoming.doctor_name} · {upcoming.department_name || "Consultation"}
                    </p>
                    <p className="mt-0.5 text-[12px] text-grey">
                      {formatDateTime(upcoming.scheduled_at)} · {upcoming.hospital_name}
                      {upcoming.token_number ? ` · Token ${upcoming.token_number}` : ""}
                    </p>
                  </div>
                </div>
                <Link
                  to="/app/appointments"
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy"
                >
                  Manage <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              </div>
            </section>
          ) : (
            <section className="mt-6 border border-grey-line bg-white p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="eyebrow text-grey-light">No upcoming appointment</p>
                  <p className="mt-1.5 text-[14px] text-grey">
                    Book a consultation at any network hospital — your history travels with you.
                  </p>
                </div>
                <LinkButton to="/book" variant="secondary" size="sm">
                  Find a doctor
                </LinkButton>
              </div>
            </section>
          )}

          <section className="mt-8 border-y border-grey-line py-6">
            {stats ? (
              <StatBand>
                <div className="pr-4">
                  <Stat value={stats.total_encounters} label="Consultations" hint="Across the network" />
                </div>
                <div className="px-4">
                  <Stat value={stats.hospitals_visited} label="Hospitals visited" hint={stats.last_hospital ?? "No visits yet"} />
                </div>
                <div className="px-4">
                  <Stat value={stats.active_prescriptions} label="Active prescriptions" hint="Issued in the last 30 days" />
                </div>
                <div className="pl-4">
                  <Stat value={stats.lab_reports} label="Lab reports" hint="Available to download" />
                </div>
              </StatBand>
            ) : (
              <div className="grid gap-4 sm:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-16" />
                ))}
              </div>
            )}
          </section>

          <div className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
            <section aria-labelledby="recent-activity">
              <div className="flex items-end justify-between gap-4 border-b border-grey-line pb-3">
                <div>
                  <p className="eyebrow text-blue">Recent activity</p>
                  <h2 id="recent-activity" className="mt-1 text-[20px] font-extrabold tracking-[-0.03em] text-navy">
                    Your cross-hospital timeline
                  </h2>
                </div>
                <Link to="/app/records" className="shrink-0 text-[11px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy">
                  View all
                </Link>
              </div>

              <div className="pt-5">
                {timeline.isLoading && (
                  <div className="space-y-5">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <div key={index} className="flex gap-4">
                        <Skeleton className="h-6 w-6 rounded-full" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-3 w-28" />
                          <Skeleton className="h-4 w-2/3" />
                          <Skeleton className="h-3 w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {timeline.isError && <ErrorState message="Your timeline could not be loaded." onRetry={() => timeline.refetch()} />}
                {timeline.data && timeline.data.events.length === 0 && (
                  <EmptyState
                    icon={<FileText aria-hidden="true" className="h-4 w-4" />}
                    title="No clinical history yet"
                    description="When you visit a network hospital, consultations, prescriptions and lab reports will appear here automatically."
                    action={<LinkButton to="/book" variant="secondary" size="sm">Book your first visit</LinkButton>}
                  />
                )}
                {timeline.data && timeline.data.events.length > 0 && (
                  <TimelineList events={timeline.data.events} limit={6} />
                )}
              </div>
            </section>

            <aside className="space-y-6">
              <section className="border border-grey-line bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-grey-line px-4 py-3">
                  <p className="inline-flex items-center gap-2 text-[12px] font-bold text-navy">
                    <ShieldCheck aria-hidden="true" className="h-4 w-4 text-blue" /> Consent
                  </p>
                  <Link to="/app/consents" className="text-[10px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy">
                    Manage
                  </Link>
                </div>
                <div className="px-4 py-4">
                  <p className="text-[26px] font-extrabold leading-none tracking-[-0.05em] text-navy">
                    {consents.isLoading ? "—" : activeConsents.length}
                  </p>
                  <p className="mt-1 text-[12px] text-grey">
                    active {activeConsents.length === 1 ? "grant" : "grants"} to doctors and hospitals
                  </p>
                  {activeConsents.length > 0 ? (
                    <ul className="mt-3 space-y-2 border-t border-grey-line pt-3">
                      {activeConsents.slice(0, 3).map((consent) => (
                        <li key={consent.id} className="flex items-start justify-between gap-3 text-[11px]">
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-navy">{consent.target_name}</span>
                            <span className="text-grey-light">{consent.scope_display}</span>
                          </span>
                          <span className="shrink-0 text-grey-light">to {formatDate(consent.expires_at)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 border-t border-grey-line pt-3 text-[11px] leading-relaxed text-grey-light">
                      No doctor outside your treating hospital can see your history until you grant consent.
                    </p>
                  )}
                </div>
              </section>

              <section className="border border-grey-line bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-grey-line px-4 py-3">
                  <p className="inline-flex items-center gap-2 text-[12px] font-bold text-navy">
                    <History aria-hidden="true" className="h-4 w-4 text-blue" /> Recent access
                  </p>
                  <Link to="/app/access-log" className="text-[10px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy">
                    All
                  </Link>
                </div>
                <ul className="divide-y divide-grey-line/70">
                  {audit.isLoading &&
                    Array.from({ length: 3 }).map((_, index) => (
                      <li key={index} className="px-4 py-3">
                        <Skeleton className="h-3 w-2/3" />
                        <Skeleton className="mt-1.5 h-3 w-1/2" />
                      </li>
                    ))}
                  {recentAudit.map((entry) => (
                    <li key={entry.id} className="px-4 py-3">
                      <p className="text-[11px] font-semibold text-navy">{entry.action_display}</p>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-grey">{entry.description}</p>
                      <p className="mt-0.5 text-[10px] text-grey-light">
                        {entry.actor_name} · {formatRelative(entry.created_at)}
                        {entry.is_emergency ? " · emergency" : ""}
                      </p>
                    </li>
                  ))}
                  {audit.data?.results.length === 0 && (
                    <li className="px-4 py-4 text-[11px] text-grey-light">No access recorded yet.</li>
                  )}
                </ul>
              </section>

              <section className="border border-grey-line bg-blue-tint p-4">
                <p className="inline-flex items-center gap-2 text-[12px] font-bold text-navy">
                  <Stethoscope aria-hidden="true" className="h-4 w-4 text-blue" /> A second opinion?
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-grey">
                  Share your record with a specialist at another network hospital by granting scoped,
                  time-limited consent.
                </p>
                <Link to="/app/consents" className="mt-2.5 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy">
                  Grant consent <ArrowRight aria-hidden="true" className="h-3 w-3" />
                </Link>
              </section>
            </aside>
          </div>
        </>
      )}
    </>
  );
}

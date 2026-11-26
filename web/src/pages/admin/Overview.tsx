import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Stethoscope,
  UserRound,
  UsersRound,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useAuth } from "../../lib/auth";
import { formatDate, formatTime } from "../../lib/format";
import { useAnalytics } from "../../lib/useWorkspace";
import {
  EmptyState,
  ErrorState,
  LinkButton,
  PageHeader,
  Skeleton,
  Stat,
  StatBand,
  StatusChip,
} from "../../components/ui";

export function AdminOverview() {
  const { user } = useAuth();
  const analytics = useAnalytics();
  const isNetwork = user?.role === "super_admin";

  return (
    <>
      <PageHeader
        eyebrow={isNetwork ? "Network operations" : "Hospital operations"}
        title={analytics.data ? `${analytics.data.hospital_name} at a glance.` : "Operations at a glance."}
        description="Appointments, departments and care activity across your scope. Figures are calculated from live records."
        actions={
          <>
            <LinkButton to="/app/admin/appointments" variant="secondary" size="sm">
              <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" /> Appointments
            </LinkButton>
            {isNetwork && (
              <LinkButton to="/app/network" variant="primary" size="sm">
                <Building2 aria-hidden="true" className="h-3.5 w-3.5" /> Network view
              </LinkButton>
            )}
          </>
        }
      />

      {analytics.isLoading && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
          <Skeleton className="h-72 w-full" />
        </div>
      )}
      {analytics.isError && (
        <ErrorState
          title="Analytics unavailable"
          message="The dashboard could not load its figures. Check that the API is running, then try again."
          onRetry={() => analytics.refetch()}
        />
      )}

      {analytics.data && (
        <>
          <section className="border-y border-grey-line py-6">
            <StatBand>
              <div className="pr-4"><Stat value={analytics.data.total_patients} label="Patients" hint="In scope" /></div>
              <div className="px-4"><Stat value={analytics.data.appointments_today} label="Today's visits" hint={`${analytics.data.appointments_total} total`} /></div>
              <div className="px-4"><Stat value={analytics.data.completed_this_month} label="Completed this month" /></div>
              <div className="pl-4"><Stat value={analytics.data.pending_guest_requests} label="Guest requests" hint="Awaiting confirmation" /></div>
            </StatBand>
          </section>

          <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
            <section aria-labelledby="weekly-appointments" className="border border-grey-line bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="eyebrow text-blue">Last seven days</p>
                  <h2 id="weekly-appointments" className="mt-1 text-[20px] font-extrabold tracking-[-0.03em] text-navy">
                    Appointment volume
                  </h2>
                </div>
                <p className="text-[11px] text-grey-light">
                  {analytics.data.doctors} doctors · {analytics.data.nurses} nurses · {analytics.data.departments} departments
                </p>
              </div>
              <div className="mt-6 h-64 w-full">
                {analytics.data.weekly.some((row) => row.appointments > 0) ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.data.weekly} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                      <CartesianGrid stroke="#E6E9ED" vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: "#58595B", fontSize: 11 }} axisLine={{ stroke: "#D7DEE5" }} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fill: "#58595B", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ border: "1px solid #D7DEE5", borderRadius: 3, fontSize: 12 }} cursor={{ fill: "#E6F0FA" }} />
                      <Bar dataKey="appointments" name="Appointments" fill="#005EB8" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState
                    icon={<CalendarDays aria-hidden="true" className="h-4 w-4" />}
                    title="No appointments this week"
                    description="Booked visits will appear as bars once patients schedule consultations."
                  />
                )}
              </div>
            </section>

            <aside className="space-y-6">
              <section className="border border-grey-line bg-white">
                <div className="border-b border-grey-line px-5 py-3.5">
                  <h2 className="text-[14px] font-bold text-navy">Department activity</h2>
                </div>
                {analytics.data.department_breakdown.length === 0 ? (
                  <div className="p-5"><EmptyState icon={<Stethoscope aria-hidden="true" className="h-4 w-4" />} title="No activity yet" description="Departments will appear here once appointments are booked." tone="plain" /></div>
                ) : (
                  <ul className="divide-y divide-grey-line/70">
                    {analytics.data.department_breakdown.slice(0, 8).map((row) => {
                      const max = Math.max(...analytics.data!.department_breakdown.map((item) => item.count), 1);
                      return (
                        <li key={row.department} className="px-5 py-3">
                          <div className="flex items-center justify-between gap-3 text-[12px]">
                            <span className="truncate font-semibold text-navy">{row.department}</span>
                            <span className="tabular-nums text-grey">{row.count}</span>
                          </div>
                          <div className="mt-2 h-1.5 bg-blue-pale">
                            <div className="h-full bg-blue" style={{ width: `${(row.count / max) * 100}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="border border-grey-line bg-white p-5">
                <h2 className="text-[14px] font-bold text-navy">Appointment status</h2>
                <dl className="mt-4 space-y-3">
                  {Object.entries(analytics.data.status_counts).map(([status, count]) => (
                    <div key={status} className="flex items-center justify-between gap-3 border-b border-grey-line/70 pb-2 last:border-0 last:pb-0">
                      <dt className="text-[12px] text-grey">{status.replace(/_/g, " ")}</dt>
                      <dd className="text-[13px] font-bold tabular-nums text-navy">{count}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </aside>
          </div>

          <section className="mt-8" aria-labelledby="recent-visits">
            <div className="flex items-end justify-between gap-4 border-b border-grey-line pb-3">
              <div>
                <p className="eyebrow text-blue">Activity</p>
                <h2 id="recent-visits" className="mt-1 text-[20px] font-extrabold tracking-[-0.03em] text-navy">
                  Recent appointments
                </h2>
              </div>
              <Link to="/app/admin/appointments" className="shrink-0 text-[11px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy">
                View all <ArrowRight aria-hidden="true" className="inline h-3 w-3" />
              </Link>
            </div>
            {analytics.data.recent_appointments.length === 0 ? (
              <div className="mt-5"><EmptyState icon={<ClipboardCheck aria-hidden="true" className="h-4 w-4" />} title="No recent visits" description="Appointments will appear here as patients book and attend consultations." /></div>
            ) : (
              <div className="mt-5 table-wrap border border-grey-line bg-white">
                <table className="data-table">
                  <thead><tr><th>Patient</th><th>Doctor</th><th>Department</th><th>When</th><th>Status</th></tr></thead>
                  <tbody>
                    {analytics.data.recent_appointments.map((appointment) => (
                      <tr key={appointment.id}>
                        <td className="font-semibold">{appointment.patient}</td>
                        <td>{appointment.doctor}</td>
                        <td>{appointment.department || "—"}</td>
                        <td className="whitespace-nowrap">{formatDate(appointment.scheduled_at)} · {formatTime(appointment.scheduled_at)}</td>
                        <td><StatusChip status={appointment.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <Link to="/app/admin/staff" className="flex items-center gap-3 border border-grey-line bg-white px-5 py-4 transition-colors hover:border-blue">
              <UsersRound aria-hidden="true" className="h-4 w-4 text-blue" />
              <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-navy">Manage staff</span>
            </Link>
            <Link to="/app/admin/departments" className="flex items-center gap-3 border border-grey-line bg-white px-5 py-4 transition-colors hover:border-blue">
              <Building2 aria-hidden="true" className="h-4 w-4 text-blue" />
              <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-navy">Departments</span>
            </Link>
            <Link to="/app/admin/audit" className="flex items-center gap-3 border border-grey-line bg-white px-5 py-4 transition-colors hover:border-blue">
              <UserRound aria-hidden="true" className="h-4 w-4 text-blue" />
              <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-navy">Audit trail</span>
            </Link>
          </div>
        </>
      )}
    </>
  );
}

import { useState } from "react";
import { Search, ShieldAlert } from "lucide-react";

import { formatDateTime } from "../../lib/format";
import { useAuditLogs, useAuditSummary } from "../../lib/useWorkspace";
import {
  EmptyState,
  ErrorState,
  Input,
  Notice,
  PageHeader,
  Skeleton,
  Stat,
  StatBand,
  StatusChip,
} from "../../components/ui";

export function AuditPage() {
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [action, setAction] = useState("");
  const [emergency, setEmergency] = useState(false);
  const summary = useAuditSummary();

  const params: Record<string, string> = {};
  if (term) params.search = term;
  if (action) params.action = action;
  if (emergency) params.is_emergency = "true";
  const logs = useAuditLogs(params);

  return (
    <>
      <PageHeader
        eyebrow="Governance"
        title="Audit trail."
        description="A role-scoped, append-only record of record views, consent changes, bookings and denied access attempts."
      />

      {summary.data && (
        <section className="border-y border-grey-line py-6">
          <StatBand>
            <div className="pr-4"><Stat value={summary.data.total} label="Total events" /></div>
            <div className="px-4"><Stat value={summary.data.last_30_days} label="Last 30 days" /></div>
            <div className="px-4"><Stat value={summary.data.emergency_accesses} label="Emergency accesses" /></div>
            <div className="pl-4"><Stat value={summary.data.denied_attempts} label="Denied attempts" /></div>
          </StatBand>
        </section>
      )}

      <form
        onSubmit={(event) => { event.preventDefault(); setTerm(search.trim()); }}
        className="flex flex-col gap-3 border-b border-grey-line py-5 sm:flex-row sm:items-end"
      >
        <div className="relative flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-grey-light" />
          <Input
            aria-label="Search audit log"
            className="pl-10"
            placeholder="Description, actor or unified ID"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="sm:w-56">
          <label className="label" htmlFor="audit-action">Action</label>
          <select id="audit-action" className="input" value={action} onChange={(event) => setAction(event.target.value)}>
            <option value="">All actions</option>
            {(summary.data?.by_action ?? []).map((row) => <option key={row.action} value={row.action}>{row.action.replace(/_/g, " ")}</option>)}
          </select>
        </div>
        <label className="inline-flex items-center gap-2 pb-3 text-[12px] font-semibold text-navy">
          <input type="checkbox" checked={emergency} onChange={(event) => setEmergency(event.target.checked)} className="h-4 w-4 accent-blue" />
          Emergency only
        </label>
        <button type="submit" className="mb-0 inline-flex h-11 items-center rounded-[3px] border border-navy bg-navy px-5 text-[11px] font-bold uppercase tracking-[0.08em] text-white hover:bg-navy-deep">
          Apply
        </button>
      </form>

      <div className="mt-6">
        {logs.isLoading && <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>}
        {logs.isError && <ErrorState message="The audit trail could not be loaded." onRetry={() => logs.refetch()} />}
        {logs.data?.results.length === 0 && (
          <EmptyState title="No matching events" description="Clear the filters to see the full audit trail for your scope." />
        )}
        {logs.data && logs.data.results.length > 0 && (
          <>
            <p className="mb-3 text-[12px] text-grey-light">{logs.data.count} event{logs.data.count === 1 ? "" : "s"}</p>
            <div className="table-wrap border border-grey-line bg-white">
              <table className="data-table">
                <thead><tr><th>When</th><th>Action</th><th>Actor</th><th>Patient</th><th>Detail</th><th>Hospital</th></tr></thead>
                <tbody>
                  {logs.data.results.map((row) => (
                    <tr key={row.id}>
                      <td className="whitespace-nowrap">{formatDateTime(row.created_at)}</td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusChip status={row.is_emergency ? "denied" : row.action} label={row.action_display} />
                          {row.is_emergency && <ShieldAlert aria-hidden="true" className="h-3.5 w-3.5 text-red" aria-label="Emergency access" />}
                        </div>
                      </td>
                      <td>
                        <span className="font-semibold">{row.actor_name}</span>
                        <span className="block text-[10px] text-grey-light">{row.actor_role || "—"}</span>
                      </td>
                      <td>
                        <span>{row.patient_unified_id || "—"}</span>
                        <span className="block text-[10px] text-grey-light">{row.patient_name || ""}</span>
                      </td>
                      <td className="max-w-[340px]">{row.description}</td>
                      <td>{row.hospital_name || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="mt-6">
        <Notice>
          Emergency access is time-limited to 12 hours, requires a written reason and is flagged here.
          The trail is designed with privacy-by-design principles; it is not a certification under any
          national health-data standard.
        </Notice>
      </div>
    </>
  );
}

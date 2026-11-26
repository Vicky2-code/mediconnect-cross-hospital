import { useMemo, useState } from "react";
import { Search, ShieldAlert, ShieldCheck, History } from "lucide-react";

import { formatDateTime } from "../../lib/format";
import { useMyAudit, useMyAuditSummary } from "../../lib/usePatient";
import {
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Skeleton,
  Stat,
  StatBand,
  StatusChip,
} from "../../components/ui";

export function AccessLogPage() {
  const audit = useMyAudit();
  const summary = useMyAuditSummary();
  const [search, setSearch] = useState("");
  const [emergencyOnly, setEmergencyOnly] = useState(false);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (audit.data?.results ?? []).filter((row) => {
      if (emergencyOnly && !row.is_emergency) return false;
      if (!term) return true;
      return `${row.actor_name} ${row.action_display} ${row.description} ${row.hospital_name ?? ""} ${row.patient_unified_id ?? ""}`
        .toLowerCase()
        .includes(term);
    });
  }, [audit.data, search, emergencyOnly]);

  return (
    <>
      <PageHeader
        eyebrow="Transparency"
        title="Who accessed your record."
        description="Every view, grant, revoke and denied attempt is written to an append-only audit trail. You can see all of it here."
      />

      {summary.data && (
        <section className="border-y border-grey-line py-6">
          <StatBand>
            <div className="pr-4">
              <Stat value={summary.data.total} label="Total events" />
            </div>
            <div className="px-4">
              <Stat value={summary.data.last_30_days} label="Last 30 days" />
            </div>
            <div className="px-4">
              <Stat value={summary.data.emergency_accesses} label="Emergency accesses" />
            </div>
            <div className="pl-4">
              <Stat value={summary.data.denied_attempts} label="Denied attempts" />
            </div>
          </StatBand>
        </section>
      )}

      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-80">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-grey-light" />
          <Input
            aria-label="Search access log"
            placeholder="Search by name, action or hospital"
            className="h-10 pl-9 text-[13px]"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-navy">
          <input
            type="checkbox"
            checked={emergencyOnly}
            onChange={(event) => setEmergencyOnly(event.target.checked)}
            className="h-4 w-4 rounded-[2px] border-grey-line accent-blue"
          />
          Emergency access only
        </label>
      </div>

      {audit.isLoading && (
        <div className="mt-6 space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-16 w-full" />
          ))}
        </div>
      )}
      {audit.isError && (
        <div className="mt-6">
          <ErrorState message="The access log could not be loaded." onRetry={() => audit.refetch()} />
        </div>
      )}
      {!audit.isLoading && rows.length === 0 && (
        <div className="mt-6">
          <EmptyState
            icon={<History aria-hidden="true" className="h-4 w-4" />}
            title="No events match"
            description="Clear the filter to see the full access history for your record."
          />
        </div>
      )}

      {rows.length > 0 && (
        <div className="mt-6 table-wrap border border-grey-line bg-white">
          <table className="data-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Action</th>
                <th>Actor</th>
                <th>Detail</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap text-[12px] text-grey">{formatDateTime(row.created_at)}</td>
                  <td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusChip status={row.is_emergency ? "denied" : row.action} label={row.action_display} />
                      {row.is_emergency && (
                        <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.07em] text-red">
                          <ShieldAlert aria-hidden="true" className="h-3 w-3" /> Break-glass
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="text-[12px] font-semibold">
                    {row.actor_name || "System"}
                    {row.actor_role && <span className="block text-[10px] font-normal text-grey-light">{row.actor_role}</span>}
                  </td>
                  <td className="max-w-[380px] text-[12px] text-grey">{row.description}</td>
                  <td className="text-[12px] text-grey">
                    {row.hospital_name || "—"}
                    {row.ip_address && <span className="block text-[10px] text-grey-light">{row.ip_address}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-6 flex items-start gap-3 border border-grey-line bg-blue-tint px-4 py-3.5">
        <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
        <p className="text-[12px] leading-relaxed text-grey">
          Emergency access is time-limited to 12 hours, requires a written reason, and is flagged here.
          Denied attempts are recorded too. This is designed with privacy-by-design principles — it is
          not a certification under any national health-data standard.
        </p>
      </div>
    </>
  );
}

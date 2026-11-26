import {
  Activity,
  CalendarCheck,
  FileText,
  Pill,
  Syringe,
  type LucideIcon,
} from "lucide-react";

import { formatDate } from "../lib/format";
import type { TimelineEvent } from "../types/api";
import { cn } from "./ui";

const ICONS: Record<TimelineEvent["type"], LucideIcon> = {
  encounter: Activity,
  prescription: Pill,
  lab_report: FileText,
  vaccination: Syringe,
  appointment: CalendarCheck,
};

const LABELS: Record<TimelineEvent["type"], string> = {
  encounter: "Consultation",
  prescription: "Prescription",
  lab_report: "Lab report",
  vaccination: "Vaccination",
  appointment: "Appointment",
};

export function EventIcon({ type, className }: { type: TimelineEvent["type"]; className?: string }) {
  const Icon = ICONS[type] ?? Activity;
  return <Icon aria-hidden="true" className={cn("h-4 w-4", className)} strokeWidth={1.6} />;
}

export function TimelineList({ events, limit }: { events: TimelineEvent[]; limit?: number }) {
  const rows = limit ? events.slice(0, limit) : events;
  return (
    <ol className="relative border-l border-grey-line pl-0">
      {rows.map((event) => (
        <li key={`${event.type}-${event.id}`} className="relative pb-7 pl-8 last:pb-0">
          <span className="absolute -left-[13px] top-0 flex h-[26px] w-[26px] items-center justify-center rounded-full border border-grey-line bg-white text-blue">
            <EventIcon type={event.type} className="h-3.5 w-3.5" />
          </span>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-grey-light">
              {LABELS[event.type]} · {formatDate(event.date)}
            </p>
            {event.status && (
              <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-grey-light">
                {event.status.replace(/_/g, " ")}
              </span>
            )}
          </div>
          <p className="mt-1 text-[15px] font-bold tracking-[-0.01em] text-navy">{event.title}</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-grey">{event.subtitle}</p>

          {event.type === "encounter" && !!event.metadata.diagnoses?.length && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {event.metadata.diagnoses.map((diagnosis) => (
                <span
                  key={diagnosis}
                  className="rounded-[2px] border border-blue/20 bg-blue-tint px-2 py-0.5 text-[10px] font-semibold text-navy"
                >
                  {diagnosis}
                </span>
              ))}
            </div>
          )}

          {event.type === "prescription" && !!event.metadata.medicines?.length && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-grey-light">
              {event.metadata.medicines.slice(0, 4).join(" · ")}
              {event.metadata.medicines.length > 4 ? ` +${event.metadata.medicines.length - 4} more` : ""}
            </p>
          )}

          {event.hospital && (
            <p className="mt-1.5 text-[11px] text-grey-light">
              {event.hospital}
              {event.clinician ? ` · ${event.clinician}` : ""}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

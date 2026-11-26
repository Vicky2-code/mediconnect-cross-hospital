import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Bell,
  BellRing,
  CalendarDays,
  CheckCheck,
  FileText,
  FlaskConical,
  Pill,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import { api, errorDetail } from "../../lib/api";
import { formatRelative } from "../../lib/format";
import { useNotifications } from "../../lib/usePatient";
import type { Notification } from "../../types/api";
import {
  Button,
  EmptyState,
  ErrorState,
  Notice,
  PageHeader,
  Skeleton,
  Tabs,
  cn,
} from "../../components/ui";

const ICONS: Record<Notification["type"], LucideIcon> = {
  appointment: CalendarDays,
  consent: ShieldCheck,
  lab: FlaskConical,
  prescription: Pill,
  system: Bell,
};

const LINK_MAP: Record<string, string> = {
  "/records": "/app/records",
  "/appointments": "/app/appointments",
  "/consents": "/app/consents",
  "/access-log": "/app/access-log",
  "/doctor/patients": "/app/doctor/patients",
  "/doctor/queue": "/app/queue",
  "/admin": "/app/admin",
  "/admin/messages": "/app/admin/messages",
  "/admin/guest-requests": "/app/admin/appointments?tab=guest",
};

function workspaceLink(link: string) {
  if (link.startsWith("/app/")) return link;
  return LINK_MAP[link] ?? (link.startsWith("/") ? `/app${link}` : link);
}

export function NotificationsPage() {
  const notifications = useNotifications();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("all");
  const [actionError, setActionError] = useState<string | null>(null);

  const readOne = useMutation({
    mutationFn: async (id: string) => api.post(`/notifications/${id}/read/`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    onError: (error) => setActionError(errorDetail(error)),
  });

  const readAll = useMutation({
    mutationFn: async () => api.post("/notifications/read-all/"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
    onError: (error) => setActionError(errorDetail(error)),
  });

  const rows = useMemo(() => {
    const all = notifications.data?.results ?? [];
    if (tab === "unread") return all.filter((row) => !row.is_read);
    if (tab === "appointment") return all.filter((row) => row.type === "appointment");
    if (tab === "consent") return all.filter((row) => row.type === "consent");
    return all;
  }, [notifications.data, tab]);

  const unread = (notifications.data?.results ?? []).filter((row) => !row.is_read).length;

  return (
    <>
      <PageHeader
        eyebrow="Inbox"
        title="Notifications."
        description="Updates about appointments, shared records, lab results and account security."
        actions={
          <Button
            variant="secondary"
            size="sm"
            disabled={unread === 0 || readAll.isPending}
            loading={readAll.isPending}
            onClick={() => readAll.mutate()}
          >
            <CheckCheck aria-hidden="true" className="h-3.5 w-3.5" /> Mark all as read
          </Button>
        }
      />

      {actionError && (
        <div className="mb-5">
          <Notice tone="error" onDismiss={() => setActionError(null)}>{actionError}</Notice>
        </div>
      )}

      <Tabs
        label="Notification filters"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "all", label: "All", count: notifications.data?.results.length },
          { id: "unread", label: "Unread", count: unread },
          { id: "appointment", label: "Appointments" },
          { id: "consent", label: "Consent" },
        ]}
      />

      <div className="mt-6">
        {notifications.isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="border border-grey-line bg-white px-5 py-4">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="mt-2 h-4 w-2/3" />
                <Skeleton className="mt-2 h-3 w-1/2" />
              </div>
            ))}
          </div>
        )}

        {notifications.isError && (
          <ErrorState
            message="Notifications could not be loaded. Check the API connection and try again."
            onRetry={() => notifications.refetch()}
          />
        )}

        {!notifications.isLoading && !notifications.isError && rows.length === 0 && (
          <EmptyState
            icon={<BellRing aria-hidden="true" className="h-4 w-4" />}
            title={tab === "unread" ? "You're all caught up" : "No notifications yet"}
            description={
              tab === "unread"
                ? "There are no unread updates. New appointment and record activity will appear here."
                : "Activity across your appointments and shared records will be shown here."
            }
          />
        )}

        <ul className="divide-y divide-grey-line border-y border-grey-line bg-white">
          {rows.map((notification) => {
            const Icon = ICONS[notification.type] ?? Bell;
            return (
              <li
                key={notification.id}
                className={cn("px-5 py-4", !notification.is_read && "border-l-[3px] border-l-blue bg-blue-tint/40")}
              >
                <div className="flex items-start gap-4">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-blue/20 bg-white text-blue">
                    <Icon aria-hidden="true" className="h-4 w-4" strokeWidth={1.7} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <p className="text-[14px] font-bold tracking-[-0.01em] text-navy">{notification.title}</p>
                      <p className="text-[11px] text-grey-light">{formatRelative(notification.created_at)}</p>
                    </div>
                    <p className="mt-1 max-w-[75ch] text-[13px] leading-relaxed text-grey">{notification.message}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-grey-light">
                        {notification.type_display}
                      </span>
                      {notification.link && (
                        <Link
                          to={workspaceLink(notification.link)}
                          className="text-[11px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy"
                        >
                          Open notification
                        </Link>
                      )}
                      {!notification.is_read && (
                        <button
                          type="button"
                          onClick={() => readOne.mutate(notification.id)}
                          disabled={readOne.isPending}
                          className="text-[11px] font-bold uppercase tracking-[0.08em] text-blue hover:text-navy disabled:opacity-50"
                        >
                          Mark as read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Mail } from "lucide-react";

import { api, errorDetail } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import { useMessages } from "../../lib/useWorkspace";
import type { ContactMessage } from "../../types/api";
import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Notice,
  PageHeader,
  Skeleton,
  StatusChip,
  Tabs,
} from "../../components/ui";

export function MessagesPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("all");
  const [selected, setSelected] = useState<ContactMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const messages = useMessages();

  const resolve = useMutation({
    mutationFn: async (message: ContactMessage) => api.post(`/admin/messages/${message.id}/resolve/`),
    onSuccess: (_, message) => {
      queryClient.invalidateQueries();
      setSelected(null);
      setNotice(`Message from ${message.name} marked resolved.`);
    },
    onError: (mutationError) => setError(errorDetail(mutationError)),
  });

  const rows = (messages.data?.results ?? []).filter((message) => tab === "all" || message.status === tab);
  const counts = {
    new: (messages.data?.results ?? []).filter((message) => message.status === "new").length,
    in_progress: (messages.data?.results ?? []).filter((message) => message.status === "in_progress").length,
    resolved: (messages.data?.results ?? []).filter((message) => message.status === "resolved").length,
  };

  return (
    <>
      <PageHeader
        eyebrow="Correspondence"
        title="Messages."
        description="Questions submitted through the public contact form. Resolve a message after you have responded to the sender."
      />

      {error && <div className="mb-5"><Notice tone="error" onDismiss={() => setError(null)}>{error}</Notice></div>}
      {notice && <div className="mb-5"><Notice tone="success" onDismiss={() => setNotice(null)}>{notice}</Notice></div>}

      <Tabs
        label="Message status"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "all", label: "All", count: messages.data?.results.length },
          { id: "new", label: "New", count: counts.new },
          { id: "in_progress", label: "In progress", count: counts.in_progress },
          { id: "resolved", label: "Resolved", count: counts.resolved },
        ]}
      />

      <div className="mt-6">
        {messages.isLoading && <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>}
        {messages.isError && <ErrorState message="Messages could not be loaded." onRetry={() => messages.refetch()} />}
        {!messages.isLoading && rows.length === 0 && (
          <EmptyState
            icon={<Mail aria-hidden="true" className="h-4 w-4" />}
            title="No messages here"
            description="Contact form submissions for your hospital will appear here. Change the filter to see other messages."
          />
        )}
        {rows.length > 0 && (
          <ul className="divide-y divide-grey-line border border-grey-line bg-white">
            {rows.map((message) => (
              <li key={message.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[14px] font-bold text-navy">{message.subject}</p>
                    <StatusChip status={message.status} />
                  </div>
                  <p className="mt-1 text-[12px] text-grey">
                    {message.name} · {message.email}
                    {message.hospital_name ? ` · ${message.hospital_name}` : ""}
                  </p>
                  <p className="mt-1 max-w-[70ch] truncate text-[11px] text-grey-light">{message.message}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-grey-light">{formatDateTime(message.created_at)}</span>
                  <Button variant="secondary" size="sm" onClick={() => setSelected(message)}>
                    {message.status === "resolved" ? "View" : "Review"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.subject ?? "Message"}
        description={selected ? `From ${selected.name} · ${selected.email}${selected.phone ? ` · ${selected.phone}` : ""}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSelected(null)}>Close</Button>
            {selected?.status !== "resolved" && (
              <Button loading={resolve.isPending} onClick={() => selected && resolve.mutate(selected)}>
                <CheckCircle2 aria-hidden="true" className="h-4 w-4" /> Mark resolved
              </Button>
            )}
          </>
        }
      >
        {selected && (
          <>
            <dl className="mb-4 grid gap-3 text-[12px] sm:grid-cols-2">
              <div><dt className="eyebrow text-grey-light">Received</dt><dd className="mt-1 font-semibold text-navy">{formatDateTime(selected.created_at)}</dd></div>
              <div><dt className="eyebrow text-grey-light">Hospital</dt><dd className="mt-1 font-semibold text-navy">{selected.hospital_name || "Not specified"}</dd></div>
            </dl>
            <p className="whitespace-pre-line border-t border-grey-line pt-4 text-[13px] leading-relaxed text-grey">{selected.message}</p>
            <p className="mt-4 text-[11px] text-grey-light">Reply to {selected.email} using your hospital's normal email channel. This inbox does not send replies.</p>
          </>
        )}
      </Dialog>
    </>
  );
}

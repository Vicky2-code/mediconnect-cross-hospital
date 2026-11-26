import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react-native";
import React from "react";
import { RefreshControl, StyleSheet, Text, View } from "react-native";

import { AsyncContent, Badge, Card, ChoiceGroup, MutedText, PageHeader, Screen, SectionCard } from "@/components/ui";
import { auditApi } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";

type Filter = "all" | "emergency";

export default function AccessLogScreen() {
  const [filter, setFilter] = React.useState<Filter>("all");
  const [action, setAction] = React.useState("");

  const logsQuery = useQuery({
    queryKey: queryKeys.auditLogs({ filter, action }),
    queryFn: () =>
      auditApi.list({
        is_emergency: filter === "emergency" ? true : undefined,
        action: action || undefined,
        limit: 100,
      }),
  });
  const summaryQuery = useQuery({
    queryKey: queryKeys.auditSummary,
    queryFn: auditApi.summary,
  });

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={logsQuery.isFetching || summaryQuery.isFetching}
          onRefresh={() => {
            void logsQuery.refetch();
            void summaryQuery.refetch();
          }}
          tintColor={colors.blue}
        />
      }
      header={
        <PageHeader
          title="Access log"
          subtitle="Every view, export, and emergency access is recorded here."
          meta="Audit trail"
        />
      }
    >
      <Card style={styles.summaryCard}>
        <View style={styles.summaryIcon}>
          <ShieldCheck size={20} color={colors.blue} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={typography.subtitle}>Designed with privacy-by-design principles</Text>
          <MutedText style={styles.summaryMeta}>
            {summaryQuery.isPending
              ? "Loading access summary"
              : summaryQuery.data
                ? `${summaryQuery.data.total} recorded events`
                : "Access summary unavailable"}
          </MutedText>
        </View>
      </Card>

      <Card>
        <ChoiceGroup
          label="Show"
          value={filter}
          options={[
            { value: "all", label: "All activity" },
            { value: "emergency", label: "Emergency access" },
          ]}
          onChange={setFilter}
        />
        <ChoiceGroup
          label="Action"
          value={action}
          options={[
            { value: "", label: "Any action" },
            { value: "record_accessed", label: "Record viewed" },
            { value: "export", label: "Export" },
            { value: "emergency_access", label: "Emergency" },
            { value: "access_denied", label: "Denied" },
          ]}
          onChange={setAction}
        />
      </Card>

      <SectionCard title="Activity" subtitle="Most recent entries first">
        <AsyncContent
          loading={logsQuery.isPending}
          error={logsQuery.error}
          onRetry={() => void logsQuery.refetch()}
          isEmpty={(logsQuery.data?.results.length ?? 0) === 0}
          emptyTitle="No access events"
          emptyMessage="No recorded activity matches these filters."
          skeletonLines={5}
        >
          {logsQuery.data?.results.map((log) => (
            <View key={log.id} style={styles.row}>
              <View style={styles.rowTop}>
                <Text style={typography.subtitle}>{log.action_display || log.action}</Text>
                <Badge
                  label={log.is_emergency ? "Emergency" : log.resource_type || "Event"}
                  tone={log.is_emergency ? "red" : "neutral"}
                />
              </View>
              <MutedText style={styles.rowMeta}>
                {log.actor_name || "System"} · {log.patient_name || "No patient"}
                {log.patient_unified_id ? ` (${log.patient_unified_id})` : ""}
              </MutedText>
              {log.description ? <MutedText style={styles.description}>{log.description}</MutedText> : null}
              <MutedText style={styles.rowMeta}>{formatDateTime(log.created_at)}</MutedText>
            </View>
          ))}
        </AsyncContent>
      </SectionCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summaryCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.tint },
  summaryIcon: { width: 36, height: 36, borderRadius: 3, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
  summaryMeta: { marginTop: spacing.xs },
  row: { paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  rowTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.sm },
  rowMeta: { marginTop: spacing.xs, fontSize: 12 },
  description: { marginTop: spacing.sm, color: colors.navyInk },
});

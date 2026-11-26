import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ClipboardList, RefreshCw } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { AsyncContent, Badge, Button, Card, ErrorState, MutedText, PageHeader, Screen, SectionCard } from "@/components/ui";
import { appointmentsApi } from "@/lib/api";
import { dateInputValue, formatDateTime, formatTime } from "@/lib/format";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";
import type { Appointment } from "@/types/api";

export default function QueueScreen() {
  const { user } = useAuth();
  const [date, setDate] = useState(() => dateInputValue());
  const queryClient = useQueryClient();

  const queueQuery = useQuery({
    queryKey: [...queryKeys.appointmentQueue, date] as const,
    queryFn: () => appointmentsApi.queue(date),
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => appointmentsApi.complete(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.appointmentQueue }),
        queryClient.invalidateQueries({ queryKey: ["appointments"] as const }),
        queryClient.invalidateQueries({ queryKey: queryKeys.appointmentSummary }),
      ]);
    },
  });

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={queueQuery.isFetching}
          onRefresh={() => void queueQuery.refetch()}
          tintColor={colors.blue}
        />
      }
      header={
        <PageHeader
          title="Clinic queue"
          subtitle={user?.hospital_name ? `Today’s appointments at ${user.hospital_name}` : "Appointments assigned to you."}
          meta={date}
        />
      }
    >
      <Card>
        <View style={styles.dateRow}>
          <View style={{ flex: 1 }}>
            <Text style={typography.label}>Queue date</Text>
            <Text style={typography.subtitle}>{date}</Text>
            <MutedText style={styles.meta}>Use YYYY-MM-DD to review another day.</MutedText>
          </View>
          <Button
            label="Today"
            variant="secondary"
            icon={<RefreshCw size={15} color={colors.navy} />}
            onPress={() => setDate(dateInputValue())}
          />
        </View>
      </Card>

      {completeMutation.isError ? <ErrorState error={completeMutation.error} /> : null}

      <SectionCard title="Appointments" subtitle="Mark completed visits as you see them">
        <AsyncContent
          loading={queueQuery.isPending}
          error={queueQuery.error}
          onRetry={() => void queueQuery.refetch()}
          isEmpty={(queueQuery.data?.results.length ?? 0) === 0}
          emptyTitle="No appointments in this queue"
          emptyMessage="There are no scheduled appointments for the selected date."
          skeletonLines={4}
        >
          {queueQuery.data?.results.map((appointment) => (
            <QueueRow
              key={appointment.id}
              appointment={appointment}
              completing={completeMutation.isPending && completeMutation.variables === appointment.id}
              onComplete={() => completeMutation.mutate(appointment.id)}
            />
          ))}
        </AsyncContent>
      </SectionCard>

      <Button label="Open patient search" variant="secondary" icon={<ClipboardList size={16} color={colors.navy} />} onPress={() => router.push("/patient-search")} />
    </Screen>
  );
}

function QueueRow({
  appointment,
  completing,
  onComplete,
}: {
  appointment: Appointment;
  completing: boolean;
  onComplete: () => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.timeBlock}>
        <Text style={styles.time}>{formatTime(appointment.scheduled_at)}</Text>
        <MutedText style={styles.timeMeta}>{formatDateTime(appointment.scheduled_at).split(",")[0]}</MutedText>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={typography.subtitle}>{appointment.patient_name || "Patient"}</Text>
        <MutedText style={styles.meta}>
          {appointment.doctor_name || "Doctor"}
          {appointment.department_name ? ` · ${appointment.department_name}` : ""}
        </MutedText>
        <View style={styles.badges}>
          <Badge label={appointment.status.replace(/_/g, " ")} tone={appointment.status === "completed" ? "green" : "blue"} />
          <Badge label={appointment.patient_unified_id || appointment.patient || "Patient"} tone="neutral" mono />
        </View>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/appointments/${appointment.id}`)}
            style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}
          >
            <Text style={styles.linkText}>View details</Text>
          </Pressable>
          {appointment.status !== "completed" && appointment.status !== "cancelled" ? (
            <Button label="Complete" variant="secondary" loading={completing} onPress={onComplete} style={styles.complete} />
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dateRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  meta: { marginTop: spacing.xs, fontSize: 12 },
  row: { flexDirection: "row", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  timeBlock: { width: 72, alignItems: "flex-start" },
  time: { color: colors.navy, fontSize: 17, fontWeight: "700" },
  timeMeta: { fontSize: 11 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, marginTop: spacing.sm },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.md },
  link: { paddingVertical: 4 },
  linkText: { color: colors.blue, fontSize: 13, fontWeight: "600" },
  complete: { minHeight: 34, paddingHorizontal: spacing.md },
});

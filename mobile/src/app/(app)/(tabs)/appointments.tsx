import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { CalendarDays, Clock } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { isStaff, useAuth } from "@/auth/AuthContext";
import { AsyncContent, Button, Card, ChoiceGroup, MutedText, PageHeader, Screen, StatusBadge } from "@/components/ui";
import { appointmentsApi } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";
import type { AppointmentStatus } from "@/types/api";

type StatusFilter = "all" | AppointmentStatus;

const statusOptions: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "requested", label: "Requested" },
  { value: "confirmed", label: "Confirmed" },
  { value: "checked_in", label: "Checked in" },
  { value: "in_consultation", label: "In consultation" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export default function AppointmentsScreen() {
  const { user } = useAuth();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [upcomingOnly, setUpcomingOnly] = useState(false);

  const query = useQuery({
    queryKey: queryKeys.appointments({ status, upcoming: upcomingOnly }),
    queryFn: () =>
      appointmentsApi.list({
        status: status === "all" ? undefined : status,
        upcoming: upcomingOnly || undefined,
      }),
  });

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={query.isFetching} onRefresh={() => void query.refetch()} tintColor={colors.blue} />}
      header={
        <PageHeader
          title="Appointments"
          subtitle="Review upcoming visits, change a time, or cancel a booking you no longer need."
          meta={isStaff(user) ? "Staff view" : "Patient view"}
        />
      }
    >
      {isStaff(user) ? (
        <Card style={styles.queueCard}>
          <View style={styles.queueRow}>
            <Clock size={18} color={colors.blue} />
            <MutedText>Check today’s patient flow in the clinic queue.</MutedText>
          </View>
          <Button label="Open clinic queue" onPress={() => router.push("/queue")} variant="secondary" style={styles.queueButton} />
        </Card>
      ) : null}

      <Card>
        <ChoiceGroup label="Status" value={status} options={statusOptions} onChange={setStatus} />
        <ChoiceGroup
          label="Time"
          value={upcomingOnly ? "upcoming" : "allTime"}
          options={[
            { value: "allTime", label: "All dates" },
            { value: "upcoming", label: "Upcoming only" },
          ]}
          onChange={(value) => setUpcomingOnly(value === "upcoming")}
        />
      </Card>

      <AsyncContent
        loading={query.isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={(query.data?.results.length ?? 0) === 0}
        emptyTitle="No appointments found"
        emptyMessage="Adjust the filters above, or check back after a hospital schedules your next visit."
        skeletonLines={5}
      >
        {query.data?.results.map((appointment) => (
          <Pressable
            key={appointment.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/appointments/[id]", params: { id: appointment.id } })}
            style={({ pressed }) => [styles.appointmentCard, pressed && { opacity: 0.7 }]}
          >
            <View style={styles.cardTop}>
              <View style={styles.iconBox}>
                <CalendarDays size={19} color={colors.navy} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={typography.subtitle}>{appointment.doctor_name}</Text>
                <MutedText>{appointment.hospital_name}</MutedText>
              </View>
              <StatusBadge status={appointment.status} />
            </View>
            <View style={styles.details}>
              <MutedText>{formatDateTime(appointment.scheduled_at)}</MutedText>
              <MutedText>{appointment.department_name || "General consultation"}</MutedText>
              <MutedText>Token {appointment.token_number}</MutedText>
            </View>
          </Pressable>
        ))}
      </AsyncContent>
    </Screen>
  );
}

const styles = StyleSheet.create({
  queueCard: { backgroundColor: colors.tint },
  queueRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  queueButton: { marginTop: spacing.md },
  appointmentCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 3,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  iconBox: { width: 38, height: 38, borderRadius: 3, backgroundColor: colors.pale, alignItems: "center", justifyContent: "center" },
  details: { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, gap: 4 },
});

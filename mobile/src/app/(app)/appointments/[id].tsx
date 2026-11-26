import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, CalendarClock, MapPin, User } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { isAdmin, isDoctor, isStaff, useAuth } from "@/auth/AuthContext";
import { AsyncContent, Badge, Button, Card, ErrorState, KeyValue, MutedText, Screen, SectionCard, StatusBadge, TextField } from "@/components/ui";
import { appointmentsApi } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";

function idFromParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default function AppointmentDetailScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const { user } = useAuth();
  const id = idFromParam(params.id);
  const queryClient = useQueryClient();
  const [cancelMode, setCancelMode] = useState(false);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState<unknown>(null);

  const query = useQuery({
    queryKey: queryKeys.appointment(id),
    queryFn: () => appointmentsApi.get(id),
    enabled: Boolean(id),
  });

  const cancelMutation = useMutation({
    mutationFn: (cancelReason: string) => appointmentsApi.cancel(id, cancelReason),
    onSuccess: async () => {
      setCancelMode(false);
      setReason("");
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.appointment(id) }),
        queryClient.invalidateQueries({ queryKey: ["appointments"] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.appointmentSummary }),
        queryClient.invalidateQueries({ queryKey: queryKeys.appointmentQueue }),
      ]);
    },
    onError: (error) => setActionError(error),
  });

  type StatusAction = "check-in" | "start" | "complete" | "no-show";
  const statusMutation = useMutation({
    mutationFn: (action: StatusAction) => {
      if (action === "check-in") return appointmentsApi.checkIn(id);
      if (action === "start") return appointmentsApi.start(id);
      if (action === "complete") return appointmentsApi.complete(id);
      return appointmentsApi.noShow(id);
    },
    onSuccess: async () => {
      setActionError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.appointment(id) }),
        queryClient.invalidateQueries({ queryKey: ["appointments"] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.appointmentSummary }),
        queryClient.invalidateQueries({ queryKey: queryKeys.appointmentQueue }),
      ]);
    },
    onError: (error) => setActionError(error),
  });

  const appointment = query.data;
  const staff = isStaff(user);
  const canManage = staff && Boolean(appointment && !["completed", "cancelled", "no_show"].includes(appointment.status));
  const canCheckIn = canManage && Boolean(appointment && ["requested", "confirmed"].includes(appointment.status));
  const canStart = (isDoctor(user) || isAdmin(user)) && Boolean(appointment && ["confirmed", "checked_in"].includes(appointment.status));
  const canComplete = (isDoctor(user) || isAdmin(user)) && Boolean(appointment && ["checked_in", "in_consultation"].includes(appointment.status));
  const canCancel = Boolean(appointment && !["completed", "cancelled", "no_show"].includes(appointment.status));
  const canReschedule = Boolean(appointment && ["requested", "confirmed"].includes(appointment.status));

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={query.isFetching} onRefresh={() => void query.refetch()} tintColor={colors.blue} />}
      header={
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
            <ArrowLeft size={20} color={colors.white} />
          </Pressable>
          <View>
            <Text style={styles.headerLabel}>Appointment</Text>
            <Text style={styles.headerTitle}>Visit details</Text>
          </View>
        </View>
      }
    >
      <AsyncContent loading={query.isPending} error={query.error} onRetry={() => void query.refetch()} skeletonLines={6}>
        {appointment ? (
          <>
            <Card>
              <View style={styles.between}>
                <Text style={typography.title}>{appointment.doctor_name}</Text>
                <StatusBadge status={appointment.status} />
              </View>
              <MutedText style={styles.spacingSm}>{appointment.doctor_specialty || "Consultation"}</MutedText>
              <View style={styles.factRow}>
                <CalendarClock size={18} color={colors.blue} />
                <Text style={styles.factText}>{formatDateTime(appointment.scheduled_at)}</Text>
              </View>
              <View style={styles.factRow}>
                <MapPin size={18} color={colors.blue} />
                <Text style={styles.factText}>
                  {appointment.hospital_name}
                  {appointment.department_name ? ` · ${appointment.department_name}` : ""}
                </Text>
              </View>
              <View style={styles.factRow}>
                <User size={18} color={colors.blue} />
                <Text style={styles.factText}>{appointment.patient_name}</Text>
              </View>
              <View style={styles.factRow}>
                <Badge label={`Token ${appointment.token_number}`} tone="blue" />
                <Badge label={`${appointment.duration_minutes} minutes`} tone="neutral" />
              </View>
            </Card>

            <SectionCard title="Visit information" subtitle="Details supplied when the appointment was booked">
              <KeyValue label="Reason" value={appointment.reason || "Not provided"} />
              <KeyValue label="Notes" value={appointment.notes || "None"} />
              <KeyValue label="Booked on" value={formatDateTime(appointment.created_at)} />
              {appointment.checked_in_at ? <KeyValue label="Checked in" value={formatDateTime(appointment.checked_in_at)} /> : null}
              {appointment.cancelled_at ? <KeyValue label="Cancelled" value={formatDateTime(appointment.cancelled_at)} /> : null}
              {appointment.cancellation_reason ? <KeyValue label="Cancellation reason" value={appointment.cancellation_reason} /> : null}
              {appointment.wait_minutes !== null && appointment.wait_minutes !== undefined ? (
                <KeyValue label="Wait time" value={`${appointment.wait_minutes} minutes`} />
              ) : null}
            </SectionCard>

            {actionError ? <ErrorState error={actionError} onRetry={() => setActionError(null)} /> : null}

            {!cancelMode ? (
              <View style={styles.actions}>
                {canCheckIn ? (
                  <Button
                    label="Check in"
                    onPress={() => statusMutation.mutate("check-in")}
                    loading={statusMutation.isPending && statusMutation.variables === "check-in"}
                    variant="secondary"
                  />
                ) : null}
                {canStart ? (
                  <Button
                    label="Start consultation"
                    onPress={() => statusMutation.mutate("start")}
                    loading={statusMutation.isPending && statusMutation.variables === "start"}
                    variant="secondary"
                  />
                ) : null}
                {canComplete ? (
                  <Button
                    label="Complete"
                    onPress={() => statusMutation.mutate("complete")}
                    loading={statusMutation.isPending && statusMutation.variables === "complete"}
                    variant="secondary"
                  />
                ) : null}
                {canManage && !canCheckIn && !canStart && !canComplete ? (
                  <Button
                    label="Mark no-show"
                    onPress={() => statusMutation.mutate("no-show")}
                    loading={statusMutation.isPending && statusMutation.variables === "no-show"}
                    variant="danger"
                  />
                ) : null}
                {canReschedule ? (
                  <Button
                    label="Reschedule"
                    onPress={() => router.push({ pathname: "/appointment-reschedule", params: { id } })}
                    variant="secondary"
                  />
                ) : null}
                {canCancel ? (
                  <Button label="Cancel appointment" onPress={() => setCancelMode(true)} variant="danger" />
                ) : null}
              </View>
            ) : (
              <Card>
                <Text style={typography.subtitle}>Cancel this appointment?</Text>
                <MutedText style={styles.spacingSm}>Give a short reason. The care team will see it in the audit log.</MutedText>
                <View style={styles.spacingMd} />
                <TextField label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. No longer needed" multiline maxLength={300} />
                {cancelMutation.isError ? <ErrorState error={cancelMutation.error} /> : null}
                <View style={styles.actions}>
                  <Button label="Keep appointment" onPress={() => setCancelMode(false)} variant="secondary" />
                  <Button
                    label="Confirm cancellation"
                    onPress={() => cancelMutation.mutate(reason.trim() || "Cancelled by patient")}
                    loading={cancelMutation.isPending}
                    variant="danger"
                  />
                </View>
              </Card>
            )}
          </>
        ) : null}
      </AsyncContent>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.navy, paddingTop: spacing.xl, paddingBottom: spacing.xl, marginHorizontal: -spacing.lg, marginTop: -spacing.lg, paddingHorizontal: spacing.lg },
  backButton: { width: 38, height: 38, borderRadius: 3, borderWidth: 1, borderColor: colors.pale, alignItems: "center", justifyContent: "center" },
  headerLabel: { color: colors.pale, fontSize: 12 },
  headerTitle: { color: colors.white, fontSize: 22, fontWeight: "700", marginTop: 2 },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
  spacingSm: { marginTop: spacing.sm },
  spacingMd: { marginTop: spacing.md },
  factRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  factText: { flex: 1, fontSize: 14, color: colors.navyInk },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md, flexWrap: "wrap" },
});

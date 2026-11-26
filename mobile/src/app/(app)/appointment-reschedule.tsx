import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AsyncContent, Button, Card, ErrorState, MutedText, Screen, TextField } from "@/components/ui";
import { appointmentsApi } from "@/lib/api";
import { dateTimeInputValue, formatDateTime, toIsoDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";

function idFromParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default function RescheduleScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = idFromParam(params.id);
  const queryClient = useQueryClient();
  const [newTime, setNewTime] = useState(() => dateTimeInputValue(new Date(Date.now() + 24 * 60 * 60 * 1000)));
  const [validationError, setValidationError] = useState<string | null>(null);

  const appointmentQuery = useQuery({
    queryKey: queryKeys.appointment(id),
    queryFn: () => appointmentsApi.get(id),
    enabled: Boolean(id),
  });

  const mutation = useMutation({
    mutationFn: (scheduledAt: string) => appointmentsApi.reschedule(id, scheduledAt),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.appointment(id) }),
        queryClient.invalidateQueries({ queryKey: ["appointments"] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.appointmentSummary }),
        queryClient.invalidateQueries({ queryKey: queryKeys.appointmentQueue }),
      ]);
      router.back();
    },
    onError: () => setValidationError(null),
  });

  function handleReschedule() {
    if (!newTime) {
      setValidationError("Choose a new date and time.");
      return;
    }
    const parsed = new Date(newTime);
    if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
      setValidationError("Choose a date and time in the future.");
      return;
    }
    setValidationError(null);
    mutation.mutate(toIsoDateTime(newTime));
  }

  return (
    <Screen
      header={
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
            <ArrowLeft size={20} color={colors.white} />
          </Pressable>
          <View>
            <Text style={styles.headerLabel}>Appointment</Text>
            <Text style={styles.headerTitle}>Reschedule</Text>
          </View>
        </View>
      }
    >
      <AsyncContent loading={appointmentQuery.isPending} error={appointmentQuery.error} onRetry={() => void appointmentQuery.refetch()} skeletonLines={4}>
        {appointmentQuery.data ? (
          <>
            <Card style={styles.currentCard}>
              <Text style={styles.currentLabel}>Current time</Text>
              <Text style={typography.subtitle}>{formatDateTime(appointmentQuery.data.scheduled_at)}</Text>
              <MutedText style={styles.spacingSm}>{appointmentQuery.data.hospital_name}</MutedText>
            </Card>

            <Card>
              <Text style={typography.subtitle}>Choose a new time</Text>
              <MutedText style={styles.spacingSm}>Use 24-hour time, for example 2026-12-02T14:30.</MutedText>
              <View style={styles.spacingMd} />
              <TextField
                label="New date and time"
                value={newTime}
                onChangeText={setNewTime}
                placeholder="YYYY-MM-DDTHH:mm"
                autoCapitalize="none"
                error={validationError}
              />
              {mutation.isError ? <ErrorState error={mutation.error} /> : null}
              <Button label="Save new time" onPress={handleReschedule} loading={mutation.isPending} style={styles.saveButton} />
            </Card>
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
  currentCard: { backgroundColor: colors.tint },
  currentLabel: { color: colors.grey, fontSize: 12 },
  spacingSm: { marginTop: spacing.sm },
  spacingMd: { marginTop: spacing.md },
  saveButton: { marginTop: spacing.sm },
});

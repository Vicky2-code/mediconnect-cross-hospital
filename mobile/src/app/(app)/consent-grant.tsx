import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft, Building2, UserRound } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { AsyncContent, Button, Card, ChoiceGroup, ErrorState, MutedText, Screen, TextField } from "@/components/ui";
import { consentsApi, directoriesApi } from "@/lib/api";
import { dateTimeInputValue, toIsoDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";
import type { ConsentCreatePayload, ConsentScope } from "@/types/api";

type TargetType = "doctor" | "hospital";

export default function ConsentGrantScreen() {
  const queryClient = useQueryClient();
  const [targetType, setTargetType] = useState<TargetType>("doctor");
  const [search, setSearch] = useState("");
  const [scope, setScope] = useState<ConsentScope>("full_record");
  const [expiresAt, setExpiresAt] = useState(() => dateTimeInputValue(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)));
  const [reason, setReason] = useState("");
  const [targetId, setTargetId] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const doctorsQuery = useQuery({
    queryKey: queryKeys.doctors(search.trim()),
    queryFn: () => directoriesApi.doctors(search.trim() || undefined),
    enabled: targetType === "doctor",
  });
  const hospitalsQuery = useQuery({
    queryKey: queryKeys.hospitals(search.trim()),
    queryFn: () => directoriesApi.hospitals(search.trim() || undefined),
    enabled: targetType === "hospital",
  });

  const mutation = useMutation({
    mutationFn: () => {
      const payload: ConsentCreatePayload = {
        target_type: targetType,
        scope,
        expires_at: toIsoDateTime(expiresAt),
        reason: reason.trim() || undefined,
      };
      if (targetType === "doctor") payload.doctor = targetId;
      else payload.hospital = targetId;
      return consentsApi.create(payload);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["consents"] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auditSummary }),
      ]);
      router.back();
    },
  });

  const loading = targetType === "doctor" ? doctorsQuery.isPending : hospitalsQuery.isPending;
  const error = targetType === "doctor" ? doctorsQuery.error : hospitalsQuery.error;
  const retry = targetType === "doctor" ? () => void doctorsQuery.refetch() : () => void hospitalsQuery.refetch();

  function changeTargetType(next: TargetType) {
    setTargetType(next);
    setTargetId("");
  }

  function handleSubmit() {
    if (!targetId) {
      setValidationError("Choose a doctor or hospital first.");
      return;
    }
    const expiry = new Date(expiresAt);
    const maxExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    if (Number.isNaN(expiry.getTime()) || expiry.getTime() <= Date.now()) {
      setValidationError("Choose an expiry date and time in the future.");
      return;
    }
    if (expiry.getTime() > maxExpiry.getTime()) {
      setValidationError("Consent cannot exceed 12 months.");
      return;
    }
    setValidationError(null);
    mutation.mutate();
  }

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={loading} onRefresh={retry} tintColor={colors.blue} />}
      header={
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
            <ArrowLeft size={20} color={colors.white} />
          </Pressable>
          <View>
            <Text style={styles.headerLabel}>Record sharing</Text>
            <Text style={styles.headerTitle}>Grant access</Text>
          </View>
        </View>
      }
    >
      <Card>
        <ChoiceGroup
          label="Who are you sharing with?"
          value={targetType}
          options={[
            { value: "doctor", label: "Doctor" },
            { value: "hospital", label: "Hospital" },
          ]}
          onChange={changeTargetType}
        />
        <TextField label="Search" value={search} onChangeText={setSearch} placeholder={targetType === "doctor" ? "Doctor name or specialty" : "Hospital name or city"} autoCapitalize="words" />
        <ChoiceGroup
          label="Record section"
          value={scope}
          options={[
            { value: "full_record", label: "Full record" },
            { value: "encounters", label: "Consultations" },
            { value: "prescriptions", label: "Prescriptions" },
            { value: "lab_reports", label: "Lab reports" },
            { value: "appointments", label: "Appointments" },
          ]}
          onChange={setScope}
        />
      </Card>

      <Card>
        <Text style={typography.subtitle}>Choose {targetType === "doctor" ? "a doctor" : "a hospital"}</Text>
        <AsyncContent
          loading={loading}
          error={error}
          onRetry={retry}
          isEmpty={targetType === "doctor" ? (doctorsQuery.data?.results.length ?? 0) === 0 : (hospitalsQuery.data?.results.length ?? 0) === 0}
          emptyTitle="No matches"
          emptyMessage="Try a shorter search term."
          skeletonLines={4}
        >
          <View style={styles.targetList}>
            {targetType === "doctor"
              ? doctorsQuery.data?.results.map((doctor) => (
                  <TargetRow
                    key={doctor.id}
                    selected={targetId === doctor.id}
                    title={doctor.full_name}
                    subtitle={`${doctor.specialization || "General medicine"} · ${doctor.hospital_name}`}
                    onPress={() => setTargetId(doctor.id)}
                  />
                ))
              : hospitalsQuery.data?.results.map((hospital) => (
                  <TargetRow
                    key={hospital.id}
                    selected={targetId === hospital.id}
                    title={hospital.name}
                    subtitle={`${hospital.city}${hospital.state ? `, ${hospital.state}` : ""}`}
                    onPress={() => setTargetId(hospital.id)}
                  />
                ))}
          </View>
        </AsyncContent>
      </Card>

      <Card>
        <TextField label="Expires at" value={expiresAt} onChangeText={setExpiresAt} placeholder="YYYY-MM-DDTHH:mm" autoCapitalize="none" helper="Maximum 12 months from now." />
        <TextField label="Reason" value={reason} onChangeText={setReason} placeholder="Optional note for your records" multiline maxLength={500} />
        {validationError ? <Text style={styles.validationError}>{validationError}</Text> : null}
        {mutation.isError ? <ErrorState error={mutation.error} /> : null}
        <Button label="Grant access" onPress={handleSubmit} loading={mutation.isPending} disabled={!targetId} style={styles.spacingMd} />
      </Card>
    </Screen>
  );
}

function TargetRow({ selected, title, subtitle, onPress }: { selected: boolean; title: string; subtitle: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.targetRow, selected && styles.targetRowSelected, pressed && { opacity: 0.7 }]}
    >
      {targetIcon(selected)}
      <View style={{ flex: 1 }}>
        <Text style={styles.targetTitle}>{title}</Text>
        <MutedText>{subtitle}</MutedText>
      </View>
    </Pressable>
  );
}

function targetIcon(selected: boolean) {
  return selected ? <UserRound size={18} color={colors.white} /> : <Building2 size={18} color={colors.navy} />;
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.navy, paddingTop: spacing.xl, paddingBottom: spacing.xl, marginHorizontal: -spacing.lg, marginTop: -spacing.lg, paddingHorizontal: spacing.lg },
  backButton: { width: 38, height: 38, borderRadius: 3, borderWidth: 1, borderColor: colors.pale, alignItems: "center", justifyContent: "center" },
  headerLabel: { color: colors.pale, fontSize: 12 },
  headerTitle: { color: colors.white, fontSize: 22, fontWeight: "700", marginTop: 2 },
  targetList: { marginTop: spacing.md },
  targetRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, borderWidth: 1, borderColor: colors.line, borderRadius: 3, marginBottom: spacing.sm },
  targetRowSelected: { backgroundColor: colors.navy, borderColor: colors.navy },
  targetTitle: { fontSize: 15, fontWeight: "600", color: colors.navyInk },
  validationError: { color: colors.red, fontSize: 13, marginTop: spacing.sm },
  spacingMd: { marginTop: spacing.md },
});

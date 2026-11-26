import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ShieldAlert } from "lucide-react-native";
import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { BodyText, Button, Card, ErrorState, MutedText, PageHeader, Screen, SectionCard, TextField } from "@/components/ui";
import { consentsApi, patientsApi } from "@/lib/api";

import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";
import type { PatientSummary } from "@/types/api";

export default function EmergencyAccessScreen() {
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id?: string }>();
  const [unifiedId, setUnifiedId] = useState("");
  const [lookupResult, setLookupResult] = useState<PatientSummary | null>(null);
  const [reason, setReason] = useState("");
  const [lookupError, setLookupError] = useState<string | null>(null);
  const directQuery = useQuery({
    queryKey: params.id ? queryKeys.patient(params.id) : ["emergency", "none"],
    queryFn: () => patientsApi.get(params.id as string),
    enabled: Boolean(params.id),
  });
  const directPatient = directQuery.data;
  const selectedPatient = lookupResult ?? directPatient ?? null;
  const patientId = selectedPatient?.id ?? "";
  const patientName = selectedPatient?.full_name ?? "";
  const displayUnifiedId = selectedPatient?.unified_id ?? unifiedId;

  const lookupMutation = useMutation({
    mutationFn: async (id: string) => {
      const result = await patientsApi.list(id);
      const match = result.results.find((item) => item.unified_id.toUpperCase() === id.toUpperCase());
      if (!match) throw new Error("No patient record matches that patient number.");
      return match;
    },
    onSuccess: (patient) => {
      setLookupResult(patient);
      setLookupError(null);
    },
  });

  const emergencyMutation = useMutation({
    mutationFn: () => consentsApi.emergencyAccess(patientId, reason),
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["consents"] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auditSummary }),
      ]);
      router.push(`/patient/${result.consent.patient}`);
    },
  });

  function handleLookup() {
    if (!displayUnifiedId.trim()) {
      setLookupError("Enter the patient number shown on their record or QR card.");
      return;
    }
    setLookupError(null);
    setLookupResult(null);
    lookupMutation.mutate(displayUnifiedId.trim());
  }

  function handleEmergencyAccess() {
    if (!patientId) {
      setLookupError("Look up the patient before requesting emergency access.");
      return;
    }
    if (reason.trim().length < 10) {
      setLookupError("Record a reason of at least 10 characters. Emergency access is audited.");
      return;
    }
    setLookupError(null);
    emergencyMutation.mutate();
  }

  return (
    <Screen
      header={
        <PageHeader
          title="Emergency access"
          subtitle="Time-limited full-record access for urgent treatment, with an audited reason."
          meta="Doctors only"
        />
      }
    >
      <Card style={styles.warningCard}>
        <View style={styles.warningIcon}>
          <ShieldAlert size={20} color={colors.red} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={typography.subtitle}>Break-glass workflow</Text>
          <BodyText style={styles.warningText}>
            Access grants a 12-hour full-record scope and is written to the patient’s access log. Use it only when normal consent cannot be obtained in time.
          </BodyText>
        </View>
      </Card>

      <SectionCard title="Find the patient" subtitle="Enter the MC-XXXXXXXX patient number">
        <TextField
          label="Patient number"
          value={displayUnifiedId}
          onChangeText={(value) => {
            setUnifiedId(value);
            setLookupResult(null);
          }}
          placeholder="MC-XXXXXXXX"
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <Button label="Look up patient" onPress={handleLookup} loading={lookupMutation.isPending} variant="secondary" style={styles.button} />
        {lookupMutation.isError ? <ErrorState error={lookupMutation.error} /> : null}
        {directQuery.isError ? <ErrorState error={directQuery.error} /> : null}
        {patientId ? (
          <View style={styles.foundCard}>
            <Text style={typography.subtitle}>{patientName}</Text>
            <MutedText>Patient matched · {unifiedId}</MutedText>
          </View>
        ) : null}
      </SectionCard>

      <SectionCard title="Reason for access" subtitle="Stored with the emergency audit entry">
        <TextField
          label="Clinical reason"
          value={reason}
          onChangeText={setReason}
          multiline
          placeholder="Describe the urgent clinical need"
          helper="At least 10 characters."
        />
        {lookupError ? <Text style={styles.errorText}>{lookupError}</Text> : null}
        {emergencyMutation.isError ? <ErrorState error={emergencyMutation.error} /> : null}
        <Button
          label="Request 12-hour access"
          onPress={handleEmergencyAccess}
          loading={emergencyMutation.isPending}
          variant="danger"
          style={styles.button}
        />
      </SectionCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  warningCard: { flexDirection: "row", gap: spacing.md, backgroundColor: colors.tint },
  warningIcon: { width: 36, height: 36, borderRadius: 3, backgroundColor: colors.white, alignItems: "center", justifyContent: "center" },
  warningText: { marginTop: spacing.xs },
  button: { marginTop: spacing.md },
  foundCard: { marginTop: spacing.md, padding: spacing.md, backgroundColor: colors.tint, borderRadius: 3 },
  errorText: { color: colors.red, marginTop: spacing.sm, fontSize: 13 },
});

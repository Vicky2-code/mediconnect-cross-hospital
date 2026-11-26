import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { DoorOpen, ShieldCheck } from "lucide-react-native";
import React, { useState } from "react";
import { RefreshControl, StyleSheet, Text, View } from "react-native";

import { isPatient, useAuth } from "@/auth/AuthContext";
import { AsyncContent, Badge, Button, Card, ChoiceGroup, ErrorState, MutedText, PageHeader, Screen } from "@/components/ui";
import { consentsApi } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";

type StatusFilter = "all" | "active" | "revoked" | "expired";

export default function ConsentsScreen() {
  const { user } = useAuth();
  const patient = isPatient(user);
  const [status, setStatus] = useState<StatusFilter>("all");
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.consents({ status }),
    queryFn: () => consentsApi.list({ status: status === "all" ? undefined : status }),
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => consentsApi.revoke(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["consents"] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.auditSummary }),
      ]);
    },
  });

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={query.isFetching} onRefresh={() => void query.refetch()} tintColor={colors.blue} />}
      header={
        <PageHeader
          title="Consents"
          subtitle={patient ? "Decide who can see your record and for how long." : "Access granted to your hospital or care team."}
          meta={patient ? "You control access" : "Access visibility"}
        />
      }
    >
      {patient ? (
        <Card style={styles.grantCard}>
          <View style={styles.grantRow}>
            <ShieldCheck size={20} color={colors.blue} />
            <Text style={typography.subtitle}>Share your record</Text>
          </View>
          <MutedText style={styles.spacingSm}>Grant a doctor or hospital time-limited access to selected parts of your record.</MutedText>
          <Button label="Grant access" onPress={() => router.push("/consent-grant")} style={styles.spacingMd} />
        </Card>
      ) : null}

      <Card>
        <ChoiceGroup
          label="Status"
          value={status}
          options={[
            { value: "all", label: "All" },
            { value: "active", label: "Active" },
            { value: "revoked", label: "Revoked" },
            { value: "expired", label: "Expired" },
          ]}
          onChange={setStatus}
        />
      </Card>

      {revokeMutation.isError ? <ErrorState error={revokeMutation.error} /> : null}

      <AsyncContent
        loading={query.isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={(query.data?.results.length ?? 0) === 0}
        emptyTitle="No consents found"
        emptyMessage={patient ? "Grant access to a doctor or hospital to see it here." : "No consents are visible for your account."}
        emptyActionLabel={patient ? "Grant access" : undefined}
        onEmptyAction={patient ? () => router.push("/consent-grant") : undefined}
        skeletonLines={5}
      >
        {query.data?.results.map((consent) => {
          return (
            <Card key={consent.id}>
              <View style={styles.between}>
                <Text style={typography.subtitle}>{consent.target_name}</Text>
                <Badge label={consent.status} tone={consent.status === "active" ? "green" : consent.status === "expired" ? "amber" : "red"} />
              </View>
              <MutedText style={styles.spacingSm}>
                {consent.scope_display} · {consent.target_type === "doctor" ? "Doctor" : "Hospital"}
              </MutedText>
              {consent.is_emergency ? (
                <View style={styles.emergencyFlag}>
                  <DoorOpen size={15} color={colors.red} />
                  <Text style={styles.emergencyText}>Emergency break-glass access · flagged in the audit log</Text>
                </View>
              ) : null}
              <View style={styles.facts}>
                <MutedText>Valid from {formatDateTime(consent.valid_from)}</MutedText>
                <MutedText>Expires {formatDateTime(consent.expires_at)}</MutedText>
                {consent.reason ? <MutedText>Reason: {consent.reason}</MutedText> : null}
                {consent.revoked_at ? <MutedText>Revoked {formatDateTime(consent.revoked_at)}</MutedText> : null}
              </View>
              {patient && consent.status === "active" ? (
                <Button
                  label="Revoke access"
                  onPress={() => revokeMutation.mutate(consent.id)}
                  loading={revokeMutation.isPending && revokeMutation.variables === consent.id}
                  variant="danger"
                  style={styles.spacingMd}
                />
              ) : null}
            </Card>
          );
        })}
      </AsyncContent>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grantCard: { backgroundColor: colors.tint },
  grantRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  spacingSm: { marginTop: spacing.sm },
  spacingMd: { marginTop: spacing.md },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
  facts: { marginTop: spacing.md, gap: 4, alignItems: "flex-start" },
  emergencyFlag: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md, padding: spacing.sm, backgroundColor: colors.redPale, borderRadius: 3 },
  emergencyText: { color: colors.red, fontSize: 12, flexShrink: 1 },
});

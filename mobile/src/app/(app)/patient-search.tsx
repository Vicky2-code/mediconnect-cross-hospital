import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ChevronRight, Search } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { AsyncContent, Badge, Button, Card, MutedText, PageHeader, Screen, SectionCard, TextField } from "@/components/ui";
import { patientsApi } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";
import type { PatientSummary } from "@/types/api";

export default function PatientSearchScreen() {
  const [input, setInput] = useState("");
  const [term, setTerm] = useState("");

  const searchQuery = useQuery({
    queryKey: queryKeys.patientSearch(term),
    queryFn: () => patientsApi.list(term),
    enabled: term.trim().length > 0,
  });

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={searchQuery.isFetching}
          onRefresh={() => void searchQuery.refetch()}
          tintColor={colors.blue}
        />
      }
      header={
        <PageHeader
          title="Find a patient"
          subtitle="Search by name or patient number to open the shared record."
          meta="Patient index"
        />
      }
    >
      <Card>
        <TextField
          label="Search"
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => setTerm(input.trim())}
          placeholder="Name or MC-XXXXXXXX"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Button
          label="Search patients"
          onPress={() => setTerm(input.trim())}
          disabled={!input.trim()}
          icon={<Search size={16} color={colors.white} />}
          style={styles.searchButton}
        />
      </Card>

      {term ? (
        <SectionCard title="Results" subtitle={`Matches for “${term}”`}>
          <AsyncContent
            loading={searchQuery.isPending}
            error={searchQuery.error}
            onRetry={() => void searchQuery.refetch()}
            isEmpty={(searchQuery.data?.results.length ?? 0) === 0}
            emptyTitle="No patients found"
            emptyMessage="Try a different name or the full patient number."
            skeletonLines={3}
          >
            {searchQuery.data?.results.map((patient) => (
              <PatientResult key={patient.id} patient={patient} />
            ))}
          </AsyncContent>
        </SectionCard>
      ) : (
        <Card>
          <MutedText>Enter a name or patient number and search to see records you are permitted to access.</MutedText>
        </Card>
      )}
    </Screen>
  );
}

function PatientResult({ patient }: { patient: PatientSummary }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/patient/${patient.id}`)}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={typography.subtitle}>{patient.full_name}</Text>
        <View style={styles.badges}>
          <Badge label={patient.unified_id} tone="blue" mono />
          {patient.age !== null ? <Badge label={`${patient.age} years`} tone="neutral" /> : null}
        </View>
        <MutedText style={styles.meta}>
          {patient.city || "Location not recorded"}
        </MutedText>
      </View>
      <ChevronRight size={18} color={colors.blue} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  searchButton: { marginTop: spacing.md },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  badges: { flexDirection: "row", gap: spacing.xs, marginTop: spacing.xs },
  meta: { marginTop: spacing.xs, fontSize: 12 },
});

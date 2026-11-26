import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { FileText, Search } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { isPatient, useAuth } from "@/auth/AuthContext";
import { AsyncContent, Badge, Button, Card, MutedText, PageHeader, Screen, SectionCard, TextField } from "@/components/ui";
import { patientsApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";

export default function RecordsScreen() {
  const { user } = useAuth();
  const patient = isPatient(user);
  const [search, setSearch] = useState("");

  const myPatientQuery = useQuery({
    queryKey: queryKeys.myPatient,
    queryFn: patientsApi.me,
    enabled: patient,
  });
  const searchQuery = useQuery({
    queryKey: queryKeys.patientSearch(search.trim()),
    queryFn: () => patientsApi.list(search.trim() || undefined),
    enabled: !patient,
  });

  const refreshing = patient ? myPatientQuery.isFetching : searchQuery.isFetching;

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => (patient ? void myPatientQuery.refetch() : void searchQuery.refetch())}
          tintColor={colors.blue}
        />
      }
      header={
        <PageHeader
          title={patient ? "Your unified record" : "Patient directory"}
          subtitle={
            patient
              ? "A single view of your care across every hospital in the network."
              : "Search the patients you care for, then open a consent-aware record."
          }
          meta={patient ? "Patient access" : "Staff access"}
        />
      }
    >
      {patient ? (
        <>
          <AsyncContent
            loading={myPatientQuery.isPending}
            error={myPatientQuery.error}
            onRetry={() => void myPatientQuery.refetch()}
            skeletonLines={5}
          >
            {myPatientQuery.data ? (
              <Card>
                <Text style={styles.label}>Patient number</Text>
                <Text style={styles.unifiedId}>{myPatientQuery.data.unified_id}</Text>
                <Text style={typography.title}>{myPatientQuery.data.full_name}</Text>
                <MutedText style={styles.spacingSm}>
                  {myPatientQuery.data.age !== null ? `${myPatientQuery.data.age} years · ` : ""}
                  {myPatientQuery.data.gender_display} · {myPatientQuery.data.blood_group || "Blood group not recorded"}
                </MutedText>
                <View style={styles.facts}>
                  <MutedText>{myPatientQuery.data.city || "City not recorded"}</MutedText>
                  <MutedText>{myPatientQuery.data.phone || "Phone not recorded"}</MutedText>
                  <MutedText>Allergies: {myPatientQuery.data.allergies || "None recorded"}</MutedText>
                </View>
                <Button
                  label="Open full record"
                  onPress={() => router.push({ pathname: "/patient/[id]", params: { id: myPatientQuery.data!.id } })}
                  style={styles.spacingMd}
                />
              </Card>
            ) : null}
          </AsyncContent>

          <SectionCard title="What your record contains" subtitle="Shared only under active consent or a care relationship">
            <MutedText>Consultations and diagnoses from every hospital.</MutedText>
            <MutedText>Prescriptions, lab reports, and vaccinations.</MutedText>
            <MutedText>Appointments and a reverse-chronological care timeline.</MutedText>
          </SectionCard>
        </>
      ) : (
        <>
          <Card>
            <TextField
              label="Search patients"
              value={search}
              onChangeText={setSearch}
              placeholder="Name, patient number, or phone"
              autoCapitalize="words"
            />
            <MutedText>Search is limited to patients you are permitted to see. Every search is written to the access log.</MutedText>
          </Card>

          <SectionCard title={search.trim() ? `Results for “${search.trim()}”` : "Patients in your scope"} subtitle="Tap a patient to open their record">
            <AsyncContent
              loading={searchQuery.isPending}
              error={searchQuery.error}
              onRetry={() => void searchQuery.refetch()}
              isEmpty={(searchQuery.data?.results.length ?? 0) === 0}
              emptyTitle="No patients found"
              emptyMessage={search.trim() ? "Try a different name, number, or phone." : "No patients are linked to your account yet."}
            >
              {searchQuery.data?.results.map((patientItem) => (
                <Pressable
                  key={patientItem.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: "/patient/[id]", params: { id: patientItem.id } })}
                  style={({ pressed }) => [styles.resultRow, pressed && { opacity: 0.65 }]}
                >
                  <View style={styles.resultIcon}>
                    <FileText size={18} color={colors.navy} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{patientItem.full_name}</Text>
                    <MutedText>{patientItem.unified_id}</MutedText>
                    <MutedText>
                      {patientItem.age !== null ? `${patientItem.age} years · ` : ""}
                      {patientItem.gender_display} · {patientItem.blood_group || "—"}
                    </MutedText>
                  </View>
                  <View style={styles.resultMeta}>
                    {patientItem.hospital_name ? <Badge label={patientItem.hospital_name} tone="blue" /> : null}
                    <MutedText style={styles.lastVisit}>{patientItem.last_visit ? formatDate(patientItem.last_visit) : "No visit"}</MutedText>
                  </View>
                </Pressable>
              ))}
            </AsyncContent>
          </SectionCard>

          {!patient ? (
            <Card style={styles.searchHint}>
              <View style={styles.hintRow}>
                <Search size={18} color={colors.blue} />
                <MutedText>Need a report from this visit? Upload it after opening the patient record.</MutedText>
              </View>
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, color: colors.grey },
  unifiedId: { color: colors.blue, fontSize: 18, fontWeight: "700", letterSpacing: 1, marginTop: 4 },
  spacingSm: { marginTop: spacing.sm },
  spacingMd: { marginTop: spacing.md },
  facts: { marginTop: spacing.md, gap: 4 },
  itemTitle: { fontSize: 15, fontWeight: "600", color: colors.navyInk },
  resultRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  resultIcon: { width: 36, height: 36, borderRadius: 3, backgroundColor: colors.pale, alignItems: "center", justifyContent: "center" },
  resultMeta: { alignItems: "flex-end", maxWidth: 120 },
  lastVisit: { marginTop: spacing.xs, fontSize: 11 },
  searchHint: { backgroundColor: colors.tint },
  hintRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
});

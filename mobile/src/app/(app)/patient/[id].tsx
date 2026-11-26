import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, DoorOpen, FlaskConical } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { isClinicalStaff, isDoctor, useAuth } from "@/auth/AuthContext";
import { ClinicalSections, PatientIdentityCard, RecordStats, downloadNameForEvent } from "@/components/RecordDetails";
import { TimelineList } from "@/components/Timeline";
import { AsyncContent, Button, Card, ChoiceGroup, ErrorState, MutedText, Screen, SectionCard } from "@/components/ui";
import { useFileDownload } from "@/hooks/useFileDownload";
import { patientsApi } from "@/lib/api";
import { toApiError } from "@/lib/errors";
import { shareArrayBuffer } from "@/lib/files";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing } from "@/lib/theme";

type RecordTab = "overview" | "timeline" | "clinical";

function idFromParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default function PatientRecordScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = idFromParam(params.id);
  const { user } = useAuth();
  const [tab, setTab] = useState<RecordTab>("overview");
  const [qrBusy, setQrBusy] = useState(false);
  const [downloadError, setDownloadError] = useState<unknown>(null);

  const recordQuery = useQuery({
    queryKey: queryKeys.patientRecord(id),
    queryFn: () => patientsApi.record(id),
    enabled: Boolean(id),
  });
  const timelineQuery = useQuery({
    queryKey: queryKeys.patientTimeline(id),
    queryFn: () => patientsApi.timeline(id),
    enabled: Boolean(id),
  });
  const { downloadFile, downloadingId } = useFileDownload();

  async function handleQrDownload() {
    setQrBusy(true);
    setDownloadError(null);
    try {
      const data = await patientsApi.qrPng(id);
      const name = `${recordQuery.data?.profile.unified_id ?? "patient"}-qr.png`;
      await shareArrayBuffer(name, data, "image/png");
    } catch (error) {
      setDownloadError(error);
    } finally {
      setQrBusy(false);
    }
  }

  async function handleFileDownload(path: string, name: string, fileId: string) {
    setDownloadError(null);
    try {
      await downloadFile(path, name, fileId);
    } catch (error) {
      setDownloadError(error);
    }
  }

  const refreshing = recordQuery.isFetching || timelineQuery.isFetching;
  const denied = toApiError(recordQuery.error).status === 403;

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void recordQuery.refetch(); void timelineQuery.refetch(); }} tintColor={colors.blue} />}
      header={
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
            <ArrowLeft size={20} color={colors.white} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerLabel}>Unified patient record</Text>
            <Text style={styles.headerTitle}>{recordQuery.data?.profile.unified_id ?? "Loading record"}</Text>
          </View>
          {isClinicalStaff(user) ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Upload lab report"
              onPress={() => router.push({ pathname: "/lab-upload", params: { patient: id } })}
              style={styles.headerAction}
            >
              <FlaskConical size={19} color={colors.white} />
            </Pressable>
          ) : null}
        </View>
      }
    >
      {denied ? (
        <Card>
          <Text style={styles.deniedTitle}>Record access is restricted</Text>
          <MutedText style={styles.spacingSm}>
            You need active consent or a care relationship for this patient. Ask the patient to grant access, or use emergency access when clinically necessary.
          </MutedText>
          {isDoctor(user) ? (
            <Button
              label="Use emergency access"
              onPress={() => router.push({ pathname: "/emergency-access", params: { id } })}
              variant="danger"
              icon={<DoorOpen size={16} color={colors.white} />}
              style={styles.spacingMd}
            />
          ) : null}
          <Button label="Try again" onPress={() => void recordQuery.refetch()} variant="secondary" style={styles.spacingMd} />
        </Card>
      ) : (
        <>
          <AsyncContent loading={recordQuery.isPending} error={recordQuery.error} onRetry={() => void recordQuery.refetch()} skeletonLines={6}>
            {recordQuery.data ? (
              <>
                <ChoiceGroup
                  label="Record view"
                  value={tab}
                  options={[
                    { value: "overview", label: "Overview" },
                    { value: "timeline", label: "Timeline" },
                    { value: "clinical", label: "Clinical" },
                  ]}
                  onChange={setTab}
                />

                {downloadError ? <ErrorState error={downloadError} onRetry={() => setDownloadError(null)} /> : null}

                {tab === "overview" ? (
                  <>
                    <PatientIdentityCard profile={recordQuery.data.profile} onDownloadQr={handleQrDownload} qrBusy={qrBusy} />
                    <RecordStats stats={recordQuery.data.stats} />
                    <SectionCard
                      title="Recent activity"
                      subtitle="Latest events from the cross-hospital timeline"
                      action={<Button label="All events" onPress={() => setTab("timeline")} variant="ghost" />}
                    >
                      <AsyncContent loading={timelineQuery.isPending} error={timelineQuery.error} onRetry={() => void timelineQuery.refetch()} skeletonLines={3}>
                        {timelineQuery.data?.events.length ? (
                          <TimelineList
                            events={timelineQuery.data.events.slice(0, 4)}
                            onDownload={(event) => event.metadata.download_url && handleFileDownload(event.metadata.download_url, downloadNameForEvent(event), event.id)}
                            downloadingId={downloadingId}
                          />
                        ) : (
                          <MutedText>No timeline events have been recorded.</MutedText>
                        )}
                      </AsyncContent>
                    </SectionCard>
                  </>
                ) : null}

                {tab === "timeline" ? (
                  <SectionCard title="Care timeline" subtitle={`${timelineQuery.data?.count ?? 0} events in chronological order`}>
                    <AsyncContent
                      loading={timelineQuery.isPending}
                      error={timelineQuery.error}
                      onRetry={() => void timelineQuery.refetch()}
                      isEmpty={(timelineQuery.data?.events.length ?? 0) === 0}
                      emptyTitle="No timeline events"
                      emptyMessage="Consultations, prescriptions, lab reports, vaccinations, and visits will appear here."
                    >
                      <TimelineList
                        events={timelineQuery.data?.events ?? []}
                        onDownload={(event) => event.metadata.download_url && handleFileDownload(event.metadata.download_url, downloadNameForEvent(event), event.id)}
                        downloadingId={downloadingId}
                      />
                    </AsyncContent>
                  </SectionCard>
                ) : null}

                {tab === "clinical" ? (
                  <ClinicalSections record={recordQuery.data} onDownloadFile={handleFileDownload} downloadingId={downloadingId} />
                ) : null}
              </>
            ) : null}
          </AsyncContent>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.navy, paddingTop: spacing.xl, paddingBottom: spacing.xl, marginHorizontal: -spacing.lg, marginTop: -spacing.lg, paddingHorizontal: spacing.lg },
  backButton: { width: 38, height: 38, borderRadius: 3, borderWidth: 1, borderColor: colors.pale, alignItems: "center", justifyContent: "center" },
  headerAction: { width: 38, height: 38, borderRadius: 3, borderWidth: 1, borderColor: colors.pale, alignItems: "center", justifyContent: "center" },
  headerLabel: { color: colors.pale, fontSize: 12 },
  headerTitle: { color: colors.white, fontSize: 19, fontWeight: "700", marginTop: 2 },
  spacingSm: { marginTop: spacing.sm },
  spacingMd: { marginTop: spacing.md },
  deniedTitle: { fontSize: 18, fontWeight: "700", color: colors.red },
});

import { useQuery } from "@tanstack/react-query";
import { RefreshControl, StyleSheet, Text, View } from "react-native";

import { AsyncContent, Badge, Card, MutedText, PageHeader, Screen, SectionCard, StatTile } from "@/components/ui";
import { adminApi } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";

export default function AnalyticsScreen() {
  const analyticsQuery = useQuery({
    queryKey: queryKeys.analytics,
    queryFn: adminApi.analytics,
  });

  const data = analyticsQuery.data;

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={analyticsQuery.isFetching}
          onRefresh={() => void analyticsQuery.refetch()}
          tintColor={colors.blue}
        />
      }
      header={
        <PageHeader
          title="Analytics"
          subtitle="Operational counts from appointment, encounter, and staff records."
          meta={data ? `${data.scope} · ${data.hospital_name}` : "Loading"}
        />
      }
    >
      <AsyncContent
        loading={analyticsQuery.isPending}
        error={analyticsQuery.error}
        onRetry={() => void analyticsQuery.refetch()}
        skeletonLines={4}
      >
        {data ? (
          <>
            <Card>
              <View style={styles.tileGrid}>
                <StatTile label="Patients" value={data.total_patients} note="Known to this scope" />
                <StatTile label="Today" value={data.appointments_today} note="Appointments" />
              </View>
              <View style={styles.tileGrid}>
                <StatTile label="Completed" value={data.completed_this_month} note="This month" />
                <StatTile label="Guest requests" value={data.pending_guest_requests} note="Pending review" />
              </View>
              <View style={styles.tileGrid}>
                <StatTile label="Doctors" value={data.doctors} note="Active staff" />
                <StatTile label="Nurses" value={data.nurses} note="Active staff" />
              </View>
              <View style={styles.tileGrid}>
                <StatTile label="Departments" value={data.departments} note="In scope" />
                <StatTile label="All appointments" value={data.appointments_total} note="Recorded total" />
              </View>
            </Card>

            <SectionCard title="Appointment status" subtitle="Current distribution across the selected scope">
              {Object.entries(data.status_counts).length === 0 ? (
                <MutedText>No appointment status data is available.</MutedText>
              ) : (
                Object.entries(data.status_counts).map(([status, count]) => (
                  <View key={status} style={styles.listRow}>
                    <Text style={typography.body}>{status.replace(/_/g, " ")}</Text>
                    <Badge label={String(count)} tone="blue" />
                  </View>
                ))
              )}
            </SectionCard>

            <SectionCard title="Departments" subtitle="Appointment volume by department">
              {data.department_breakdown.length === 0 ? (
                <MutedText>No departmental activity has been recorded.</MutedText>
              ) : (
                data.department_breakdown.map((item) => (
                  <View key={item.department} style={styles.listRow}>
                    <Text style={typography.body}>{item.department}</Text>
                    <Badge label={String(item.count)} tone="neutral" />
                  </View>
                ))
              )}
            </SectionCard>

            <SectionCard title="Weekly appointments" subtitle="Newest points last">
              {data.weekly.length === 0 ? (
                <MutedText>No weekly series is available.</MutedText>
              ) : (
                data.weekly.map((point) => (
                  <View key={point.date} style={styles.listRow}>
                    <View>
                      <Text style={typography.body}>{point.label || point.date}</Text>
                      <MutedText style={styles.rowMeta}>{point.date}</MutedText>
                    </View>
                    <Badge label={String(point.appointments)} tone="blue" />
                  </View>
                ))
              )}
            </SectionCard>

            <SectionCard title="Recent appointments" subtitle="Latest scheduled visits in this scope">
              {data.recent_appointments.length === 0 ? (
                <MutedText>No recent appointments are available.</MutedText>
              ) : (
                data.recent_appointments.map((appointment) => (
                  <View key={appointment.id} style={styles.recentRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={typography.subtitle}>{appointment.patient}</Text>
                      <MutedText style={styles.rowMeta}>{appointment.doctor}</MutedText>
                      <MutedText style={styles.rowMeta}>{formatDateTime(appointment.scheduled_at)}</MutedText>
                    </View>
                    <Badge label={appointment.status.replace(/_/g, " ")} tone="neutral" />
                  </View>
                ))
              )}
            </SectionCard>
          </>
        ) : null}
      </AsyncContent>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tileGrid: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.md },
  listRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.sm },
  recentRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  rowMeta: { marginTop: 2, fontSize: 12 },
});

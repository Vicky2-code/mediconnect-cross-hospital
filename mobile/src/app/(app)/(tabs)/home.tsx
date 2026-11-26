import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { CalendarDays, FileText, FlaskConical, Search, ShieldCheck, Users } from "lucide-react-native";
import React from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { isAdmin, isClinicalStaff, isPatient, isStaff, useAuth } from "@/auth/AuthContext";
import {
  AsyncContent,
  Badge,
  BodyText,
  Button,
  Card,
  MutedText,
  PageHeader,
  Screen,
  SectionCard,
  StatTile,
  StatusBadge,
} from "@/components/ui";
import { adminApi, appointmentsApi, notificationsApi, patientsApi } from "@/lib/api";
import { formatDateTime, pluralize } from "@/lib/format";
import { queryKeys } from "@/lib/queryKeys";
import { roleLabel } from "@/lib/roles";
import { colors, spacing, typography } from "@/lib/theme";
import type { Analytics, Appointment, AppointmentSummary, PatientProfile } from "@/types/api";

export default function HomeScreen() {
  const { user } = useAuth();
  const patient = isPatient(user);
  const staff = isStaff(user);
  const admin = isAdmin(user);
  const clinical = isClinicalStaff(user);

  const patientQuery = useQuery({
    queryKey: queryKeys.myPatient,
    queryFn: patientsApi.me,
    enabled: patient,
  });
  const recordId = patient ? patientQuery.data?.id ?? "" : "";
  const recordQuery = useQuery({
    queryKey: queryKeys.patientRecord(recordId),
    queryFn: () => patientsApi.record(recordId),
    enabled: Boolean(recordId),
  });
  const upcomingQuery = useQuery({
    queryKey: queryKeys.appointments({ upcoming: true }),
    queryFn: () => appointmentsApi.list({ upcoming: true }),
    enabled: patient,
  });
  const unreadQuery = useQuery({
    queryKey: queryKeys.unreadCount,
    queryFn: notificationsApi.unreadCount,
  });
  const summaryQuery = useQuery({
    queryKey: queryKeys.appointmentSummary,
    queryFn: appointmentsApi.summary,
    enabled: staff && !admin,
  });
  const queueQuery = useQuery({
    queryKey: queryKeys.appointmentQueue,
    queryFn: () => appointmentsApi.queue(),
    enabled: staff && !admin,
  });
  const analyticsQuery = useQuery({
    queryKey: queryKeys.analytics,
    queryFn: adminApi.analytics,
    enabled: admin,
  });

  const refreshing = patient
    ? patientQuery.isFetching || recordQuery.isFetching || upcomingQuery.isFetching || unreadQuery.isFetching
    : admin
      ? analyticsQuery.isFetching || unreadQuery.isFetching
      : summaryQuery.isFetching || queueQuery.isFetching || unreadQuery.isFetching;

  function refreshAll() {
    if (patient) {
      void patientQuery.refetch();
      void recordQuery.refetch();
      void upcomingQuery.refetch();
    } else if (admin) {
      void analyticsQuery.refetch();
    } else {
      void summaryQuery.refetch();
      void queueQuery.refetch();
    }
    void unreadQuery.refetch();
  }

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshAll} tintColor={colors.blue} />}
      header={
        <PageHeader
          title={patient ? "Your care, connected" : admin ? "Network overview" : "Today’s care"}
          subtitle={
            patient
              ? "One place for your records across every hospital you visit."
              : admin
                ? "Appointments, departments, and activity across your hospitals."
                : "Your clinic queue and the patients you are caring for today."
          }
          meta={roleLabel(user?.role)}
        />
      }
    >
      {patient ? (
        <PatientHome
          profile={patientQuery.data}
          profileLoading={patientQuery.isPending}
          profileError={patientQuery.error}
          profileRetry={() => void patientQuery.refetch()}
          upcoming={upcomingQuery.data?.results ?? []}
          upcomingLoading={upcomingQuery.isPending}
          upcomingError={upcomingQuery.error}
          upcomingRetry={() => void upcomingQuery.refetch()}
          unread={unreadQuery.data?.unread ?? 0}
          patientId={recordId}
          hospitalsVisited={recordQuery.data?.stats.hospitals_visited}
        />
      ) : admin ? (
        <AdminHome
          analytics={analyticsQuery.data}
          loading={analyticsQuery.isPending}
          error={analyticsQuery.error}
          retry={() => void analyticsQuery.refetch()}
          unread={unreadQuery.data?.unread ?? 0}
        />
      ) : (
        <StaffHome
          summary={summaryQuery.data}
          queue={queueQuery.data?.results ?? []}
          loading={summaryQuery.isPending || queueQuery.isPending}
          error={summaryQuery.error ?? queueQuery.error}
          retry={() => {
            void summaryQuery.refetch();
            void queueQuery.refetch();
          }}
          unread={unreadQuery.data?.unread ?? 0}
          canUpload={clinical}
        />
      )}
    </Screen>
  );
}

function PatientHome({
  profile,
  profileLoading,
  profileError,
  profileRetry,
  upcoming,
  upcomingLoading,
  upcomingError,
  upcomingRetry,
  unread,
  patientId,
  hospitalsVisited,
}: {
  profile?: PatientProfile;
  profileLoading: boolean;
  profileError: unknown;
  profileRetry: () => void;
  upcoming: Appointment[];
  upcomingLoading: boolean;
  upcomingError: unknown;
  upcomingRetry: () => void;
  unread: number;
  patientId: string;
  hospitalsVisited?: number;
}) {
  return (
    <>
      <AsyncContent loading={profileLoading} error={profileError} onRetry={profileRetry} skeletonLines={4}>
        {profile ? (
          <Card>
            <Text style={styles.identityLabel}>Your patient number</Text>
            <Text style={styles.unifiedId}>{profile.unified_id}</Text>
            <Text style={typography.title}>{profile.full_name}</Text>
            <MutedText style={styles.identityMeta}>
              {profile.age !== null ? `${profile.age} years · ` : ""}
              {profile.gender_display} · {profile.blood_group || "Blood group not recorded"}
            </MutedText>
            <View style={styles.statRow}>
              <StatTile label="Hospitals visited" value={hospitalsVisited ?? "—"} note="Shared records" />
              <StatTile label="New alerts" value={unread} note="Unread notifications" />
            </View>
          </Card>
        ) : null}
      </AsyncContent>

      <SectionCard title="Next appointment" subtitle="Your upcoming consultation">
        <AsyncContent
          loading={upcomingLoading}
          error={upcomingError}
          onRetry={upcomingRetry}
          isEmpty={upcoming.length === 0}
          emptyTitle="No upcoming appointment"
          emptyMessage="When a hospital schedules a visit for you, it will appear here."
        >
          {upcoming[0] ? (
            <View>
              <View style={styles.between}>
                <Text style={typography.subtitle}>{upcoming[0].doctor_name}</Text>
                <StatusBadge status={upcoming[0].status} />
              </View>
              <MutedText style={styles.spacingSm}>{formatDateTime(upcoming[0].scheduled_at)}</MutedText>
              <MutedText>{upcoming[0].hospital_name}</MutedText>
              <Button
                label="View appointment"
                onPress={() => router.push({ pathname: "/appointments/[id]", params: { id: upcoming[0].id } })}
                variant="secondary"
                style={styles.spacingMd}
              />
            </View>
          ) : null}
        </AsyncContent>
      </SectionCard>

      <SectionCard title="Quick access" subtitle="The things you use most">
        <QuickAction
          icon={<FileText size={19} color={colors.navy} />}
          title="Unified record"
          subtitle="Timeline, reports, prescriptions"
          onPress={() => (patientId ? router.push({ pathname: "/patient/[id]", params: { id: patientId } }) : undefined)}
        />
        <QuickAction icon={<ShieldCheck size={19} color={colors.navy} />} title="Consents" subtitle="Grant or revoke record sharing" onPress={() => router.push("/consents")} />
        <QuickAction icon={<CalendarDays size={19} color={colors.navy} />} title="Appointments" subtitle="Manage visits and reschedule" onPress={() => router.push("/appointments")} />
      </SectionCard>
    </>
  );
}

function StaffHome({
  summary,
  queue,
  loading,
  error,
  retry,
  unread,
  canUpload,
}: {
  summary?: AppointmentSummary;
  queue: Appointment[];
  loading: boolean;
  error: unknown;
  retry: () => void;
  unread: number;
  canUpload: boolean;
}) {
  return (
    <>
      <AsyncContent loading={loading} error={error} onRetry={retry} skeletonLines={4}>
        <View style={styles.statRow}>
          <StatTile label="Today’s visits" value={summary?.today_total ?? 0} />
          <StatTile label="Waiting" value={summary?.checked_in ?? 0} />
          <StatTile label="In consultation" value={summary?.in_consultation ?? 0} />
        </View>
      </AsyncContent>

      <SectionCard
        title="Clinic queue"
        subtitle={summary ? pluralize(summary.today_total, "appointment") : "Today’s appointments"}
        action={<Button label="Open queue" onPress={() => router.push("/queue")} variant="ghost" />}
      >
        <AsyncContent
          loading={loading}
          error={error}
          onRetry={retry}
          isEmpty={queue.length === 0}
          emptyTitle="The queue is clear"
          emptyMessage="Checked-in patients will appear here as the clinic day begins."
        >
          {queue.slice(0, 5).map((appointment) => (
            <Pressable
              key={appointment.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/appointments/[id]", params: { id: appointment.id } })}
              style={styles.queueRow}
            >
              <View style={styles.queueToken}>
                <Text style={styles.queueTokenText}>{appointment.token_number}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{appointment.patient_name}</Text>
                <MutedText>{appointment.doctor_name}</MutedText>
              </View>
              <StatusBadge status={appointment.status} />
            </Pressable>
          ))}
        </AsyncContent>
      </SectionCard>

      <SectionCard title="Clinical actions" subtitle="Tools for the care team">
        <QuickAction icon={<Search size={19} color={colors.navy} />} title="Find a patient" subtitle="Search by name, number, or phone" onPress={() => router.push("/patient-search")} />
        {canUpload ? (
          <QuickAction icon={<FlaskConical size={19} color={colors.navy} />} title="Upload lab report" subtitle="Attach a file or photograph a report" onPress={() => router.push("/lab-upload")} />
        ) : null}
        <QuickAction icon={<Users size={19} color={colors.navy} />} title="Access log" subtitle="Review record access activity" onPress={() => router.push("/access-log")} />
      </SectionCard>

      {unread > 0 ? <Badge label={`${unread} new alert${unread === 1 ? "" : "s"}`} tone="blue" /> : null}
    </>
  );
}

function AdminHome({
  analytics,
  loading,
  error,
  retry,
  unread,
}: {
  analytics?: Analytics;
  loading: boolean;
  error: unknown;
  retry: () => void;
  unread: number;
}) {
  return (
    <>
      <AsyncContent loading={loading} error={error} onRetry={retry} skeletonLines={5}>
        <Card>
          <Text style={styles.identityLabel}>{analytics?.hospital_name ?? "Hospital network"}</Text>
          <Text style={typography.title}>{analytics?.scope === "network" ? "All hospitals" : "Your hospital"}</Text>
          <View style={styles.statRow}>
            <StatTile label="Patients" value={analytics?.total_patients ?? 0} />
            <StatTile label="Visits today" value={analytics?.appointments_today ?? 0} />
            <StatTile label="Guest requests" value={analytics?.pending_guest_requests ?? 0} />
          </View>
        </Card>
      </AsyncContent>

      <SectionCard title="Operations" subtitle="Administrative workspace">
        <QuickAction icon={<FileText size={19} color={colors.navy} />} title="Analytics" subtitle="Department and status breakdown" onPress={() => router.push("/analytics")} />
        <QuickAction icon={<Users size={19} color={colors.navy} />} title="Clinic queue" subtitle="Today’s appointment flow" onPress={() => router.push("/queue")} />
        <QuickAction icon={<ShieldCheck size={19} color={colors.navy} />} title="Access log" subtitle="Privacy and audit activity" onPress={() => router.push("/access-log")} />
      </SectionCard>
      {unread > 0 ? <BodyText style={styles.note}>{pluralize(unread, "unread alert")}.</BodyText> : null}
    </>
  );
}

function QuickAction({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: React.ReactElement;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.quickRow, pressed && { opacity: 0.65 }]}>
      <View style={styles.quickIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.itemTitle}>{title}</Text>
        <MutedText>{subtitle}</MutedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  identityLabel: { fontSize: 12, color: colors.grey },
  unifiedId: { color: colors.blue, fontSize: 18, fontWeight: "700", letterSpacing: 1, marginTop: 4 },
  identityMeta: { marginTop: spacing.sm },
  statRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  spacingSm: { marginTop: spacing.sm },
  spacingMd: { marginTop: spacing.md },
  note: { color: colors.grey, marginTop: spacing.md },
  queueRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  queueToken: { width: 40, height: 40, borderRadius: 3, backgroundColor: colors.pale, alignItems: "center", justifyContent: "center" },
  queueTokenText: { color: colors.navy, fontWeight: "700", fontSize: 13 },
  itemTitle: { fontSize: 15, fontWeight: "600", color: colors.navyInk },
  quickRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  quickIcon: { width: 38, height: 38, borderRadius: 3, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" },
});

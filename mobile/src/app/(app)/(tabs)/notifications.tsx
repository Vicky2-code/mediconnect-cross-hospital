import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Bell, CheckCheck, ChevronRight } from "lucide-react-native";
import React from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";

import { AsyncContent, Badge, Button, Card, ChoiceGroup, ErrorState, MutedText, PageHeader, Screen, SectionCard } from "@/components/ui";
import { notificationsApi } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";
import type { NotificationItem } from "@/types/api";

type Filter = "all" | "unread";

function routeForLink(link: string): string | null {
  if (!link) return null;
  if (link === "/records" || link === "/consents" || link === "/appointments" || link === "/access-log") return link;
  if (link === "/doctor/queue") return "/queue";
  if (link === "/doctor/patients") return "/patient-search";
  if (link === "/admin" || link === "/admin/guest-requests") return "/analytics";
  if (link.startsWith("/doctor/patients/")) {
    const id = link.split("/").filter(Boolean).pop();
    return id ? `/patient/${id}` : null;
  }
  return null;
}

export default function NotificationsScreen() {
  const [filter, setFilter] = React.useState<Filter>("all");
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: [...queryKeys.notifications, "list", filter] as const,
    queryFn: () => notificationsApi.list({ is_read: filter === "unread" ? false : undefined }),
  });
  const unreadQuery = useQuery({
    queryKey: queryKeys.unreadCount,
    queryFn: notificationsApi.unreadCount,
  });

  const invalidateNotifications = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
      queryClient.invalidateQueries({ queryKey: queryKeys.unreadCount }),
    ]);
  };

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: invalidateNotifications,
  });
  const markAllMutation = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: invalidateNotifications,
  });

  const unread = unreadQuery.data?.unread ?? 0;

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={listQuery.isFetching || unreadQuery.isFetching}
          onRefresh={() => {
            void listQuery.refetch();
            void unreadQuery.refetch();
          }}
          tintColor={colors.blue}
        />
      }
      header={
        <PageHeader
          title="Alerts"
          subtitle="Updates about visits, records, consents, and account activity."
          meta={unread > 0 ? `${unread} unread` : "All caught up"}
        />
      }
    >
      <Card style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <Bell size={20} color={colors.blue} />
          <View style={{ flex: 1 }}>
            <Text style={typography.subtitle}>Notification inbox</Text>
            <MutedText style={styles.summaryMeta}>
              {unreadQuery.isPending ? "Checking unread alerts" : unread > 0 ? `${unread} alert${unread === 1 ? "" : "s"} need attention` : "No unread alerts"}
            </MutedText>
          </View>
        </View>
        <Button
          label="Mark all as read"
          onPress={() => markAllMutation.mutate()}
          loading={markAllMutation.isPending}
          disabled={unread === 0}
          variant="secondary"
          icon={<CheckCheck size={16} color={colors.navy} />}
          style={styles.summaryAction}
        />
      </Card>

      <Card>
        <ChoiceGroup
          label="Show"
          value={filter}
          options={[
            { value: "all", label: "All alerts" },
            { value: "unread", label: "Unread only" },
          ]}
          onChange={setFilter}
        />
      </Card>

      {markReadMutation.isError ? <ErrorState error={markReadMutation.error} /> : null}
      {markAllMutation.isError ? <ErrorState error={markAllMutation.error} /> : null}

      <SectionCard title="Activity" subtitle="Newest alerts first">
        <AsyncContent
          loading={listQuery.isPending}
          error={listQuery.error}
          onRetry={() => void listQuery.refetch()}
          isEmpty={(listQuery.data?.results.length ?? 0) === 0}
          emptyTitle={filter === "unread" ? "No unread alerts" : "No alerts yet"}
          emptyMessage={
            filter === "unread"
              ? "You have read every notification in this inbox."
              : "Hospital and record updates will appear here as they happen."
          }
          skeletonLines={4}
        >
          {listQuery.data?.results.map((item) => (
            <NotificationRow
              key={item.id}
              item={item}
              markingRead={markReadMutation.isPending && markReadMutation.variables === item.id}
              onMarkRead={() => markReadMutation.mutate(item.id)}
            />
          ))}
        </AsyncContent>
      </SectionCard>
    </Screen>
  );
}

function NotificationRow({
  item,
  markingRead,
  onMarkRead,
}: {
  item: NotificationItem;
  markingRead: boolean;
  onMarkRead: () => void;
}) {
  const route = routeForLink(item.link);
  return (
    <View style={[styles.row, item.is_read ? styles.rowRead : styles.rowUnread]}>
      <View style={styles.rowTop}>
        <Text style={typography.subtitle}>{item.title}</Text>
        <Badge label={item.is_read ? "Read" : "New"} tone={item.is_read ? "neutral" : "blue"} />
      </View>
      <MutedText style={styles.message}>{item.message}</MutedText>
      <MutedText style={styles.time}>
        {formatDateTime(item.created_at)} · {item.type_display}
      </MutedText>
      <View style={styles.actions}>
        {!item.is_read ? (
          <Button label="Mark as read" onPress={onMarkRead} loading={markingRead} variant="secondary" style={styles.action} />
        ) : null}
        {route ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(route)}
            style={({ pressed }) => [styles.openButton, pressed && { opacity: 0.6 }]}
          >
            <Text style={styles.openText}>Open</Text>
            <ChevronRight size={15} color={colors.blue} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryCard: { backgroundColor: colors.tint },
  summaryRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  summaryMeta: { marginTop: spacing.xs },
  summaryAction: { marginTop: spacing.md },
  row: { paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  rowUnread: { borderLeftWidth: 3, borderLeftColor: colors.blue, paddingLeft: spacing.md },
  rowRead: { paddingLeft: 3 },
  rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
  message: { marginTop: spacing.sm, color: colors.navyInk },
  time: { marginTop: spacing.xs, fontSize: 12 },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
  action: { minHeight: 36, paddingHorizontal: spacing.md },
  openButton: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: spacing.sm },
  openText: { color: colors.blue, fontWeight: "600", fontSize: 14 },
});

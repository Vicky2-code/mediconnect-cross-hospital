import { CalendarDays, FileDown, FlaskConical, Pill, Stethoscope, Syringe } from "lucide-react-native";
import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { Badge, Card, MutedText } from "@/components/ui";
import { formatDate, formatTime } from "@/lib/format";
import { colors, radius, spacing, typography } from "@/lib/theme";
import type { TimelineEvent } from "@/types/api";

function eventIcon(type: TimelineEvent["type"]): React.ReactElement {
  switch (type) {
    case "encounter":
      return <Stethoscope size={16} color={colors.navy} />;
    case "prescription":
      return <Pill size={16} color={colors.navy} />;
    case "lab_report":
      return <FlaskConical size={16} color={colors.navy} />;
    case "vaccination":
      return <Syringe size={16} color={colors.navy} />;
    default:
      return <CalendarDays size={16} color={colors.navy} />;
  }
}

export function TimelineList({
  events,
  onDownload,
  downloadingId,
}: {
  events: TimelineEvent[];
  onDownload?: (event: TimelineEvent) => void;
  downloadingId?: string | null;
}) {
  return (
    <View style={styles.timeline}>
      {events.map((event, index) => (
        <View key={`${event.type}-${event.id}`} style={styles.row}>
          <View style={styles.rail}>
            <View style={styles.dot}>{eventIcon(event.type)}</View>
            {index < events.length - 1 ? <View style={styles.line} /> : null}
          </View>
          <Card style={styles.eventCard}>
            <View style={styles.topRow}>
              <Text style={styles.date}>{formatDate(event.date)}</Text>
              <Text style={styles.time}>{formatTime(event.date)}</Text>
            </View>
            <Text style={typography.subtitle}>{event.title}</Text>
            <MutedText style={styles.subtitle}>{event.subtitle}</MutedText>
            <MutedText style={styles.hospital}>{event.hospital}</MutedText>

            {event.metadata.chief_complaint ? <MutedText style={styles.detail}>{event.metadata.chief_complaint}</MutedText> : null}
            {event.metadata.diagnoses?.length ? (
              <MutedText style={styles.detail}>{event.metadata.diagnoses.join(", ")}</MutedText>
            ) : null}
            {event.metadata.medicines?.length ? (
              <MutedText style={styles.detail}>{event.metadata.medicines.join(", ")}</MutedText>
            ) : null}
            {event.metadata.batch_number ? <MutedText style={styles.detail}>Batch {event.metadata.batch_number}</MutedText> : null}
            {event.metadata.next_due_on ? (
              <MutedText style={styles.detail}>Next dose due {formatDate(event.metadata.next_due_on)}</MutedText>
            ) : null}

            <View style={styles.footer}>
              <Badge label={event.status} tone="blue" />
              {event.metadata.download_url && onDownload ? (
                <View style={styles.downloadWrap}>
                  {downloadingId === event.id ? (
                    <ActivityIndicator size="small" color={colors.navy} />
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Download ${event.title}`}
                      onPress={() => onDownload(event)}
                      style={styles.downloadButton}
                    >
                      <FileDown size={18} color={colors.blue} />
                    </Pressable>
                  )}
                </View>
              ) : null}
            </View>
          </Card>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  timeline: { marginTop: spacing.md },
  row: { flexDirection: "row" },
  rail: { width: 36, alignItems: "center" },
  dot: {
    width: 32,
    height: 32,
    borderRadius: radius,
    backgroundColor: colors.pale,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  line: { flex: 1, width: 1, backgroundColor: colors.line, marginVertical: 4 },
  eventCard: { flex: 1, marginLeft: spacing.sm, marginBottom: spacing.md },
  topRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.sm },
  date: { fontSize: 13, fontWeight: "600", color: colors.navy },
  time: { fontSize: 12, color: colors.grey },
  subtitle: { marginTop: spacing.xs },
  hospital: { marginTop: 2, color: colors.blue },
  detail: { marginTop: spacing.sm, fontStyle: "italic" },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.md },
  downloadWrap: { minWidth: 24, alignItems: "flex-end" },
  downloadButton: { padding: 4 },
});

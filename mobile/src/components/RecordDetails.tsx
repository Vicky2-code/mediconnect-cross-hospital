import { FileDown, QrCode } from "lucide-react-native";
import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { Badge, Button, Card, KeyValue, MutedText, SectionCard, StatTile, StatusBadge } from "@/components/ui";
import { formatBytes, formatDate, formatDateTime } from "@/lib/format";
import { colors, spacing, typography } from "@/lib/theme";
import type { PatientProfile, PatientRecord, TimelineEvent } from "@/types/api";

export function PatientIdentityCard({
  profile,
  onDownloadQr,
  qrBusy = false,
}: {
  profile: PatientProfile;
  onDownloadQr: () => void;
  qrBusy?: boolean;
}) {
  return (
    <Card style={styles.identityCard}>
      <View style={styles.identityHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.unifiedId}>{profile.unified_id}</Text>
          <Text style={[typography.subtitle, styles.patientName]}>{profile.full_name}</Text>
          <MutedText>
            {profile.age !== null ? `${profile.age} years · ` : ""}
            {profile.gender_display || profile.gender} · {profile.blood_group || "Blood group not recorded"}
          </MutedText>
        </View>
        <View style={styles.qrFrame}>
          {profile.qr_code ? (
            <Image source={{ uri: profile.qr_code }} style={styles.qrImage} resizeMode="contain" accessibilityLabel={`QR code for ${profile.unified_id}`} />
          ) : (
            <QrCode size={48} color={colors.greyLight} />
          )}
        </View>
      </View>

      <View style={styles.identityGrid}>
        <KeyValue label="Phone" value={profile.phone} />
        <KeyValue label="City" value={profile.city} />
        <KeyValue label="Emergency contact" value={`${profile.emergency_contact_name || "—"} ${profile.emergency_contact_phone ? `· ${profile.emergency_contact_phone}` : ""}`.trim()} />
        <KeyValue label="Preferred language" value={profile.preferred_language} />
      </View>

      <View style={styles.clinicalFlags}>
        <FlagBox label="Allergies" value={profile.allergies} tone="red" />
        <FlagBox label="Chronic conditions" value={profile.chronic_conditions} tone="amber" />
        <FlagBox label="Current medicines" value={profile.current_medications} tone="blue" />
      </View>

      <Button
        label={qrBusy ? "Preparing QR code" : "Download QR code"}
        onPress={onDownloadQr}
        loading={qrBusy}
        variant="secondary"
        icon={<FileDown size={16} color={colors.navy} />}
        style={styles.qrButton}
      />
    </Card>
  );
}

function FlagBox({ label, value, tone }: { label: string; value: string; tone: "red" | "amber" | "blue" }) {
  const background = tone === "red" ? colors.redPale : tone === "amber" ? colors.amberPale : colors.pale;
  const foreground = tone === "red" ? colors.red : tone === "amber" ? colors.amber : colors.navy;
  return (
    <View style={[styles.flagBox, { backgroundColor: background }]}>
      <Text style={[styles.flagLabel, { color: foreground }]}>{label}</Text>
      <Text style={styles.flagValue}>{value?.trim() || "None recorded"}</Text>
    </View>
  );
}

export function RecordStats({ stats }: { stats: PatientRecord["stats"] }) {
  return (
    <View style={styles.statsRow}>
      <StatTile label="Encounters" value={stats.total_encounters} />
      <StatTile label="Hospitals" value={stats.hospitals_visited} />
      <StatTile label="Lab reports" value={stats.lab_reports} />
    </View>
  );
}

export function ClinicalSections({
  record,
  onDownloadFile,
  downloadingId,
}: {
  record: PatientRecord;
  onDownloadFile: (path: string, name: string, id: string) => void;
  downloadingId?: string | null;
}) {
  const allowed = (section: string) => record.allowed_sections.includes(section);

  return (
    <>
      <SectionCard title="Consultations" subtitle="Clinical encounters across hospitals">
        {!allowed("encounters") ? (
          <MutedText>Encounters are not included in the current consent scope.</MutedText>
        ) : record.encounters?.length ? (
          record.encounters.slice(0, 12).map((encounter) => (
            <View key={encounter.id} style={styles.listItem}>
              <View style={styles.listItemTop}>
                <Text style={styles.itemTitle}>{encounter.chief_complaint || "Consultation"}</Text>
                <StatusBadge status={encounter.status} />
              </View>
              <MutedText>
                {formatDateTime(encounter.started_at)} · {encounter.hospital_name}
              </MutedText>
              <MutedText>{encounter.doctor_name}</MutedText>
              {encounter.diagnoses.length ? <MutedText style={styles.detail}>{encounter.diagnoses.map((diagnosis) => diagnosis.description).join(", ")}</MutedText> : null}
              {encounter.vitals.length ? (
                <MutedText style={styles.detail}>
                  Vitals: {encounter.vitals[0].systolic ?? "—"}/{encounter.vitals[0].diastolic ?? "—"} · Pulse {encounter.vitals[0].pulse_bpm ?? "—"} · SpO2 {encounter.vitals[0].spo2 ?? "—"}
                </MutedText>
              ) : null}
            </View>
          ))
        ) : (
          <MutedText>No consultations have been recorded.</MutedText>
        )}
      </SectionCard>

      <SectionCard title="Prescriptions" subtitle="Medicines issued by treating clinicians">
        {!allowed("prescriptions") ? (
          <MutedText>Prescriptions are not included in the current consent scope.</MutedText>
        ) : record.prescriptions?.length ? (
          record.prescriptions.slice(0, 12).map((prescription) => (
            <View key={prescription.id} style={styles.listItem}>
              <View style={styles.listItemTop}>
                <Text style={styles.itemTitle}>{prescription.doctor_name}</Text>
                <Badge label="Issued" tone="blue" />
              </View>
              <MutedText>
                {formatDate(prescription.issued_at)} · {prescription.hospital_name}
              </MutedText>
              <MutedText style={styles.detail}>{prescription.items.map((item) => `${item.medicine_name} ${item.dosage}`).join(" · ")}</MutedText>
              <Button
                label="Download PDF"
                onPress={() => onDownloadFile(prescription.download_url, `prescription-${prescription.id}.pdf`, prescription.id)}
                loading={downloadingId === prescription.id}
                variant="ghost"
                icon={<FileDown size={15} color={colors.navy} />}
                style={styles.inlineButton}
              />
            </View>
          ))
        ) : (
          <MutedText>No prescriptions have been issued.</MutedText>
        )}
      </SectionCard>

      <SectionCard title="Lab reports" subtitle="Results uploaded by partner hospitals">
        {!allowed("lab_reports") ? (
          <MutedText>Lab reports are not included in the current consent scope.</MutedText>
        ) : record.lab_reports?.length ? (
          record.lab_reports.slice(0, 12).map((report) => (
            <View key={report.id} style={styles.listItem}>
              <View style={styles.listItemTop}>
                <Text style={styles.itemTitle}>{report.title}</Text>
                <Badge label={report.status} tone={report.status === "reviewed" ? "green" : "blue"} />
              </View>
              <MutedText>
                {formatDate(report.report_date)} · {report.hospital_name}
              </MutedText>
              <MutedText>
                {report.test_type} · {formatBytes(report.file_size)}
              </MutedText>
              <Button
                label="Download report"
                onPress={() => onDownloadFile(report.download_url, report.original_name || `lab-report-${report.id}`, report.id)}
                loading={downloadingId === report.id}
                variant="ghost"
                icon={<FileDown size={15} color={colors.navy} />}
                style={styles.inlineButton}
              />
            </View>
          ))
        ) : (
          <MutedText>No lab reports have been uploaded.</MutedText>
        )}
      </SectionCard>

      <SectionCard title="Vaccinations" subtitle="Immunisations recorded across the network">
        {!allowed("vaccinations") ? (
          <MutedText>Vaccinations are not included in the current consent scope.</MutedText>
        ) : record.vaccinations?.length ? (
          record.vaccinations.map((vaccination) => (
            <View key={vaccination.id} style={styles.listItem}>
              <Text style={styles.itemTitle}>{vaccination.name}</Text>
              <MutedText>
                Dose {vaccination.dose_number} · {formatDate(vaccination.administered_on)} · {vaccination.hospital_name}
              </MutedText>
              {vaccination.next_due_on ? <MutedText>Next due {formatDate(vaccination.next_due_on)}</MutedText> : null}
            </View>
          ))
        ) : (
          <MutedText>No vaccinations have been recorded.</MutedText>
        )}
      </SectionCard>

      <SectionCard title="Appointments" subtitle="Past and upcoming visits">
        {!allowed("appointments") ? (
          <MutedText>Appointments are not included in the current consent scope.</MutedText>
        ) : record.appointments?.length ? (
          record.appointments.slice(0, 10).map((appointment) => (
            <View key={appointment.id} style={styles.listItem}>
              <View style={styles.listItemTop}>
                <Text style={styles.itemTitle}>{appointment.doctor_name}</Text>
                <StatusBadge status={appointment.status} />
              </View>
              <MutedText>
                {formatDateTime(appointment.scheduled_at)} · {appointment.hospital_name}
              </MutedText>
              <MutedText>Token {appointment.token_number}</MutedText>
            </View>
          ))
        ) : (
          <MutedText>No appointments have been recorded.</MutedText>
        )}
      </SectionCard>
    </>
  );
}

export function downloadNameForEvent(event: TimelineEvent): string {
  return event.metadata.original_name || `${event.type}-${event.id}`;
}

const styles = StyleSheet.create({
  identityCard: { marginBottom: spacing.md },
  identityHeader: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  unifiedId: { color: colors.blue, fontSize: 14, fontWeight: "700", letterSpacing: 1 },
  patientName: { marginTop: spacing.xs },
  qrFrame: {
    width: 108,
    height: 108,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 3,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
  qrImage: { width: 96, height: 96 },
  identityGrid: { marginTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: spacing.sm },
  clinicalFlags: { marginTop: spacing.sm, gap: spacing.sm },
  flagBox: { padding: spacing.md, borderRadius: 3 },
  flagLabel: { fontSize: 12, fontWeight: "700" },
  flagValue: { fontSize: 14, color: colors.navyInk, marginTop: 4, lineHeight: 20 },
  qrButton: { marginTop: spacing.md },
  statsRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  listItem: { paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  listItemTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: spacing.sm },
  itemTitle: { fontSize: 15, fontWeight: "600", color: colors.navyInk, flexShrink: 1 },
  detail: { fontStyle: "italic", marginTop: spacing.xs },
  inlineButton: { alignSelf: "flex-start", minHeight: 36, paddingHorizontal: spacing.sm, marginTop: spacing.sm },
});

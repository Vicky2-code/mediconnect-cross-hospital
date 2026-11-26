import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as FileSystem from "expo-file-system";
import { useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Camera, FileUp, ImagePlus } from "lucide-react-native";
import React, { useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

import { isClinicalStaff, useAuth } from "@/auth/AuthContext";
import { AsyncContent, BodyText, Button, ErrorState, MutedText, PageHeader, Screen, SectionCard, TextField } from "@/components/ui";
import { clinicalApi, patientsApi } from "@/lib/api";
import { dateInputValue, formatBytes } from "@/lib/format";
import { queryKeys } from "@/lib/queryKeys";
import { colors, spacing, typography } from "@/lib/theme";
import type { LabUploadPayload } from "@/types/api";

const MAX_BYTES = 5 * 1024 * 1024;

type SelectedAsset = LabUploadPayload["asset"] & { size: number };

function nameFromUri(uri: string, fallback: string): string {
  const clean = uri.split("?")[0].replace(/\/$/, "");
  const part = clean.split("/").pop();
  return part && /\.[a-z0-9]+$/i.test(part) ? decodeURIComponent(part) : fallback;
}

function extensionOf(name: string): string {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

export default function LabUploadScreen() {
  const { user } = useAuth();
  const allowed = isClinicalStaff(user);
  const params = useLocalSearchParams<{ patient?: string }>();
  const queryClient = useQueryClient();

  const [patientNumber, setPatientNumber] = useState("");
  const [searchedNumber, setSearchedNumber] = useState("");
  const [title, setTitle] = useState("");
  const [testType, setTestType] = useState("");
  const [reportDate, setReportDate] = useState(dateInputValue());
  const [notes, setNotes] = useState("");
  const [asset, setAsset] = useState<SelectedAsset | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadedTitle, setUploadedTitle] = useState<string | null>(null);

  const directQuery = useQuery({
    queryKey: params.patient ? queryKeys.patient(params.patient) : ["lab-upload", "none"],
    queryFn: () => patientsApi.get(params.patient as string),
    enabled: Boolean(params.patient),
  });

  const searchQuery = useQuery({
    queryKey: queryKeys.patientSearch(searchedNumber),
    queryFn: () => patientsApi.list(searchedNumber),
    enabled: Boolean(searchedNumber) && !params.patient,
  });

  const searchedPatient = !params.patient && searchedNumber
    ? searchQuery.data?.results.find((item) => item.unified_id.toUpperCase() === searchedNumber.trim().toUpperCase()) ?? null
    : null;
  const selectedPatient = (params.patient ? directQuery.data : searchedPatient) ?? null;
  const patientId = selectedPatient?.id ?? "";
  const patientLabel = selectedPatient ? `${selectedPatient.full_name} · ${selectedPatient.unified_id}` : "";
  const patientNumberValue = patientNumber || selectedPatient?.unified_id || "";
  const lookupError =
    searchedNumber && !params.patient && !searchQuery.isFetching && !searchedPatient
      ? "No patient matches that patient number."
      : null;
  const visibleError = formError ?? lookupError;

  const uploadMutation = useMutation({
    mutationFn: (payload: LabUploadPayload) => clinicalApi.uploadLabReport(payload),
    onSuccess: async (report) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["lab-reports"] }),
        queryClient.invalidateQueries({ queryKey: ["patients", patientId] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
      ]);
      setUploadedTitle(report.title);
      setFormError(null);
    },
  });

  function chooseAsset(next: SelectedAsset | null) {
    if (!next) return;
    const extension = extensionOf(next.name);
    if (!["pdf", "jpg", "jpeg", "png"].includes(extension)) {
      setFormError("Attach a PDF, JPG, or PNG file.");
      return;
    }
    if (next.size > MAX_BYTES) {
      setFormError("Lab report files must be smaller than 5 MB.");
      return;
    }
    setAsset(next);
    setFormError(null);
    setUploadedTitle(null);
  }

  async function handleCamera() {
    setFormError(null);
    if (Platform.OS === "web") {
      setFormError("Camera capture is not available on web. Choose an image from your device instead.");
      return;
    }
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setFormError("Camera permission is required to photograph a report.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsEditing: false,
    });
    if (result.canceled) return;
    const image = result.assets[0];
    const name = `lab-report-${Date.now()}.jpg`;
    chooseAsset({
      uri: image.uri,
      name,
      type: image.mimeType ?? "image/jpeg",
      blob: image.file,
      size: image.fileSize ?? 0,
    });
  }

  async function handleLibrary() {
    setFormError(null);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsEditing: false,
    });
    if (result.canceled) return;
    const image = result.assets[0];
    const extension = image.mimeType === "image/png" ? "png" : "jpg";
    const name = `lab-report-${Date.now()}.${extension}`;
    chooseAsset({
      uri: image.uri,
      name,
      type: image.mimeType ?? "image/jpeg",
      blob: image.file,
      size: image.fileSize ?? 0,
    });
  }

  async function handleFile() {
    setFormError(null);
    if (Platform.OS === "web") {
      setFormError("Use the image picker on web, or open the app on a device to attach PDFs.");
      return;
    }
    const result = await FileSystem.File.pickFileAsync({ mimeTypes: ["application/pdf", "image/jpeg", "image/png"] });
    if (result.canceled) return;
    const file = result.result;
    chooseAsset({
      uri: file.uri,
      name: nameFromUri(file.uri, file.name || "lab-report.pdf"),
      type: file.type || (extensionOf(file.name) === "pdf" ? "application/pdf" : "image/jpeg"),
      blob: file,
      size: file.size ?? 0,
    });
  }

  function handleSearch() {
    const value = patientNumberValue.trim();
    if (!value) {
      setFormError("Enter the patient number printed on their record.");
      return;
    }
    setFormError(null);
    setSearchedNumber(value);
  }

  function handleUpload() {
    if (!patientId) {
      setFormError("Select the patient before uploading.");
      return;
    }
    if (!title.trim() || !testType.trim()) {
      setFormError("Enter a report title and test type.");
      return;
    }
    if (!asset) {
      setFormError("Attach a report file or photograph.");
      return;
    }
    setFormError(null);
    setUploadedTitle(null);
    uploadMutation.mutate({
      patient: patientId,
      title: title.trim(),
      test_type: testType.trim(),
      report_date: reportDate,
      notes: notes.trim(),
      asset,
    });
  }

  if (!allowed) {
    return (
      <Screen header={<PageHeader title="Upload lab report" subtitle="Clinical staff can attach reports to a patient record." meta="Restricted" />}>
        <BodyText>Your account does not have clinical-staff permission to upload lab reports.</BodyText>
      </Screen>
    );
  }

  return (
    <Screen
      header={
        <PageHeader
          title="Upload lab report"
          subtitle="Attach a PDF or photograph to the patient’s shared record."
          meta="Clinical staff"
        />
      }
    >
      <SectionCard title="Patient" subtitle="Search by MC-XXXXXXXX patient number">
        <TextField
          label="Patient number"
          value={patientNumberValue}
          onChangeText={(value) => {
            setPatientNumber(value);
            setFormError(null);
          }}
          onSubmitEditing={handleSearch}
          placeholder="MC-XXXXXXXX"
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <Button label="Find patient" onPress={handleSearch} variant="secondary" style={styles.button} />
        {directQuery.isError ? <ErrorState error={directQuery.error} /> : null}
        {searchQuery.isError ? <ErrorState error={searchQuery.error} /> : null}
        <AsyncContent
          loading={(params.patient ? directQuery.isFetching : searchQuery.isFetching) && !patientLabel}
          error={null}
          isEmpty={Boolean(searchedNumber) && !params.patient && !searchQuery.isFetching && !patientLabel && !visibleError}
          emptyTitle="No matching patient"
          emptyMessage="Check the patient number and try again."
          skeletonLines={2}
        >
          {patientLabel ? (
            <View style={styles.selectedPatient}>
              <Text style={typography.subtitle}>{patientLabel}</Text>
              <MutedText>Patient selected for upload</MutedText>
            </View>
          ) : null}
        </AsyncContent>
      </SectionCard>

      <SectionCard title="Report details" subtitle="These fields are stored with the uploaded file">
        <TextField label="Title" value={title} onChangeText={setTitle} placeholder="Complete blood count" />
        <TextField label="Test type" value={testType} onChangeText={setTestType} placeholder="Pathology" />
        <TextField label="Report date" value={reportDate} onChangeText={setReportDate} placeholder="YYYY-MM-DD" autoCapitalize="none" helper="Use YYYY-MM-DD." />
        <TextField label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Optional clinical context" />
      </SectionCard>

      <SectionCard title="Report file" subtitle="PDF, JPG, or PNG · maximum 5 MB">
        <View style={styles.assetButtons}>
          <Button label="Camera" onPress={() => void handleCamera()} variant="secondary" icon={<Camera size={16} color={colors.navy} />} style={styles.assetButton} />
          <Button label="Photos" onPress={() => void handleLibrary()} variant="secondary" icon={<ImagePlus size={16} color={colors.navy} />} style={styles.assetButton} />
        </View>
        <Button label="Choose file" onPress={() => void handleFile()} variant="secondary" icon={<FileUp size={16} color={colors.navy} />} style={styles.button} />
        {asset ? (
          <View style={styles.selectedAsset}>
            <Text style={typography.subtitle}>{asset.name}</Text>
            <MutedText>
              {asset.size > 0 ? formatBytes(asset.size) : "Size unavailable"} · {asset.type || "type determined by extension"}
            </MutedText>
          </View>
        ) : (
          <MutedText>No file selected yet.</MutedText>
        )}
      </SectionCard>

      {uploadMutation.isError ? <ErrorState error={uploadMutation.error} onRetry={handleUpload} /> : null}
      {uploadedTitle ? <View style={styles.successCard}><Text style={typography.subtitle}>Report uploaded</Text><MutedText>{uploadedTitle} is now attached to the patient record.</MutedText></View> : null}
      {visibleError ? <Text style={styles.errorText}>{visibleError}</Text> : null}
      <Button label="Upload report" onPress={handleUpload} loading={uploadMutation.isPending} style={styles.button} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  button: { marginTop: spacing.md },
  selectedPatient: { marginTop: spacing.md, padding: spacing.md, backgroundColor: colors.tint, borderRadius: 3 },
  assetButtons: { flexDirection: "row", gap: spacing.md },
  assetButton: { flex: 1 },
  selectedAsset: { marginTop: spacing.md, padding: spacing.md, borderWidth: 1, borderColor: colors.line, borderRadius: 3 },
  successCard: { padding: spacing.md, backgroundColor: colors.greenPale, borderRadius: 3, marginBottom: spacing.md },
  errorText: { color: colors.red, fontSize: 13, marginTop: spacing.md },
});

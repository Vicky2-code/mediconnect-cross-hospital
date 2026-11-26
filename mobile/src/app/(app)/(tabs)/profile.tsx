import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { IdCard, LockKeyhole, LogOut, ShieldCheck } from "lucide-react-native";
import React, { useState } from "react";
import { RefreshControl, StyleSheet, Switch, Text, View } from "react-native";

import { isPatient, useAuth } from "@/auth/AuthContext";
import { AsyncContent, BodyText, Button, ChoiceGroup, ErrorState, KeyValue, MutedText, PageHeader, Screen, SectionCard, TextField } from "@/components/ui";
import { changePassword, patientsApi } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import { roleLabel } from "@/lib/roles";
import { colors, spacing, typography } from "@/lib/theme";
import type { PatientProfile, PatientProfileUpdate } from "@/types/api";

interface DemographicsForm {
  phone: string;
  date_of_birth: string;
  gender: string;
  blood_group: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  allergies: string;
  chronic_conditions: string;
  current_medications: string;
  height_cm: string;
  weight_kg: string;
  preferred_language: string;
}

function formFromProfile(profile: PatientProfile): DemographicsForm {
  return {
    phone: profile.phone ?? "",
    date_of_birth: profile.date_of_birth ?? "",
    gender: profile.gender || "prefer_not_to_say",
    blood_group: profile.blood_group || "unknown",
    address: profile.address ?? "",
    city: profile.city ?? "",
    state: profile.state ?? "",
    pincode: profile.pincode ?? "",
    emergency_contact_name: profile.emergency_contact_name ?? "",
    emergency_contact_phone: profile.emergency_contact_phone ?? "",
    allergies: profile.allergies ?? "",
    chronic_conditions: profile.chronic_conditions ?? "",
    current_medications: profile.current_medications ?? "",
    height_cm: profile.height_cm ?? "",
    weight_kg: profile.weight_kg ?? "",
    preferred_language: profile.preferred_language ?? "",
  };
}

export default function ProfileScreen() {
  const { user, signOut, biometricAvailable, biometricEnabled, setBiometricPreference } = useAuth();
  const patient = isPatient(user);
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: queryKeys.myPatient,
    queryFn: patientsApi.me,
    enabled: patient,
  });

  const [draftForm, setDraftForm] = useState<DemographicsForm | null>(null);
  const [demographicsError, setDemographicsError] = useState<string | null>(null);
  const [demographicsSaved, setDemographicsSaved] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [preferenceError, setPreferenceError] = useState<unknown>(null);
  const [logoutError, setLogoutError] = useState<unknown>(null);

  const form = draftForm ?? (profileQuery.data ? formFromProfile(profileQuery.data) : null);

  const updateMutation = useMutation({
    mutationFn: (payload: PatientProfileUpdate) => patientsApi.updateMe(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.myPatient }),
        queryClient.invalidateQueries({ queryKey: ["patients"] }),
      ]);
      setDemographicsError(null);
      setDraftForm(null);
      setDemographicsSaved(true);
    },
  });

  const passwordMutation = useMutation({
    mutationFn: () => changePassword(currentPassword, newPassword),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordError(null);
      setPasswordSaved(true);
    },
  });

  function updateField<K extends keyof DemographicsForm>(key: K, value: DemographicsForm[K]) {
    if (!form) return;
    setDraftForm({ ...form, [key]: value });
    setDemographicsSaved(false);
  }

  function handleDemographicsSave() {
    if (!form) return;
    if (form.date_of_birth && Number.isNaN(new Date(form.date_of_birth).getTime())) {
      setDemographicsError("Enter a valid date of birth in YYYY-MM-DD format.");
      return;
    }
    if (form.height_cm && Number.isNaN(Number(form.height_cm))) {
      setDemographicsError("Height must be a number in centimetres.");
      return;
    }
    if (form.weight_kg && Number.isNaN(Number(form.weight_kg))) {
      setDemographicsError("Weight must be a number in kilograms.");
      return;
    }

    const payload: PatientProfileUpdate = {
      phone: form.phone.trim(),
      date_of_birth: form.date_of_birth.trim() || null,
      gender: form.gender,
      blood_group: form.blood_group,
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
      emergency_contact_name: form.emergency_contact_name.trim(),
      emergency_contact_phone: form.emergency_contact_phone.trim(),
      allergies: form.allergies.trim(),
      chronic_conditions: form.chronic_conditions.trim(),
      current_medications: form.current_medications.trim(),
      height_cm: form.height_cm.trim() || null,
      weight_kg: form.weight_kg.trim() || null,
      preferred_language: form.preferred_language.trim() || "English",
    };
    setDemographicsError(null);
    updateMutation.mutate(payload);
  }

  function handlePasswordChange() {
    if (!currentPassword) {
      setPasswordError("Enter your current password.");
      return;
    }
    if (newPassword.length < 10) {
      setPasswordError("New passwords must be at least 10 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }
    setPasswordError(null);
    setPasswordSaved(false);
    passwordMutation.mutate();
  }

  async function handleBiometricToggle(enabled: boolean) {
    setPreferenceError(null);
    try {
      await setBiometricPreference(enabled);
    } catch (error) {
      setPreferenceError(error);
    }
  }

  async function handleSignOut() {
    setLogoutError(null);
    try {
      await signOut();
      router.replace("/sign-in");
    } catch (error) {
      setLogoutError(error);
    }
  }

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={profileQuery.isFetching}
          onRefresh={() => void profileQuery.refetch()}
          tintColor={colors.blue}
        />
      }
      header={
        <PageHeader
          title="Account & settings"
          subtitle="Keep your contact details current and manage how you unlock MediConnect."
          meta={roleLabel(user?.role)}
        />
      }
    >
      <SectionCard title="Signed in as" subtitle="Your MediConnect account">
        <KeyValue label="Name" value={user?.full_name || "—"} />
        <KeyValue label="Email" value={user?.email || "—"} />
        <KeyValue label="Phone" value={user?.phone || "—"} />
        <KeyValue label="Role" value={roleLabel(user?.role)} />
        <KeyValue label="Hospital" value={user?.hospital_name || "—"} />
        {patient ? <KeyValue label="Patient number" value={profileQuery.data?.unified_id || user?.patient_id || "—"} mono /> : null}
      </SectionCard>

      {patient ? (
        <SectionCard title="Patient details" subtitle="Used by hospitals to identify and contact you safely">
          <AsyncContent
            loading={profileQuery.isPending}
            error={profileQuery.error}
            onRetry={() => void profileQuery.refetch()}
            skeletonLines={5}
          >
            {form ? (
              <View>
                <TextField label="Phone" value={form.phone} onChangeText={(value) => updateField("phone", value)} keyboardType="phone-pad" autoCapitalize="none" />
                <TextField label="Date of birth" value={form.date_of_birth} onChangeText={(value) => updateField("date_of_birth", value)} placeholder="YYYY-MM-DD" autoCapitalize="none" helper="Use YYYY-MM-DD." />
                <ChoiceGroup
                  label="Gender"
                  value={form.gender}
                  options={[
                    { value: "female", label: "Female" },
                    { value: "male", label: "Male" },
                    { value: "non_binary", label: "Non-binary" },
                    { value: "prefer_not_to_say", label: "Prefer not to say" },
                  ]}
                  onChange={(value) => updateField("gender", value)}
                />
                <ChoiceGroup
                  label="Blood group"
                  value={form.blood_group}
                  options={[
                    { value: "unknown", label: "Unknown" },
                    { value: "A+", label: "A+" },
                    { value: "A-", label: "A-" },
                    { value: "B+", label: "B+" },
                    { value: "B-", label: "B-" },
                    { value: "AB+", label: "AB+" },
                    { value: "AB-", label: "AB-" },
                    { value: "O+", label: "O+" },
                    { value: "O-", label: "O-" },
                  ]}
                  onChange={(value) => updateField("blood_group", value)}
                />
                <TextField label="Address" value={form.address} onChangeText={(value) => updateField("address", value)} multiline />
                <TextField label="City" value={form.city} onChangeText={(value) => updateField("city", value)} />
                <TextField label="State" value={form.state} onChangeText={(value) => updateField("state", value)} />
                <TextField label="PIN code" value={form.pincode} onChangeText={(value) => updateField("pincode", value)} keyboardType="numeric" autoCapitalize="none" />
                <TextField label="Emergency contact name" value={form.emergency_contact_name} onChangeText={(value) => updateField("emergency_contact_name", value)} />
                <TextField label="Emergency contact phone" value={form.emergency_contact_phone} onChangeText={(value) => updateField("emergency_contact_phone", value)} keyboardType="phone-pad" autoCapitalize="none" />
                <TextField label="Allergies" value={form.allergies} onChangeText={(value) => updateField("allergies", value)} multiline helper="List known allergies, or leave blank if none are recorded." />
                <TextField label="Chronic conditions" value={form.chronic_conditions} onChangeText={(value) => updateField("chronic_conditions", value)} multiline />
                <TextField label="Current medicines" value={form.current_medications} onChangeText={(value) => updateField("current_medications", value)} multiline />
                <TextField label="Height (cm)" value={form.height_cm} onChangeText={(value) => updateField("height_cm", value)} keyboardType="decimal-pad" autoCapitalize="none" />
                <TextField label="Weight (kg)" value={form.weight_kg} onChangeText={(value) => updateField("weight_kg", value)} keyboardType="decimal-pad" autoCapitalize="none" />
                <TextField label="Preferred language" value={form.preferred_language} onChangeText={(value) => updateField("preferred_language", value)} />
                {demographicsError ? <Text style={styles.errorText}>{demographicsError}</Text> : null}
                {updateMutation.isError ? <ErrorState error={updateMutation.error} /> : null}
                {demographicsSaved ? <Text style={styles.successText}>Patient details saved.</Text> : null}
                <Button label="Save patient details" onPress={handleDemographicsSave} loading={updateMutation.isPending} style={styles.saveButton} />
              </View>
            ) : null}
          </AsyncContent>
        </SectionCard>
      ) : null}

      <SectionCard title="Password" subtitle="Use at least 10 characters and a mix of letters, numbers, and symbols">
        <TextField label="Current password" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry autoCapitalize="none" />
        <TextField label="New password" value={newPassword} onChangeText={setNewPassword} secureTextEntry autoCapitalize="none" />
        <TextField label="Confirm new password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoCapitalize="none" />
        {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
        {passwordMutation.isError ? <ErrorState error={passwordMutation.error} /> : null}
        {passwordSaved ? <Text style={styles.successText}>Password changed. Use it the next time you sign in.</Text> : null}
        <Button
          label="Change password"
          onPress={handlePasswordChange}
          loading={passwordMutation.isPending}
          variant="secondary"
          icon={<LockKeyhole size={16} color={colors.navy} />}
          style={styles.saveButton}
        />
      </SectionCard>

      <SectionCard title="Biometric unlock" subtitle="Quickly resume an existing session on this device">
        {biometricAvailable ? (
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={typography.body}>Use fingerprint or face unlock</Text>
              <MutedText>Tokens remain protected in SecureStore; biometric access only unlocks the app.</MutedText>
            </View>
            <Switch
              accessibilityLabel="Use biometric unlock"
              value={biometricEnabled}
              onValueChange={(value) => void handleBiometricToggle(value)}
              trackColor={{ false: colors.line, true: colors.blue }}
              thumbColor={colors.white}
            />
          </View>
        ) : (
          <MutedText>This device does not have an enrolled fingerprint or face unlock method.</MutedText>
        )}
        {preferenceError ? <ErrorState error={preferenceError} /> : null}
      </SectionCard>

      <SectionCard title="Privacy" subtitle="How record access is handled">
        <BodyText>
          MediConnect is designed with privacy-by-design principles. Record access is authenticated, consent-aware, and written to an access log. The app does not claim HIPAA or ABDM certification.
        </BodyText>
      </SectionCard>

      {logoutError ? <ErrorState error={logoutError} /> : null}
      <Button
        label="Sign out securely"
        onPress={() => void handleSignOut()}
        variant="danger"
        icon={<LogOut size={16} color={colors.white} />}
        style={styles.logout}
      />
      <View style={styles.footerMark}>
        <IdCard size={16} color={colors.grey} />
        <MutedText>MediConnect · Cross-hospital care record</MutedText>
      </View>
      <View style={styles.footerMark}>
        <ShieldCheck size={16} color={colors.grey} />
        <MutedText>Protected session · {roleLabel(user?.role)}</MutedText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  errorText: { color: colors.red, fontSize: 13, marginTop: spacing.sm },
  successText: { color: colors.green, fontSize: 13, marginTop: spacing.sm },
  saveButton: { marginTop: spacing.md },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  logout: { marginTop: spacing.md },
  footerMark: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.md },
});

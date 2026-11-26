import { router } from "expo-router";
import { Eye, EyeOff, FingerprintPattern } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { BodyText, Button, Card, MutedText, PageHeader, Screen, TextField } from "@/components/ui";
import { toApiError } from "@/lib/errors";
import { landingRoute } from "@/lib/roles";
import { colors, spacing, typography } from "@/lib/theme";

const demoAccounts = [
  { label: "Patient", email: "ananya.raman@mediconnect.in", password: "Patient@12345" },
  { label: "Doctor", email: "meera.krishnan@mediconnect.in", password: "Demo@12345" },
  { label: "Nurse", email: "nurse.kaveri@mediconnect.in", password: "Demo@12345" },
  { label: "Chennai admin", email: "admin.chennai@mediconnect.in", password: "Admin@12345" },
  { label: "Network admin", email: "super@mediconnect.in", password: "Super@12345" },
];

export default function SignInScreen() {
  const { status, user, signIn, unlockWithBiometrics, biometricEnabled } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);

  useEffect(() => {
    if (status === "authenticated" && user) router.replace(landingRoute(user.role));
  }, [status, user]);

  async function handleSignIn() {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (signInError) {
      setError(toApiError(signInError).displayMessage);
    } finally {
      setBusy(false);
    }
  }

  async function handleUnlock() {
    setUnlockBusy(true);
    setError(null);
    const unlocked = await unlockWithBiometrics();
    setUnlockBusy(false);
    if (!unlocked) setError("Biometric unlock was cancelled or is unavailable. Sign in with your password.");
  }

  return (
    <Screen
      header={
        <PageHeader
          title="One record. Every hospital."
          subtitle="Sign in to access your care timeline, appointments, consents, and shared clinical records."
          meta="Secure access"
        />
      }
    >
      <Card>
        <Text style={typography.subtitle}>Account access</Text>
        <View style={styles.formSpacing} />
        <TextField
          label="Email address"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <View style={styles.passwordRow}>
          <View style={styles.passwordField}>
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Your password"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showPassword ? "Hide password" : "Show password"}
            onPress={() => setShowPassword((visible) => !visible)}
            style={styles.eyeButton}
          >
            {showPassword ? <EyeOff size={20} color={colors.grey} /> : <Eye size={20} color={colors.grey} />}
          </Pressable>
        </View>
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
        <Button label="Sign in" onPress={handleSignIn} loading={busy} style={styles.primaryAction} />
        {biometricEnabled ? (
          <Button
            label="Unlock with biometrics"
            onPress={handleUnlock}
            loading={unlockBusy}
            variant="secondary"
            icon={<FingerprintPattern size={17} color={colors.navy} />}
            style={styles.secondaryAction}
          />
        ) : null}
      </Card>

      <Card>
        <Text style={typography.subtitle}>Seeded demo accounts</Text>
        <MutedText style={styles.demoIntro}>These accounts are created by the backend demo seed. Use one to explore the role-specific workspace.</MutedText>
        <View style={styles.demoList}>
          {demoAccounts.map((account) => (
            <Pressable
              key={account.email}
              accessibilityRole="button"
              onPress={() => {
                setEmail(account.email);
                setPassword(account.password);
                setError(null);
              }}
              style={({ pressed }) => [styles.demoRow, pressed && { opacity: 0.65 }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.demoLabel}>{account.label}</Text>
                <Text style={styles.demoEmail}>{account.email}</Text>
              </View>
              <Text style={styles.demoUse}>Use</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <BodyText style={styles.privacyNote}>
        MediConnect is designed with privacy-by-design principles. Access to records is authenticated, consent-aware, and logged.
      </BodyText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  formSpacing: { height: spacing.md },
  passwordRow: { flexDirection: "row", alignItems: "flex-start" },
  passwordField: { flex: 1 },
  eyeButton: { height: 46, justifyContent: "flex-end", paddingHorizontal: spacing.sm },
  errorBox: {
    borderLeftWidth: 3,
    borderLeftColor: colors.red,
    backgroundColor: colors.redPale,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: { color: colors.red, fontSize: 14, lineHeight: 20 },
  primaryAction: { marginTop: spacing.sm },
  secondaryAction: { marginTop: spacing.sm },
  demoIntro: { marginTop: spacing.sm },
  demoList: { marginTop: spacing.md },
  demoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  demoLabel: { fontSize: 14, fontWeight: "600", color: colors.navy },
  demoEmail: { fontSize: 12, color: colors.grey, marginTop: 2 },
  demoUse: { fontSize: 13, fontWeight: "600", color: colors.blue },
  privacyNote: { color: colors.grey, fontSize: 13, marginTop: spacing.sm },
});

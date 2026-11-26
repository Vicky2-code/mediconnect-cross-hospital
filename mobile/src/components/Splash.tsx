import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { BrandMark } from "@/components/ui";
import { colors, spacing, typography } from "@/lib/theme";

export function Splash({ label = "Preparing your workspace" }: { label?: string }) {
  return (
    <View style={styles.container}>
      <BrandMark size={44} />
      <Text style={styles.title}>MediConnect</Text>
      <Text style={styles.subtitle}>{label}</Text>
      <ActivityIndicator color={colors.pale} style={styles.spinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  title: {
    ...typography.title,
    color: colors.white,
    marginTop: spacing.lg,
  },
  subtitle: {
    color: colors.pale,
    fontSize: 14,
    marginTop: spacing.sm,
  },
  spinner: {
    marginTop: spacing.xl,
  },
});

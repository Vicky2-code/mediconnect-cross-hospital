import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React from "react";

import { AppProviders } from "@/providers/AppProviders";
import { colors } from "@/lib/theme";

export default function RootLayout() {
  return (
    <AppProviders>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.paper },
        }}
      />
    </AppProviders>
  );
}

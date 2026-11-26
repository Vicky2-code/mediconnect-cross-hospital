import { Tabs } from "expo-router";
import { Bell, CalendarDays, FileText, Home, ShieldCheck, User } from "lucide-react-native";
import React from "react";
import { StyleSheet } from "react-native";

import { isPatient, useAuth } from "@/auth/AuthContext";
import { colors, spacing, typography } from "@/lib/theme";

export default function TabLayout() {
  const { user } = useAuth();
  const patient = isPatient(user);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.grey,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.line,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 62,
          paddingBottom: 6,
          paddingTop: 4,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          fontFamily: typography.font,
        },
        tabBarItemStyle: { paddingVertical: spacing.xs },
      }}
    >
      <Tabs.Screen name="home" options={{ title: "Home", tabBarIcon: ({ color, size }) => <Home size={size} color={color} /> }} />
      <Tabs.Screen
        name="records"
        options={{
          title: patient ? "Record" : "Patients",
          tabBarIcon: ({ color, size }) => <FileText size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="appointments"
        options={{ title: "Appointments", tabBarIcon: ({ color, size }) => <CalendarDays size={size} color={color} /> }}
      />
      <Tabs.Screen
        name="consents"
        options={{ title: "Consents", tabBarIcon: ({ color, size }) => <ShieldCheck size={size} color={color} /> }}
      />
      <Tabs.Screen name="notifications" options={{ title: "Alerts", tabBarIcon: ({ color, size }) => <Bell size={size} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color, size }) => <User size={size} color={color} /> }} />
    </Tabs>
  );
}

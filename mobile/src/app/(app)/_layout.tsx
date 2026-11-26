import { router, Stack } from "expo-router";
import React, { useEffect } from "react";

import { useAuth } from "@/auth/AuthContext";
import { Splash } from "@/components/Splash";
import { colors } from "@/lib/theme";

export default function ProtectedLayout() {
  const { status } = useAuth();

  useEffect(() => {
    if (status === "guest") router.replace("/sign-in");
  }, [status]);

  if (status !== "authenticated") return <Splash label={status === "guest" ? "Returning to sign in" : "Checking your session"} />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.paper },
      }}
    />
  );
}

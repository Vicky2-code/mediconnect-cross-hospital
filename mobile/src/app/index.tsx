import { router } from "expo-router";
import React, { useEffect } from "react";

import { useAuth } from "@/auth/AuthContext";
import { Splash } from "@/components/Splash";
import { landingRoute } from "@/lib/roles";

export default function EntryScreen() {
  const { status, user } = useAuth();

  useEffect(() => {
    if (status === "loading") return;
    router.replace(status === "authenticated" && user ? landingRoute(user.role) : "/sign-in");
  }, [status, user]);

  return <Splash />;
}

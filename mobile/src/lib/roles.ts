import { isAdmin, isClinicalStaff, isDoctor, isPatient, isStaff } from "@/auth/AuthContext";
import { titleCase } from "@/lib/format";
import type { Role, User } from "@/types/api";

export function roleLabel(role: Role | undefined): string {
  if (!role) return "User";
  return role === "super_admin" ? "Network administrator" : titleCase(role);
}

export function landingRoute(role: Role | undefined): string {
  if (role === "patient") return "/home";
  if (role === "doctor" || role === "nurse") return "/queue";
  if (role === "hospital_admin" || role === "super_admin") return "/analytics";
  return "/home";
}

export const permissions = {
  viewQueue: isStaff,
  viewAnalytics: isAdmin,
  uploadLab: isClinicalStaff,
  grantConsent: isPatient,
  emergencyAccess: isDoctor,
  searchPatients: isStaff,
  viewAccessLog: (user: User | null) => Boolean(user),
  manageConsents: (user: User | null) => Boolean(user),
};

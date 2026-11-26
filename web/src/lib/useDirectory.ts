import { useQuery } from "@tanstack/react-query";

import { api } from "./api";
import type { Department, Doctor, Hospital, Paginated } from "../types/api";

export function usePublicHospitals() {
  return useQuery({
    queryKey: ["hospitals", "public"],
    queryFn: async () => (await api.get<Paginated<Hospital>>("/hospitals/?page_size=24&ordering=name")).data,
  });
}

export function usePublicDepartments() {
  return useQuery({
    queryKey: ["departments", "public"],
    queryFn: async () => (await api.get<Paginated<Department>>("/departments/?page_size=100")).data,
  });
}

export function usePublicDoctors() {
  return useQuery({
    queryKey: ["doctors", "public"],
    queryFn: async () => (await api.get<Paginated<Doctor>>("/doctors/?page_size=100")).data,
  });
}

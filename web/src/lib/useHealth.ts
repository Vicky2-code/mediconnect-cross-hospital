import { useQuery } from "@tanstack/react-query";

import { api } from "./api";

export interface HealthResponse {
  status: string;
  database: string;
  service: string;
  time: string;
}

export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: async () => {
      const response = await api.get<HealthResponse>("/health/");
      return response.data;
    },
    refetchInterval: 60000,
    retry: 1,
    staleTime: 30000,
  });
}

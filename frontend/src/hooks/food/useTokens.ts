import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../../lib/axios";
import { MealToken, MealSummary } from "../../types/food";

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export function useGetTodayTokens(date?: string, mealType?: string) {
  return useQuery<MealToken[], Error>({
    queryKey: ["food-tokens-today", date, mealType],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (date) params.append("date", date);
      if (mealType && mealType !== "all") params.append("meal_type", mealType);

      const response = await api.get<ApiResponse<MealToken[]>>(`/food/tokens/today?${params.toString()}`);
      return response.data.data;
    },
    refetchInterval: 10000, // Auto-refresh tokens every 10 seconds for real-time claim board sync!
  });
}

export function useGenerateTokens() {
  const queryClient = useQueryClient();
  return useMutation<{ tokens_generated: number }, Error, { date: string; meal_type: string }>({
    mutationFn: async (payload) => {
      const response = await api.post<ApiResponse<{ tokens_generated: number }>>("/food/tokens/generate", payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-tokens-today"] });
      queryClient.invalidateQueries({ queryKey: ["food-tokens-summary"] });
    },
  });
}

export function useClaimToken() {
  const queryClient = useQueryClient();
  return useMutation<MealToken, Error, string>({
    mutationFn: async (tokenCode) => {
      const response = await api.post<ApiResponse<MealToken>>("/food/tokens/claim", { token_code: tokenCode });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-tokens-today"] });
      queryClient.invalidateQueries({ queryKey: ["food-tokens-summary"] });
      queryClient.invalidateQueries({ queryKey: ["food-attendance-history"] });
    },
  });
}

export function useCancelToken() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (tokenId: string) => {
      await api.delete<ApiResponse<void>>(`/food/tokens/${tokenId}/cancel`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-tokens-today"] });
      queryClient.invalidateQueries({ queryKey: ["food-tokens-summary"] });
    },
  });
}

export function useToggleMyAvailability() {
  const queryClient = useQueryClient();
  return useMutation<MealToken | null, Error, { date: string; meal_type: string; available: boolean }>({
    mutationFn: async (payload) => {
      const response = await api.post<ApiResponse<MealToken | null>>("/food/tokens/my-availability", payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-tokens-today"] });
      queryClient.invalidateQueries({ queryKey: ["food-tokens-summary"] });
      queryClient.invalidateQueries({ queryKey: ["food-attendance-history"] });
    },
  });
}

export function useTokenSummary() {
  return useQuery<MealSummary[], Error>({
    queryKey: ["food-tokens-summary"],
    queryFn: async () => {
      const response = await api.get<ApiResponse<MealSummary[]>>("/food/tokens/summary");
      return response.data.data;
    },
  });
}

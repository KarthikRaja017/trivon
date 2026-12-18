import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../../lib/axios";
import { MealPlan, ResidentMealPlan } from "../../types/food";

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export function useGetMealPlan() {
  return useQuery<MealPlan, Error>({
    queryKey: ["food-meal-plan"],
    queryFn: async () => {
      const response = await api.get<ApiResponse<MealPlan>>("/food/meal-plan");
      return response.data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateMealPlan() {
  const queryClient = useQueryClient();
  return useMutation<MealPlan, Error, Partial<MealPlan>>({
    mutationFn: async (updatedPlan) => {
      const response = await api.put<ApiResponse<MealPlan>>("/food/meal-plan", updatedPlan);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-meal-plan"] });
    },
  });
}

export function useGetResidentPlans() {
  return useQuery<ResidentMealPlan[], Error>({
    queryKey: ["food-resident-plans"],
    queryFn: async () => {
      const response = await api.get<ApiResponse<ResidentMealPlan[]>>("/food/resident-plans");
      return response.data.data;
    },
    staleTime: 2 * 60 * 1000,
  });
}

export function useUpdateResidentPlan(residentId: string) {
  const queryClient = useQueryClient();
  return useMutation<ResidentMealPlan, Error, Partial<ResidentMealPlan>>({
    mutationFn: async (updatedPlan) => {
      const response = await api.put<ApiResponse<ResidentMealPlan>>(`/food/resident-plans/${residentId}`, updatedPlan);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-resident-plans"] });
    },
  });
}

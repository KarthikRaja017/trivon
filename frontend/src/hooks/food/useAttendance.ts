import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../../lib/axios";
import { MealAttendance } from "../../types/food";

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface PaginatedAttendance {
  attendance: MealAttendance[];
  total: number;
  page: number;
  pages: number;
}

export interface AttendanceAnalytics {
  resident_name: string;
  total_allocated: number;
  total_claimed: number;
  claim_rate: number;
}

export function useSubmitAttendance() {
  const queryClient = useQueryClient();
  return useMutation<MealAttendance, Error, {
    date: string;
    meal_type: string;
    total_expected: number;
    total_claimed: number;
    total_missed: number;
    notes?: string;
    claimed_resident_ids: string[];
  }>({
    mutationFn: async (payload) => {
      const response = await api.post<ApiResponse<MealAttendance>>("/food/attendance", payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-attendance-history"] });
      queryClient.invalidateQueries({ queryKey: ["food-attendance-analytics"] });
      queryClient.invalidateQueries({ queryKey: ["food-tokens-today"] });
    },
  });
}

export function useAttendanceHistory(page = 1, perPage = 10, mealType?: string) {
  return useQuery<PaginatedAttendance, Error>({
    queryKey: ["food-attendance-history", page, perPage, mealType],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append("page", page.toString());
      params.append("per_page", perPage.toString());
      if (mealType && mealType !== "all") params.append("meal_type", mealType);

      const response = await api.get<ApiResponse<PaginatedAttendance>>(`/food/attendance/history?${params.toString()}`);
      return response.data.data;
    },
  });
}

export function useAttendanceAnalytics() {
  return useQuery<AttendanceAnalytics[], Error>({
    queryKey: ["food-attendance-analytics"],
    queryFn: async () => {
      const response = await api.get<ApiResponse<AttendanceAnalytics[]>>("/food/attendance/analytics");
      return response.data.data;
    },
  });
}

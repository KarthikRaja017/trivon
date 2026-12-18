import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../../lib/axios";
import { MealFeedback } from "../../types/food";

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface FeedbackSummary {
  avg_ratings: {
    breakfast: number;
    lunch: number;
    dinner: number;
  };
  recent_feedback: MealFeedback[];
}

export function useSubmitFeedback() {
  const queryClient = useQueryClient();
  return useMutation<MealFeedback, Error, {
    date: string;
    meal_type: string;
    rating: number;
    comment?: string;
  }>({
    mutationFn: async (payload) => {
      const response = await api.post<ApiResponse<MealFeedback>>("/food/feedback", payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-feedback-summary"] });
    },
  });
}

export function useFeedbackSummary() {
  return useQuery<FeedbackSummary, Error>({
    queryKey: ["food-feedback-summary"],
    queryFn: async () => {
      const response = await api.get<ApiResponse<FeedbackSummary>>("/food/feedback/summary");
      return response.data.data;
    },
  });
}

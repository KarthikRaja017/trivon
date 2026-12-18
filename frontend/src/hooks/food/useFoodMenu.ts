import { useQuery, useMutation } from "@tanstack/react-query";
import api from "../../lib/axios";

export interface WeeklyFoodMenu {
  id?: string;
  day_of_week: number; // 0=Monday, 6=Sunday
  breakfast_items?: string;
  lunch_items?: string;
  dinner_items?: string;
  breakfast_price?: number;
  lunch_price?: number;
  dinner_price?: number;
}

export function useGetFoodMenu() {
  return useQuery({
    queryKey: ["foodMenu"],
    queryFn: async () => {
      const response = await api.get(`/food/menu`);
      return response.data.data as WeeklyFoodMenu[];
    },
  });
}

export function useSaveFoodMenu() {
  return useMutation({
    mutationFn: async (menuData: WeeklyFoodMenu) => {
      const response = await api.put("/food/menu", menuData);
      return response.data.data as WeeklyFoodMenu;
    },
  });
}

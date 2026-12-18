import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../../lib/axios";
import { GroceryItem, GroceryPurchase, GroceryUsage } from "../../types/food";

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface PaginatedPurchases {
  purchases: GroceryPurchase[];
  total: number;
  page: number;
  pages: number;
}

export function useGroceryItems() {
  return useQuery<GroceryItem[], Error>({
    queryKey: ["food-grocery-items"],
    queryFn: async () => {
      const response = await api.get<ApiResponse<GroceryItem[]>>("/food/grocery");
      return response.data.data;
    },
  });
}

export function useLowStockItems() {
  return useQuery<GroceryItem[], Error>({
    queryKey: ["food-grocery-low-stock"],
    queryFn: async () => {
      const response = await api.get<ApiResponse<GroceryItem[]>>("/food/grocery/low-stock");
      return response.data.data;
    },
  });
}

export function useAddGroceryItem() {
  const queryClient = useQueryClient();
  return useMutation<GroceryItem, Error, Partial<GroceryItem>>({
    mutationFn: async (payload) => {
      const response = await api.post<ApiResponse<GroceryItem>>("/food/grocery", payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-grocery-items"] });
      queryClient.invalidateQueries({ queryKey: ["food-grocery-low-stock"] });
    },
  });
}

export function useUpdateGroceryItem(id: string) {
  const queryClient = useQueryClient();
  return useMutation<GroceryItem, Error, Partial<GroceryItem>>({
    mutationFn: async (payload) => {
      const response = await api.put<ApiResponse<GroceryItem>>(`/food/grocery/${id}`, payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-grocery-items"] });
      queryClient.invalidateQueries({ queryKey: ["food-grocery-low-stock"] });
    },
  });
}

export function useLogPurchase() {
  const queryClient = useQueryClient();
  return useMutation<GroceryPurchase, Error, {
    item_id: string;
    quantity: number;
    cost_per_unit: number;
    notes?: string;
    invoice_photo?: string;
  }>({
    mutationFn: async (payload) => {
      const response = await api.post<ApiResponse<GroceryPurchase>>("/food/grocery/purchase", payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-grocery-items"] });
      queryClient.invalidateQueries({ queryKey: ["food-grocery-low-stock"] });
      queryClient.invalidateQueries({ queryKey: ["food-grocery-purchases"] });
    },
  });
}

export function usePurchaseHistory(page = 1, perPage = 10) {
  return useQuery<PaginatedPurchases, Error>({
    queryKey: ["food-grocery-purchases", page, perPage],
    queryFn: async () => {
      const response = await api.get<ApiResponse<PaginatedPurchases>>(`/food/grocery/purchases?page=${page}&per_page=${perPage}`);
      return response.data.data;
    },
  });
}

export function useGroceryUsages() {
  return useQuery<GroceryUsage[], Error>({
    queryKey: ["food-grocery-usages"],
    queryFn: async () => {
      const response = await api.get<ApiResponse<GroceryUsage[]>>("/food/grocery/usage");
      return response.data.data;
    },
  });
}

export function useLogUsage() {
  const queryClient = useQueryClient();
  return useMutation<GroceryUsage, Error, Partial<GroceryUsage>>({
    mutationFn: async (payload) => {
      const response = await api.post<ApiResponse<GroceryUsage>>("/food/grocery/usage", payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-grocery-items"] });
      queryClient.invalidateQueries({ queryKey: ["food-grocery-low-stock"] });
      queryClient.invalidateQueries({ queryKey: ["food-grocery-usages"] });
    },
  });
}

export function useDeleteAllGroceryItems() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, void>({
    mutationFn: async () => {
      await api.delete("/food/grocery/all");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["food-grocery-items"] });
      queryClient.invalidateQueries({ queryKey: ["food-grocery-low-stock"] });
    },
  });
}

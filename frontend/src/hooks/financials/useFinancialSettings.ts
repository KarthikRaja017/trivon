import { useQuery, useMutation } from "@tanstack/react-query";
import api from "../../lib/axios";

export interface FinancialSettings {
  id?: string;
  default_rent_due_day: number;
  late_fee_percent: number;
  tax_percent: number;
  show_net_profit: boolean;
  show_pending_dues: boolean;
  currency_symbol: string;
  owner_upi_id?: string;
  owner_upi_name?: string;
}

export function useGetFinancialSettings() {
  return useQuery({
    queryKey: ["financialSettings"],
    queryFn: async () => {
      const response = await api.get("/financials/settings");
      return response.data.data as FinancialSettings;
    },
  });
}

export function useUpdateFinancialSettings() {
  return useMutation({
    mutationFn: async (settingsData: Partial<FinancialSettings>) => {
      const response = await api.put("/financials/settings", settingsData);
      return response.data.data as FinancialSettings;
    },
  });
}

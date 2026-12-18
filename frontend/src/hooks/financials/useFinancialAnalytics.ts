import { useState, useEffect } from "react";
import { FinancialSummary, MonthlyTrend } from "../../types/financials";
import api from "../../lib/axios";

export function useFinancialAnalytics(month?: number, year?: number) {
  const [summary, setSummary] = useState<FinancialSummary>({
    total_revenue: 0,
    total_expenses: 0,
    net_profit: 0,
    collection_rate: 0,
    pending_amount: 0,
    overdue_amount: 0,
    total_invoices: 0,
    paid_count: 0,
    pending_count: 0,
    overdue_count: 0,
  });
  const [trend, setTrend] = useState<MonthlyTrend[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (month) params.month = month;
      if (year) params.year = year;

      const [summaryRes, trendRes] = await Promise.all([
        api.get("/financials/analytics/summary", { params }),
        api.get("/financials/analytics/monthly-trend", { params: { months: 6 } })
      ]);

      if (summaryRes.data?.data) {
        setSummary(summaryRes.data.data);
      }
      if (trendRes.data?.data) {
        setTrend(trendRes.data.data);
      }
    } catch (err) {
      console.error("Failed to fetch real-time financial analytics", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [month, year]);

  return {
    summary,
    trend,
    loading,
    refresh: fetchAnalytics
  };
}

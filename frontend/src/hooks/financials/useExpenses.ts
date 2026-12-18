import { useState, useEffect } from "react";
import { ExpenseRecord } from "../../types/financials";
import api from "../../lib/axios";

export function useExpenses(filters?: {
  category?: string;
  month?: number;
  year?: number;
}) {
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filters?.category && filters.category !== "all") {
        params.category = filters.category;
      }
      if (filters?.month) params.month = filters.month;
      if (filters?.year) params.year = filters.year;

      const res = await api.get("/financials/expenses", { params });
      if (res.data?.data?.expenses) {
        setExpenses(res.data.data.expenses);
      }
    } catch (err) {
      console.error("Failed to fetch expenses", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, [filters?.category, filters?.month, filters?.year]);

  const addExpense = async (data: Partial<ExpenseRecord>) => {
    try {
      const res = await api.post("/financials/expenses", {
        category: data.category,
        description: data.description,
        amount: data.amount,
        expense_date: data.expense_date,
        payment_method: data.payment_method,
        vendor_name: data.vendor_name,
        notes: data.notes
      });
      fetchExpenses();
      return res.data?.data;
    } catch (err) {
      console.error("Failed to add expense", err);
      alert("Failed to add expense.");
    }
  };

  const deleteExpense = async (id: string) => {
    try {
      await api.delete(`/financials/expenses/${id}`);
      fetchExpenses();
    } catch (err) {
      console.error("Failed to delete expense", err);
    }
  };

  return {
    expenses,
    loading,
    addExpense,
    deleteExpense,
    refresh: fetchExpenses
  };
}

import { useState, useEffect } from "react";
import { SecurityDeposit } from "../../types/financials";
import api from "../../lib/axios";

export function useDeposits() {
  const [deposits, setDeposits] = useState<SecurityDeposit[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchDeposits = async () => {
    setLoading(true);
    try {
      const res = await api.get("/financials/deposits");
      if (res.data?.data) {
        setDeposits(res.data.data);
      }
    } catch (err) {
      console.error("Failed to fetch deposits", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeposits();
  }, []);

  const addDeposit = async (data: Partial<SecurityDeposit>) => {
    try {
      const res = await api.post("/financials/deposits", {
        resident_id: data.resident_id,
        amount: data.amount,
        paid_date: data.paid_date || new Date().toISOString().split("T")[0]
      });
      fetchDeposits();
      return res.data?.data;
    } catch (err) {
      console.error("Failed to record security deposit", err);
      alert("Failed to record security deposit.");
    }
  };

  const refundDeposit = async (id: string, refundAmount: number, deductions: string, date: string) => {
    try {
      await api.post(`/financials/deposits/${id}/refund`, {
        refund_amount: refundAmount,
        deduction_reason: deductions,
        refund_date: date
      });
      fetchDeposits();
      return { success: true };
    } catch (err) {
      console.error("Failed to process refund", err);
      alert("Failed to process refund.");
      return { success: false };
    }
  };

  return {
    deposits,
    loading,
    addDeposit,
    refundDeposit,
    refresh: fetchDeposits
  };
}

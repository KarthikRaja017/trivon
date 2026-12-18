import { useState, useEffect } from "react";
import { RentPayment } from "../../types/financials";
import api from "../../lib/axios";

export function usePayments(filters?: {
  month?: number;
  year?: number;
  payment_method?: string;
  resident_id?: string;
}) {
  const [payments, setPayments] = useState<RentPayment[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filters?.payment_method && filters.payment_method !== "all") {
        params.payment_method = filters.payment_method;
      }
      if (filters?.resident_id) {
        params.resident_id = filters.resident_id;
      }
      if (filters?.month) params.month = filters.month;
      if (filters?.year) params.year = filters.year;

      const res = await api.get("/financials/payments", { params });
      if (res.data?.data?.payments) {
        const mapped = res.data.data.payments.map((p: any) => ({
          id: p.id,
          receipt_number: p.receipt_number,
          resident_name: p.resident_name || "Unknown",
          invoice_number: p.invoice_number || "—",
          amount_paid: p.amount_paid,
          payment_date: p.payment_date,
          payment_method: p.payment_method,
          transaction_reference: p.transaction_reference,
          pg_id: p.pg_id,
          invoice_id: p.invoice_id,
          resident_id: p.resident_id,
          receipt_screenshot: p.receipt_screenshot,
          is_verified: p.is_verified,
          notes: p.notes
        }));
        setPayments(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch payments", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, [filters?.month, filters?.year, filters?.payment_method, filters?.resident_id]);

  const recordPayment = async (data: Partial<RentPayment>) => {
    try {
      await api.post("/financials/payments", {
        invoice_id: data.invoice_id,
        amount_paid: data.amount_paid,
        payment_method: data.payment_method,
        payment_date: data.payment_date || new Date().toISOString().split("T")[0],
        transaction_reference: data.transaction_reference,
        receipt_screenshot: data.receipt_screenshot,
        notes: data.notes
      });
      await fetchPayments();
    } catch (err) {
      console.error(err);
      alert("Failed to record payment.");
    }
  };

  const deletePayment = async (id: string) => {
    try {
      await api.delete(`/financials/payments/${id}`);
      await fetchPayments();
    } catch (err) {
      console.error(err);
    }
  };

  return {
    payments,
    loading,
    recordPayment,
    deletePayment,
    refresh: fetchPayments
  };
}

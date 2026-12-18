import { useState, useEffect } from "react";
import { RentInvoice } from "../../types/financials";
import api from "../../lib/axios";

export function useInvoices(filters?: {
  month?: number;
  year?: number;
  status?: string;
  resident_id?: string;
  search?: string;
}) {
  const [invoices, setInvoices] = useState<RentInvoice[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filters?.month) params.month = filters.month;
      if (filters?.year) params.year = filters.year;
      if (filters?.status && filters.status !== "all") params.status = filters.status;
      if (filters?.resident_id) params.resident_id = filters.resident_id;
      if (filters?.search) params.search = filters.search;

      const res = await api.get("/financials/invoices", { params });
      if (res.data?.data?.invoices) {
        const mapped = res.data.data.invoices.map((inv: any) => ({
          id: inv.id,
          invoice_number: inv.invoice_number,
          resident_name: inv.resident_name || (inv.resident?.user?.name) || "Resident",
          room: inv.room || (inv.resident?.room?.room_number) || "—",
          billing_month: inv.billing_month,
          billing_year: inv.billing_year,
          rent_amount: inv.rent_amount,
          meal_amount: inv.meal_amount,
          other_charges: inv.other_charges,
          discount: inv.discount,
          late_fee: inv.late_fee,
          total_amount: inv.total_amount,
          due_date: inv.due_date,
          status: inv.status,
          pg_id: inv.pg_id,
          resident_id: inv.resident_id,
          notes: inv.notes
        }));
        setInvoices(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch invoices", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [filters?.month, filters?.year, filters?.status, filters?.resident_id, filters?.search]);

  const generateBulk = async (month: number, year: number, dueDate: string, includeMeals: boolean, lateFee: number) => {
    setLoading(true);
    try {
      const res = await api.post("/financials/invoices/generate-bulk", {
        month,
        year,
        due_date: dueDate,
        include_meal_charges: includeMeals,
        late_fee_percent: lateFee
      });
      fetchInvoices();
      return { success: true, count: res.data?.data?.count || 0 };
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || "Failed to generate bulk invoices.");
      return { success: false, count: 0 };
    } finally {
      setLoading(false);
    }
  };

  const createInvoice = async (data: Partial<RentInvoice>) => {
    try {
      const res = await api.post("/financials/invoices", data);
      fetchInvoices();
      return res.data?.data;
    } catch (err) {
      console.error(err);
    }
  };

  const cancelInvoice = async (id: string) => {
    try {
      await api.post(`/financials/invoices/${id}/cancel`);
      fetchInvoices();
    } catch (err) {
      console.error(err);
    }
  };

  const waiveInvoice = async (id: string) => {
    try {
      await api.post(`/financials/invoices/${id}/waive`);
      fetchInvoices();
    } catch (err) {
      console.error(err);
    }
  };

  const sendInvoice = async (id: string) => {
    try {
      await api.post(`/financials/invoices/${id}/send`);
      fetchInvoices();
    } catch (err) {
      console.error(err);
    }
  };

  return {
    invoices,
    loading,
    generateBulk,
    createInvoice,
    cancelInvoice,
    waiveInvoice,
    sendInvoice,
    refresh: fetchInvoices
  };
}

export function useInvoiceById(id: string) {
  const [invoice, setInvoice] = useState<RentInvoice | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    api.get(`/financials/invoices/${id}`)
      .then(res => {
        if (res.data?.data) {
          setInvoice(res.data.data);
        }
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, [id]);

  return { invoice, loading };
}

import { useState, useEffect } from "react";
import { OtherCharge } from "../../types/financials";

// Mock other charges
const initialCharges: OtherCharge[] = [
  { id: "chg1", pg_id: "pg1", resident_id: "rp1", resident_name: "Priya Sharma", room: "101", charge_type: "electricity", description: "AC usage April", amount: 1200, charge_date: "2026-05-01", is_recurring: false },
  { id: "chg2", pg_id: "pg1", resident_id: "rp2", resident_name: "Arjun Mehta", room: "102", charge_type: "laundry", description: "Ironing service 10 clothes", amount: 200, charge_date: "2026-05-04", is_recurring: false }
];

let sessionCharges = [...initialCharges];

export function useCharges(filters?: {
  resident_id?: string;
  charge_type?: string;
  is_invoiced?: boolean;
}) {
  const [charges, setCharges] = useState<OtherCharge[]>(sessionCharges);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    let filtered = [...sessionCharges];
    if (filters?.resident_id) {
      filtered = filtered.filter((c) => c.resident_id === filters.resident_id);
    }
    if (filters?.charge_type && filters.charge_type !== "all") {
      filtered = filtered.filter((c) => c.charge_type === filters.charge_type);
    }
    setCharges(filtered);
    setLoading(false);
  }, [filters?.resident_id, filters?.charge_type, filters?.is_invoiced]);

  const addCharge = (data: Partial<OtherCharge>) => {
    const newCharge: OtherCharge = {
      id: `chg-${Date.now()}`,
      pg_id: "pg1",
      resident_id: data.resident_id || "rp1",
      resident_name: data.resident_name || "Priya Sharma",
      room: data.room || "101",
      charge_type: data.charge_type || "other",
      description: data.description || "",
      amount: data.amount || 0,
      charge_date: data.charge_date || new Date().toISOString().split("T")[0],
      is_recurring: data.is_recurring || false
    };

    sessionCharges = [newCharge, ...sessionCharges];
    setCharges(sessionCharges);
    return newCharge;
  };

  const deleteCharge = (id: string) => {
    sessionCharges = sessionCharges.filter((c) => c.id !== id);
    setCharges(sessionCharges);
  };

  return {
    charges,
    loading,
    addCharge,
    deleteCharge
  };
}

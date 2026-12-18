import { useState, useEffect } from "react";
import { VendorContact } from "../../types/maintenance";
import api from "../../lib/axios";

export function useVendors() {
  const [vendors, setVendors] = useState<VendorContact[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchVendors = async () => {
    setLoading(true);
    try {
      const res = await api.get("/maintenance/vendors");
      if (res.data?.data) {
        setVendors(res.data.data);
      } else if (Array.isArray(res.data)) {
        setVendors(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch vendors:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVendors();
  }, []);

  const addVendor = async (data: Partial<VendorContact>) => {
    try {
      const payload = {
        name: data.name,
        phone: data.phone,
        specialty: data.specialty,
        address: data.address,
        notes: data.notes,
        is_active: data.is_active !== undefined ? data.is_active : true
      };
      const res = await api.post("/maintenance/vendors", payload);
      fetchVendors();
      return res.data?.data;
    } catch (err) {
      console.error("Failed to add vendor:", err);
      throw err;
    }
  };

  const updateVendor = async (id: string, data: Partial<VendorContact>) => {
    try {
      await api.put(`/maintenance/vendors/${id}`, data);
      fetchVendors();
    } catch (err) {
      console.error("Failed to update vendor:", err);
    }
  };

  const deleteVendor = async (id: string) => {
    try {
      await api.delete(`/maintenance/vendors/${id}`);
      fetchVendors();
    } catch (err) {
      console.error("Failed to delete vendor:", err);
    }
  };

  return {
    vendors,
    loading,
    addVendor,
    updateVendor,
    deleteVendor,
    refetch: fetchVendors
  };
}

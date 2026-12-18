import { useState, useEffect } from "react";
import { MaintenanceRequest } from "../../types/maintenance";
import api from "../../lib/axios";

export function useMaintenanceRequests(filters?: {
  status?: string;
  priority?: string;
  category?: string;
  assigned_to?: string;
  search?: string;
}) {
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filters?.status && filters.status !== "all") params.status = filters.status;
      if (filters?.priority && filters.priority !== "all") params.priority = filters.priority;
      if (filters?.category && filters.category !== "all") params.category = filters.category;
      if (filters?.search) params.search = filters.search;

      const res = await api.get("/maintenance/requests", { params });
      if (res.data?.data?.requests) {
        setRequests(res.data.data.requests);
      } else if (Array.isArray(res.data?.data)) {
        setRequests(res.data.data);
      }
    } catch (err) {
      console.error("Failed to fetch maintenance requests:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [filters?.status, filters?.priority, filters?.category, filters?.assigned_to, filters?.search]);

  const addRequest = async (data: Partial<MaintenanceRequest> & { room_id?: string }) => {
    try {
      const payload = {
        title: data.title,
        description: data.description,
        category: data.category,
        priority: data.priority,
        room_id: data.room_id
      };
      const res = await api.post("/maintenance/requests", payload);
      // Refetch requests to stay updated
      fetchRequests();
      return res.data?.data;
    } catch (err) {
      console.error("Failed to create maintenance request:", err);
      throw err;
    }
  };

  const assignRequest = async (id: string, staffId: string, vendorName?: string, estCost?: number, dueDate?: string) => {
    try {
      const payload = {
        assigned_to: staffId,
        due_date: dueDate,
        estimated_cost: estCost,
      };
      await api.post(`/maintenance/requests/${id}/assign`, payload);
      fetchRequests();
    } catch (err) {
      console.error("Failed to assign staff:", err);
    }
  };

  const updateStatus = async (id: string, newStatus: any, note?: string, actualCost?: number, vendorName?: string) => {
    try {
      const payload: any = {
        new_status: newStatus,
        note
      };
      if (actualCost !== undefined) payload.actual_cost = actualCost;
      if (vendorName) payload.vendor_name = vendorName;

      await api.post(`/maintenance/requests/${id}/status`, payload);
      fetchRequests();
    } catch (err) {
      console.error("Failed to update request status:", err);
    }
  };

  const rateRequest = async (id: string, rating: number, feedback: string) => {
    try {
      await api.post(`/maintenance/requests/${id}/rate`, { rating, feedback });
      fetchRequests();
    } catch (err) {
      console.error("Failed to rate request:", err);
    }
  };

  return {
    requests,
    loading,
    addRequest,
    assignRequest,
    updateStatus,
    rateRequest,
    refetch: fetchRequests
  };
}

export function useRequestById(id: string) {
  const [request, setRequest] = useState<MaintenanceRequest | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchDetail = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await api.get(`/maintenance/requests/${id}`);
      if (res.data?.data) {
        setRequest(res.data.data);
      }
    } catch (err) {
      console.error("Failed to fetch request detail:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [id]);

  const addComment = async (commentText: string) => {
    if (!request) return;
    try {
      await api.post(`/maintenance/requests/${request.id}/comments`, { comment: commentText });
      fetchDetail();
    } catch (err) {
      console.error("Failed to post comment:", err);
    }
  };

  return { request, loading, addComment, refetch: fetchDetail };
}

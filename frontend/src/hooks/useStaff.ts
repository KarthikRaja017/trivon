import { useState, useCallback } from "react";
import api from "../lib/axios";
import { StaffProfile, StaffSalaryPayment, StaffDocument, StaffDetail, ApiResponse } from "../types";

export function useStaff() {
  const [staffList, setStaffList] = useState<StaffProfile[]>([]);
  const [allSalaryPayments, setAllSalaryPayments] = useState<any[]>([]);
  const [selectedStaffDetail, setSelectedStaffDetail] = useState<StaffDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAllSalaryPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<ApiResponse<any[]>>("/staff/salary");
      if (response.data.success) {
        setAllSalaryPayments(response.data.data);
      } else {
        setError(response.data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to fetch salary payments");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStaffList = useCallback(async (filters?: { search?: string; status?: string; role?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<ApiResponse<StaffProfile[]>>("/staff", { params: filters });
      if (response.data.success) {
        setStaffList(response.data.data);
      } else {
        setError(response.data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to fetch staff list");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStaffDetail = useCallback(async (staffId: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<ApiResponse<StaffDetail>>(`/staff/${staffId}`);
      if (response.data.success) {
        setSelectedStaffDetail(response.data.data);
        return response.data.data;
      } else {
        setError(response.data.message);
        return null;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to fetch staff details");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const addStaff = async (data: any) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post<ApiResponse<StaffProfile>>("/staff", data);
      if (response.data.success) {
        setStaffList((prev) => [response.data.data, ...prev]);
        return response.data.data;
      } else {
        setError(response.data.message);
        return null;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to add staff member");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const updateStaff = async (staffId: string, data: any) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.put<ApiResponse<StaffProfile>>(`/staff/${staffId}`, data);
      if (response.data.success) {
        // Update list
        setStaffList((prev) =>
          prev.map((s) => (s.id === staffId ? response.data.data : s))
        );
        // Update detail if selected
        if (selectedStaffDetail && selectedStaffDetail.profile.id === staffId) {
          setSelectedStaffDetail((prev) =>
            prev ? { ...prev, profile: response.data.data } : null
          );
        }
        return response.data.data;
      } else {
        setError(response.data.message);
        return null;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to update staff member");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const deleteStaff = async (staffId: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.delete<ApiResponse<null>>(`/staff/${staffId}`);
      if (response.data.success) {
        setStaffList((prev) => prev.filter((s) => s.id !== staffId));
        if (selectedStaffDetail?.profile.id === staffId) {
          setSelectedStaffDetail(null);
        }
        return true;
      } else {
        setError(response.data.message);
        return false;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to delete staff member");
      return false;
    } finally {
      setLoading(false);
    }
  };

  const toggleAttendance = async (staffId: string) => {
    setError(null);
    try {
      const response = await api.put<ApiResponse<StaffProfile>>(`/staff/${staffId}/attendance`);
      if (response.data.success) {
        setStaffList((prev) =>
          prev.map((s) => (s.id === staffId ? response.data.data : s))
        );
        if (selectedStaffDetail?.profile.id === staffId) {
          setSelectedStaffDetail((prev) =>
            prev ? { ...prev, profile: response.data.data } : null
          );
        }
        return response.data.data;
      } else {
        setError(response.data.message);
        return null;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to toggle attendance");
      return null;
    }
  };

  const recordSalaryPayment = async (staffId: string, data: any) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post<ApiResponse<StaffSalaryPayment>>(`/staff/${staffId}/salary`, data);
      if (response.data.success) {
        // Update detail if selected
        if (selectedStaffDetail && selectedStaffDetail.profile.id === staffId) {
          setSelectedStaffDetail((prev) =>
            prev
              ? {
                  ...prev,
                  salary_history: [response.data.data, ...prev.salary_history]
                }
              : null
          );
        }
        return response.data.data;
      } else {
        setError(response.data.message);
        return null;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to record salary payment");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const deleteSalaryPayment = async (staffId: string, paymentId: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.delete<ApiResponse<null>>(`/staff/${staffId}/salary/${paymentId}`);
      if (response.data.success) {
        if (selectedStaffDetail && selectedStaffDetail.profile.id === staffId) {
          setSelectedStaffDetail((prev) =>
            prev
              ? {
                  ...prev,
                  salary_history: prev.salary_history.filter((p) => p.id !== paymentId)
                }
              : null
          );
        }
        return true;
      } else {
        setError(response.data.message);
        return false;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to delete salary payment");
      return false;
    } finally {
      setLoading(false);
    }
  };

  const uploadDocument = async (staffId: string, file: File, docType: string, notes?: string) => {
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("document_type", docType);
      if (notes) {
        formData.append("notes", notes);
      }

      const response = await api.post<ApiResponse<StaffDocument | StaffProfile>>(
        `/staff/${staffId}/documents`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data"
          }
        }
      );

      if (response.data.success) {
        // Profile photo updates profile object, otherwise adds to documents list
        if (docType === "profile_photo") {
          const updatedProfile = response.data.data as StaffProfile;
          setStaffList((prev) =>
            prev.map((s) => (s.id === staffId ? updatedProfile : s))
          );
          if (selectedStaffDetail && selectedStaffDetail.profile.id === staffId) {
            setSelectedStaffDetail((prev) =>
              prev ? { ...prev, profile: updatedProfile } : null
            );
          }
        } else {
          const newDoc = response.data.data as StaffDocument;
          if (selectedStaffDetail && selectedStaffDetail.profile.id === staffId) {
            setSelectedStaffDetail((prev) =>
              prev
                ? {
                    ...prev,
                    documents: [newDoc, ...prev.documents]
                  }
                : null
            );
          }
        }
        return response.data.data;
      } else {
        setError(response.data.message);
        return null;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to upload document");
      return null;
    } finally {
      setLoading(false);
    }
  };

  const deleteDocument = async (staffId: string, docId: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.delete<ApiResponse<null>>(`/staff/${staffId}/documents/${docId}`);
      if (response.data.success) {
        if (selectedStaffDetail && selectedStaffDetail.profile.id === staffId) {
          setSelectedStaffDetail((prev) =>
            prev
              ? {
                  ...prev,
                  documents: prev.documents.filter((d) => d.id !== docId)
                }
              : null
          );
        }
        return true;
      } else {
        setError(response.data.message);
        return false;
      }
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to delete document");
      return false;
    } finally {
      setLoading(false);
    }
  };

  return {
    staffList,
    allSalaryPayments,
    selectedStaffDetail,
    loading,
    error,
    fetchStaffList,
    fetchAllSalaryPayments,
    fetchStaffDetail,
    addStaff,
    updateStaff,
    deleteStaff,
    toggleAttendance,
    recordSalaryPayment,
    deleteSalaryPayment,
    uploadDocument,
    deleteDocument,
    setSelectedStaffDetail
  };
}

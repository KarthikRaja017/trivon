import { create } from "zustand";
import api from "../lib/axios";
import { InventoryItem, InventoryAllocation, ProcurementRequest } from "../types/inventory";

interface InventoryState {
  items: InventoryItem[];
  allocations: InventoryAllocation[];
  procurements: ProcurementRequest[];
  loading: boolean;
  error: string | null;

  loadAllData: () => Promise<void>;
  addItem: (payload: any) => Promise<boolean>;
  updateItem: (id: string, payload: any) => Promise<boolean>;
  deleteItem: (id: string) => Promise<boolean>;

  allocateAsset: (payload: {
    inventory_item_id: string;
    room_id: string | null;
    room_number?: string;
    floor?: number | null;
    quantity: number;
    notes?: string;
  }) => Promise<boolean>;
  deallocateAsset: (payload: {
    inventory_item_id: string;
    room_id: string | null;
    quantity: number;
  }) => Promise<boolean>;

  logDamage: (payload: {
    inventory_item_id: string;
    room_id: string | null;
    quantity: number;
    notes?: string;
  }) => Promise<boolean>;
  repairAsset: (itemId: string, quantity: number) => Promise<boolean>;
  scrapAsset: (itemId: string, quantity: number) => Promise<boolean>;

  addProcurement: (payload: {
    inventory_item_id: string;
    quantity: number;
    unit_price: number;
    notes?: string;
  }) => Promise<boolean>;
  updateProcurementStatus: (
    id: string,
    status: "pending" | "approved" | "completed" | "cancelled",
    notes?: string
  ) => Promise<boolean>;

  uploadDocument: (itemId: string, file: File, documentType: string, notes?: string) => Promise<boolean>;
  deleteDocument: (itemId: string, docId: string) => Promise<boolean>;
}

export const useInventoryStore = create<InventoryState>((set, get) => ({
  items: [],
  allocations: [],
  procurements: [],
  loading: false,
  error: null,

  loadAllData: async () => {
    set({ loading: true, error: null });
    try {
      const [itemsRes, allocRes, procRes] = await Promise.all([
        api.get("/inventory/items"),
        api.get("/inventory/allocations"),
        api.get("/inventory/procurement"),
      ]);
      set({
        items: itemsRes.data.data || [],
        allocations: allocRes.data.data || [],
        procurements: procRes.data.data || [],
        loading: false,
      });
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to load inventory data",
        loading: false,
      });
    }
  },

  addItem: async (payload) => {
    set({ loading: true, error: null });
    try {
      await api.post("/inventory/items", {
        name: payload.name,
        category: payload.category,
        total_quantity: Number(payload.total_quantity),
        location: payload.location || null,
        unit_price: Number(payload.unit_price) || 0,
        min_threshold: Number(payload.min_threshold) || 5,
      });
      await get().loadAllData();
      return true;
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to add inventory item",
        loading: false,
      });
      return false;
    }
  },

  updateItem: async (id, payload) => {
    set({ loading: true, error: null });
    try {
      await api.put(`/inventory/items/${id}`, {
        name: payload.name,
        category: payload.category,
        total_quantity: payload.total_quantity !== undefined ? Number(payload.total_quantity) : undefined,
        location: payload.location || null,
        unit_price: payload.unit_price !== undefined ? Number(payload.unit_price) : undefined,
        min_threshold: payload.min_threshold !== undefined ? Number(payload.min_threshold) : undefined,
      });
      await get().loadAllData();
      return true;
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to update inventory item",
        loading: false,
      });
      return false;
    }
  },

  deleteItem: async (id) => {
    set({ loading: true, error: null });
    try {
      await api.delete(`/inventory/items/${id}`);
      await get().loadAllData();
      return true;
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to delete inventory item",
        loading: false,
      });
      return false;
    }
  },

  allocateAsset: async (payload) => {
    set({ loading: true, error: null });
    try {
      await api.post("/inventory/allocate", {
        inventory_item_id: payload.inventory_item_id,
        room_id: payload.room_id,
        quantity: Number(payload.quantity),
        notes: payload.notes || null,
      });
      await get().loadAllData();
      return true;
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to allocate asset",
        loading: false,
      });
      return false;
    }
  },

  deallocateAsset: async (payload) => {
    set({ loading: true, error: null });
    try {
      await api.post("/inventory/deallocate", {
        inventory_item_id: payload.inventory_item_id,
        room_id: payload.room_id,
        quantity: Number(payload.quantity),
      });
      await get().loadAllData();
      return true;
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to deallocate asset",
        loading: false,
      });
      return false;
    }
  },

  logDamage: async (payload) => {
    set({ loading: true, error: null });
    try {
      await api.post("/inventory/damage", {
        inventory_item_id: payload.inventory_item_id,
        room_id: payload.room_id || null,
        quantity: Number(payload.quantity),
        notes: payload.notes || null,
      });
      await get().loadAllData();
      return true;
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to log damage",
        loading: false,
      });
      return false;
    }
  },

  repairAsset: async (itemId, quantity) => {
    set({ loading: true, error: null });
    try {
      await api.post("/inventory/repair", {
        inventory_item_id: itemId,
        quantity: Number(quantity),
      });
      await get().loadAllData();
      return true;
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to repair asset",
        loading: false,
      });
      return false;
    }
  },

  scrapAsset: async (itemId, quantity) => {
    set({ loading: true, error: null });
    try {
      await api.post("/inventory/scrap", {
        inventory_item_id: itemId,
        quantity: Number(quantity),
      });
      await get().loadAllData();
      return true;
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to scrap asset",
        loading: false,
      });
      return false;
    }
  },

  addProcurement: async (payload) => {
    set({ loading: true, error: null });
    try {
      await api.post("/inventory/procurement", {
        inventory_item_id: payload.inventory_item_id,
        quantity: Number(payload.quantity),
        unit_price: Number(payload.unit_price),
        notes: payload.notes || null,
      });
      await get().loadAllData();
      return true;
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to create procurement request",
        loading: false,
      });
      return false;
    }
  },

  updateProcurementStatus: async (id, status, notes) => {
    set({ loading: true, error: null });
    try {
      await api.put(`/inventory/procurement/${id}`, {
        status,
        notes: notes || null,
      });
      await get().loadAllData();
      return true;
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to update procurement status",
        loading: false,
      });
      return false;
    }
  },

  uploadDocument: async (itemId, file, documentType, notes) => {
    set({ loading: true, error: null });
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("document_type", documentType);
      if (notes) formData.append("notes", notes);

      await api.post(`/inventory/items/${itemId}/documents`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      await get().loadAllData();
      return true;
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to upload document",
        loading: false,
      });
      return false;
    }
  },

  deleteDocument: async (itemId, docId) => {
    set({ loading: true, error: null });
    try {
      await api.delete(`/inventory/items/${itemId}/documents/${docId}`);
      await get().loadAllData();
      return true;
    } catch (err: any) {
      set({
        error: err.response?.data?.message || err.message || "Failed to delete document",
        loading: false,
      });
      return false;
    }
  },
}));

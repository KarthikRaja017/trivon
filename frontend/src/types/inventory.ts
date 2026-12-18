export interface InventoryDocument {
  id: string;
  inventory_item_id: string;
  document_type: "invoice" | "receipt" | "warranty" | "manual" | "other";
  file_path: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryItem {
  id: string;
  pg_id: string;
  name: string;
  category: "Furniture" | "Appliances" | "Electronics" | "Electricals" | "Linen" | "Plumbing" | "Utility" | "Kitchen & Dining" | "Other";
  total_quantity: number;
  in_use_quantity: number;
  maintenance_quantity: number;
  available_quantity: number;
  location: string | null;
  unit_price: number;
  min_threshold: number;
  status: "in_stock" | "low_stock" | "out_of_stock";
  documents?: InventoryDocument[];
  created_at: string;
  updated_at: string;
}

export interface InventoryAllocation {
  id: string;
  inventory_item_id: string;
  room_id: string | null;
  room_number?: string;
  floor?: number | null;
  quantity: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProcurementRequest {
  id: string;
  inventory_item_id: string;
  item_name?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  status: "pending" | "approved" | "completed" | "cancelled";
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryFilters {
  search: string;
  category: string;
  status: string;
  location: string;
}

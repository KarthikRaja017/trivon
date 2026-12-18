export interface Allocation {
  id: string;
  inventory_item_id: string;
  room_id: string | null;
  room_number: string;
  floor: number | null;
  quantity: number;
  notes: string | null;
  allocated_to: string | null;
  status: "active" | "returned";
  returned_at: string | null;
  created_at: string;
  item_name: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  item_type: "asset" | "consumable";
  asset_tag: string | null;
  condition: string;
  unit: string;
  total_quantity: number;
  in_use_quantity: number;
  maintenance_quantity: number;
  available_quantity: number;
  location: string | null;
  unit_price: number;
  min_threshold: number;
  status: string;
  stock_value?: number;
  allocations?: Allocation[];
  allocated_rooms?: string[];
  ledger?: LedgerEntry[];
  created_at: string;
}

export interface LedgerEntry {
  id: string;
  inventory_item_id: string;
  item_name: string;
  entry_type: string;
  quantity: number;
  reason: string | null;
  unit_cost: number;
  total_cost: number;
  balance_after: number;
  unit: string;
  created_by_name: string | null;
  created_at: string;
}

export interface Procurement {
  id: string;
  inventory_item_id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  status: string;
  notes: string | null;
  vendor_name: string | null;
  expected_date: string | null;
  created_at: string;
}

export interface RoomOption {
  id: string;
  room_number: string;
  floor: number;
  room_type: string;
}

export interface InventorySummary {
  total_assets: number;
  asset_types: number;
  in_rooms: number;
  in_maintenance: number;
  consumable_types: number;
  low_stock_items: number;
  stock_value: number;
  pending_purchases: number;
  wastage_month_cost: number;
}

export const CATEGORIES = [
  "Furniture", "Appliances", "Electronics", "Electricals", "Linen", "Plumbing",
  "Utility", "Kitchen & Dining", "Groceries", "Cleaning", "Toiletries",
  "Consumables", "Other",
];

export function errMsg(e: unknown, fallback: string): string {
  const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } };
  const data = err?.response?.data;
  if (data?.errors) {
    const first = Object.entries(data.errors)[0];
    if (first) return `${first[0]}: ${first[1][0]}`;
  }
  return data?.message || fallback;
}

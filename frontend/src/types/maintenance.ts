export interface MaintenanceRequest {
  id: string;
  pg_id: string;
  resident_id: string;
  assigned_to?: string;
  room_id?: string;
  category: "plumbing" | "electrical" | "carpentry" | "cleaning" | "appliance" | "pest_control" | "painting" | "internet" | "security" | "other";
  title: string;
  description: string;
  priority: "low" | "medium" | "high" | "urgent";
  status: "open" | "assigned" | "in_progress" | "on_hold" | "resolved" | "closed" | "cancelled";
  images: string[];
  resolution_notes?: string;
  resolved_at?: string;
  resolved_by?: string;
  estimated_cost?: number;
  actual_cost?: number;
  vendor_name?: string;
  vendor_phone?: string;
  resident_rating?: number;
  resident_feedback?: string;
  due_date?: string;
  created_at?: string;
  updated_at?: string;

  // Custom resolved UI fields
  resident_name?: string;
  assigned_staff_name?: string;
  room?: string;
  comments?: MaintenanceComment[];
  history?: MaintenanceStatusLog[];
}

export interface MaintenanceComment {
  id: string;
  request_id: string;
  user_id: string;
  comment: string;
  images?: string[];
  created_at?: string;

  // UI fields
  user_name?: string;
  role?: string;
}

export interface MaintenanceStatusLog {
  id: string;
  request_id: string;
  changed_by: string;
  old_status: string;
  new_status: string;
  note?: string;
  created_at?: string;

  // UI fields
  changed_by_name?: string;
}

export interface VendorContact {
  id: string;
  pg_id: string;
  name: string;
  phone: string;
  specialty: string;
  address?: string;
  notes?: string;
  is_active: boolean;
  created_at?: string;
}

export interface MaintenanceStats {
  open_count: number;
  in_progress_count: number;
  resolved_this_month: number;
  avg_resolution_hours: number;
  overdue_count: number;
  by_category: Record<string, number>;
  by_priority: Record<string, number>;
  avg_resident_rating: number;
}

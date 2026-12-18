/** Shared shapes for dashboard / resident / operations / portfolio pages. */

export interface Notice {
  id: string; title: string; body: string; category: string;
  pinned: boolean; expires_at: string | null; created_at: string;
}

export interface Poll {
  id: string; question: string; options: string[]; status: string;
  closes_at: string | null; created_at: string;
  results: { option: string; votes: number }[];
  total_votes: number; my_vote: number | null;
}

export interface PackageItem {
  id: string; resident_id: string; resident_name?: string | null;
  courier: string | null; description: string; status: string;
  created_at: string; collected_at: string | null;
}

export interface GatePass {
  id: string; pass_type: string; pass_date: string;
  expected_time: string | null; reason: string;
  guest_name: string | null; guest_phone: string | null;
  status: string; resident_name?: string; room_number?: string;
  decision_note: string | null; created_at: string;
}

export interface SosItem {
  id: string; message: string | null; location: string | null;
  status: string; resident_name?: string; room_number?: string;
  created_at: string;
}

export interface Invoice {
  id: string; invoice_number: string; billing_month: number; billing_year: number;
  rent_amount: number; meal_amount: number; other_charges: number;
  discount: number; late_fee: number; total_amount: number;
  amount_paid: number; balance: number; due_date: string; status: string;
  notes: string | null; resident_name?: string;
}

export interface Payment {
  id: string; invoice_id: string; amount_paid: number; payment_date: string;
  payment_method: string; transaction_reference: string | null;
  receipt_number: string; is_verified: boolean;
}

export interface Ticket {
  id: string; title: string; category: string; priority: string;
  status: string; created_at: string; sla_breached?: boolean;
  sla_due_at?: string | null; description?: string;
}

export interface AuditItem {
  id: string; action: string; entity: string; entity_id: string | null;
  description: string; actor_name: string | null; actor_role: string | null;
  created_at: string; read?: boolean;
}

export interface TodayBoard {
  isEmpty?: boolean;
  pg_name: string; pg_id: string | null;
  kpis: {
    occupancy_rate: number; occupied_beds: number; total_beds: number;
    active_residents: number; billed_this_month: number;
    collected_this_month: number; open_tickets: number;
    breached_tickets: number; meals_today_expected: number;
    meals_today_claimed: number;
  };
  meals: Record<string, { expected: number; claimed: number; skipped: number }>;
  tickets: { open: number; breached: number; breached_list: Ticket[]; open_list: Ticket[] };
  visitors_inside: number;
  dues: {
    due_today_count: number; due_today_amount: number;
    overdue_count: number; overdue_amount: number; overdue_list: Invoice[];
  };
  staff: { present_today: number; marked_today: number; active_total: number };
  approvals: {
    gate_passes: number; curfews: number; guest_meals: number;
    staff_leave: number; sos_open: number; packages_waiting: number;
  };
  recent_activity: AuditItem[];
}

export interface PropertyMetrics {
  id: string; name: string; address: string; city: string; pincode: string;
  owner_id: string; total_floors: number; total_rooms: number; total_beds: number;
  amenities: string[]; is_active: boolean; approval_status?: string;
  subscription_plan?: string;
  rooms_count: number; beds: number; occupied_beds: number;
  occupancy_rate: number; active_residents: number;
  collected_this_month: number; billed_this_month: number; open_tickets: number;
  floors?: { floor: number; beds: number; occupied: number; rooms: number }[];
}

export const errMsg = (e: unknown, fallback: string): string => {
  const err = e as { response?: { data?: { message?: string } } };
  return err?.response?.data?.message || fallback;
};

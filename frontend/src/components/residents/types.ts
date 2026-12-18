/** Shared Residents + Rooms API shapes (industrial rebuild). */

export interface ResidentUser {
  id: string; name: string; email: string; phone: string;
  role: string; profile_photo?: string | null;
}

export interface ResidentProfile {
  id: string; user_id: string; pg_id: string; room_id: string | null;
  bed_number: string; check_in_date: string; check_out_date: string | null;
  monthly_rent: number; security_deposit: number; rent_due_date: number;
  status: string; display_status?: string;
  notice_date: string | null; notice_period_days: number;
  notice_reason?: string | null; expected_vacate_date?: string | null;
  kyc_status?: string;
  purpose_of_stay: string; company_or_college: string | null;
  permanent_address: string; city_of_origin: string; state_of_origin: string;
  id_proof_type: string; id_proof_number: string;
  emergency_contact_name: string; emergency_contact_phone: string;
  emergency_contact_relation: string;
  meal_opted: boolean; notes: string | null;
  settlement_dues?: number | null; settlement_damage?: number | null;
  settlement_refund?: number | null;
  settlement_checklist?: { item: string; condition: string; damage_charge: number }[];
  settlement_notes?: string | null;
}

export interface ResidentDocument {
  id: string; resident_id: string; document_type: string;
  file_path: string; file_name: string; file_size: number; mime_type: string;
  is_verified: boolean; verification_status?: string;
  rejection_reason?: string | null; verified_at: string | null;
  uploaded_at: string; notes: string | null;
}

export interface DirectoryRow {
  user: ResidentUser;
  profile: ResidentProfile;
  room: { id: string | null; room_number: string; floor: number; room_type: string };
  documents: ResidentDocument[];
  payment_status: string;
  current_invoice?: { invoice_id: string | null; invoice_number?: string; balance: number | null; due_date?: string | null };
  kyc_status: string;
  notice: { expected_vacate_date: string; days_remaining: number } | null;
}

export interface Invoice {
  id: string; invoice_number: string; billing_month: number; billing_year: number;
  rent_amount: number; meal_amount: number; other_charges: number;
  discount: number; late_fee: number; total_amount: number;
  due_date: string; status: string;
}
export interface Payment {
  id: string; invoice_id: string; amount_paid: number; payment_date: string;
  payment_method: string; receipt_number: string; is_verified: boolean;
  transaction_reference: string | null;
}
export interface Deposit {
  id: string; amount: number; paid_date: string; status: string;
  refund_amount: number; refund_date: string | null; deduction_reason: string | null;
}
export interface Complaint {
  id: string; title: string; category: string; priority: string; status: string;
  description: string; created_at: string;
}
export interface Visitor {
  id: string; visitor_name: string; visitor_phone: string; purpose: string;
  entry_time: string; exit_time: string | null; status: string; gate_pass_code: string;
}
export interface GatePass {
  id: string; request_date: string; expected_return_time: string;
  reason: string; status: string;
}

export interface Resident360 extends DirectoryRow {
  billing: {
    invoices: Invoice[]; payments: Payment[]; deposits: Deposit[];
    outstanding: { invoice_balance: number; uninvoiced_charges: number; total_dues: number };
  };
  complaints: Complaint[];
  visitors: Visitor[];
  gate_passes: GatePass[];
}

export type BedState = "occupied" | "vacant" | "on_notice" | "maintenance";
export interface BedChip {
  bed_number: string; state: BedState;
  resident_id: string | null; resident_name: string | null;
  resident_status?: string; expected_vacate_date?: string | null;
}
export interface RoomRow {
  id: string; pg_id: string; room_number: string; floor: number;
  room_type: string; total_beds: number; occupied_beds: number;
  monthly_rent: number; amenities: string[]; status: string;
  maintenance_beds: string[]; vacant_beds: string[]; vacant_bed_count: number;
  beds: BedChip[];
  residents?: { id: string; user_id: string; name: string | null; phone: string | null;
    bed_number: string; status: string; monthly_rent: number; check_in_date: string | null }[];
}

export const displayStatus = (p: ResidentProfile) =>
  p.display_status ?? ({ notice_period: "on_notice", checked_out: "vacated" } as Record<string, string>)[p.status] ?? p.status;

export const apiError = (e: unknown, fallback = "Something went wrong. Please try again.") => {
  const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[] | string> } } };
  const data = err?.response?.data;
  if (data?.errors) {
    const first = Object.entries(data.errors)[0];
    if (first) return `${first[0]}: ${Array.isArray(first[1]) ? first[1].join(", ") : first[1]}`;
  }
  return data?.message ?? fallback;
};

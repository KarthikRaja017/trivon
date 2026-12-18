import { User } from "./index";

export interface Room {
  id: string;
  pg_id: string;
  room_number: string;
  floor: number;
  room_type: "single" | "double" | "triple" | "dormitory";
  total_beds: number;
  occupied_beds: number;
  monthly_rent: number;
  amenities: string[];
  status: "available" | "fully_occupied" | "maintenance" | "reserved";
}

export interface ResidentProfile {
  id: string;
  user_id: string;
  pg_id: string;
  room_id: string;
  bed_number: string;
  check_in_date: string;
  check_out_date: string | null;
  monthly_rent: number;
  security_deposit: number;
  rent_due_date: number;
  status: "active" | "checked_out" | "on_leave" | "notice_period";
  notice_date: string | null;
  notice_period_days: number;
  purpose_of_stay: string;
  company_or_college: string | null;
  permanent_address: string;
  city_of_origin: string;
  state_of_origin: string;
  id_proof_type: string;
  id_proof_number: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  emergency_contact_relation: string;
  meal_opted: boolean;
  breakfast_opted: boolean;
  lunch_opted: boolean;
  dinner_opted: boolean;
  meal_otp?: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Resident {
  profile: ResidentProfile;
  user: User;
  room: {
    room_number: string;
    floor: number;
    room_type: string;
  };
  documents: ResidentDocument[];
}

export interface ResidentDocument {
  id: string;
  resident_id: string;
  document_type: string;
  file_path: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  is_verified: boolean;
  verified_by: string | null;
  verified_at: string | null;
  uploaded_at: string;
  notes: string | null;
}

export interface ResidentStats {
  total_residents: number;
  active: number;
  checked_out: number;
  notice_period: number;
  occupancy_rate: number;
  new_this_month: number;
  avg_stay_duration: number;
  purpose_breakdown: { working: number; student: number; other: number };
  pending_rents?: number;
  overdue_reminders?: number;
}

export interface ResidentFilters {
  search: string;
  status: string;
  floor: string;
  purpose_of_stay: string;
  sort_by: string;
  sort_order: "asc" | "desc";
}

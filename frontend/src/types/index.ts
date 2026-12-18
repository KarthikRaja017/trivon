export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "owner" | "staff" | "resident" | "superadmin";
  pg_id: string | null;
  profile_photo: string | null;
  is_active: boolean;
  is_verified: boolean;
  last_login: string | null;
  created_at: string;
}

export interface PGProperty {
  id: string;
  name: string;
  address: string;
  city: string;
  pincode: string;
  owner_id: string;
  total_floors: number;
  total_rooms: number;
  total_beds: number;
  amenities: string[];
  is_active: boolean;
  approval_status?: "pending_approval" | "active" | "rejected" | "suspended";
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  user: User;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T;
}

// Strict payload interfaces to enforce ZERO 'any' types in network requests
export interface LoginCredentials {
  email_or_phone: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: "owner" | "staff" | "resident" | "superadmin";
  pg_name?: string;
  pg_address?: string;
  pg_city?: string;
  pg_pincode?: string;
  pg_total_floors?: number;
  pg_total_rooms?: number;
  pg_total_beds?: number;
  pg_amenities?: string[];
}

export * from "./residents";
export * from "./inventory";
export * from "./staff";


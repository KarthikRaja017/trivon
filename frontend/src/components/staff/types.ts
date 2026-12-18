export interface StaffMember {
  id: string;
  user_id: string | null;
  name: string;
  email: string | null;
  phone: string;
  role_title: string;
  salary: number | null;
  status: string;
  joining_date: string;
  shift_status: string;
  pan_number?: string | null;
  bank_name?: string | null;
  account_number?: string | null;
  ifsc_code?: string | null;
  profile_photo?: string | null;
  id_proof_type?: string | null;
  id_proof_number?: string | null;
  id_proof_file?: string | null;
  contract_file?: string | null;
}

export interface AttendanceRow {
  id: string;
  staff_id: string;
  staff_name: string;
  staff_role: string;
  attendance_date: string;
  status: string;
  note: string | null;
}

export interface AttendanceSummaryRow {
  staff_id: string;
  staff_name: string;
  staff_role: string;
  present: number;
  absent: number;
  half_day: number;
  leave: number;
  recorded_days: number;
}

export interface StaffTask {
  id: string;
  staff_id: string;
  staff_name: string;
  staff_role: string;
  title: string;
  description: string | null;
  category: string;
  priority: string;
  due_date: string | null;
  status: string;
  proof_url: string | null;
  proof_note: string | null;
  review_note: string | null;
  created_at: string;
}

export interface StaffLeave {
  id: string;
  staff_id: string;
  staff_name: string;
  staff_role: string;
  leave_type: string;
  from_date: string;
  to_date: string;
  days: number;
  reason: string | null;
  status: string;
  decision_note: string | null;
}

export interface PayrollRow {
  staff_id: string;
  staff_name: string;
  staff_role: string;
  gross_amount: number;
  working_days: number;
  present_days: number;
  absent_days: number;
  half_days: number;
  leave_days: number;
  recorded_days: number;
  daily_rate: number;
  deductions: number;
  net_amount: number;
  already_paid: boolean;
}

export interface SalaryPayment {
  id: string;
  staff_id: string;
  staff_name?: string;
  staff_role?: string;
  month: number;
  year: number;
  amount: number;
  payment_date: string;
  payment_method: string;
  status: string;
  notes: string | null;
}

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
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

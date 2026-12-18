export interface StaffProfile {
  id: string;
  user_id: string | null;
  pg_id: string;
  name: string;
  email: string | null;
  phone: string;
  role_title: string;
  salary: number;
  status: "active" | "inactive" | "suspended" | string;
  joining_date: string;
  shift_status: "Present" | "Absent" | string;
  
  // Financial details
  pan_number: string | null;
  bank_name: string | null;
  account_number: string | null;
  ifsc_code: string | null;
  
  // Documents
  profile_photo: string | null;
  id_proof_type: string | null;
  id_proof_number: string | null;
  id_proof_file: string | null;
  contract_file: string | null;
  
  created_at: string;
  updated_at: string;
}

export interface StaffSalaryPayment {
  id: string;
  staff_id: string;
  month: number;
  year: number;
  amount: number;
  payment_date: string;
  payment_method: "upi" | "bank_transfer" | "cash" | "cheque" | string;
  transaction_reference: string | null;
  status: "paid" | "pending" | "failed" | string;
  payslip_file: string | null;
  notes: string | null;
  created_at: string;
}

export interface StaffDocument {
  id: string;
  staff_id: string;
  document_type: "id_proof" | "contract" | "certificate" | "profile_photo" | "other" | string;
  file_path: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
  notes: string | null;
}

export interface StaffDetail {
  profile: StaffProfile;
  documents: StaffDocument[];
  salary_history: StaffSalaryPayment[];
}

export interface RentInvoice {
  id: string;
  pg_id: string;
  resident_id: string;
  invoice_number: string;
  billing_month: number;
  billing_year: number;
  rent_amount: number;
  meal_amount: number;
  other_charges: number;
  discount: number;
  late_fee: number;
  total_amount: number;
  due_date: string;
  status: "draft" | "sent" | "paid" | "partially_paid" | "overdue" | "cancelled" | "waived" | "unpaid";
  notes?: string;
  created_at?: string;
  updated_at?: string;
  
  // Custom resolved UI fields
  resident_name?: string;
  room?: string;
  phone?: string;
  email?: string;
  payments?: RentPayment[];
}

export interface RentPayment {
  id: string;
  pg_id: string;
  invoice_id: string;
  resident_id: string;
  amount_paid: number;
  payment_date: string;
  payment_method: "cash" | "upi" | "bank_transfer" | "cheque" | "online";
  transaction_reference?: string;
  collected_by?: string;
  receipt_number: string;
  notes?: string;
  created_at?: string;
  is_verified?: boolean;
  receipt_screenshot?: string;

  // Custom resolved UI fields
  resident_name?: string;
  room?: string;
  invoice_number?: string;
}

export interface OtherCharge {
  id: string;
  pg_id: string;
  resident_id: string;
  charge_type: "electricity" | "water" | "laundry" | "guest_fee" | "damage" | "maintenance" | "amenity" | "other";
  description: string;
  amount: number;
  charge_date: string;
  is_recurring: boolean;
  invoice_id?: string;
  created_at?: string;

  // Custom UI fields
  resident_name?: string;
  room?: string;
}

export interface ExpenseRecord {
  id: string;
  pg_id: string;
  category: "grocery" | "electricity" | "water" | "staff_salary" | "maintenance" | "repairs" | "cleaning" | "rent" | "internet" | "security" | "miscellaneous";
  description: string;
  amount: number;
  expense_date: string;
  paid_by: string;
  payment_method: "cash" | "upi" | "bank_transfer" | "cheque";
  receipt_photo?: string;
  vendor_name?: string;
  notes?: string;
  created_at?: string;
}

export interface SecurityDeposit {
  id: string;
  pg_id: string;
  resident_id: string;
  amount: number;
  paid_date: string;
  status: "held" | "partially_refunded" | "fully_refunded";
  refund_amount: number;
  refund_date?: string;
  deduction_reason?: string;
  created_at?: string;

  // Custom UI fields
  resident_name?: string;
  room?: string;
}

export interface FinancialSummary {
  total_revenue: number;
  total_expenses: number;
  net_profit: number;
  collection_rate: number;
  pending_amount: number;
  overdue_amount: number;
  total_invoices: number;
  paid_count: number;
  pending_count: number;
  overdue_count: number;
}

export interface MonthlyTrend {
  month: string;
  year: number;
  revenue: number;
  expenses: number;
  profit: number;
}

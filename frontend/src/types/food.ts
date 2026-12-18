export interface MealPlan {
  id: string;
  pg_id: string;
  breakfast_enabled: boolean;
  lunch_enabled: boolean;
  dinner_enabled: boolean;
  breakfast_time: string | null;
  lunch_time: string | null;
  dinner_time: string | null;
  monthly_meal_cost: number;
  per_meal_cost: number;
  monthly_breakfast_fee: number;
  monthly_lunch_fee: number;
  monthly_dinner_fee: number;
  meal_combo_discount: number;
  monthly_meal_discount?: number;
  token_system_enabled: boolean;
  updated_at?: string;
}

export interface ResidentMealPlan {
  id: string;
  resident_id: string;
  pg_id: string;
  meal_plan_id: string;
  breakfast_opted: boolean;
  lunch_opted: boolean;
  dinner_opted: boolean;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  resident_name: string;
  room_number: string;
}

export type MealTokenStatus = 'pending' | 'claimed' | 'missed' | 'cancelled';

export interface MealToken {
  id: string;
  resident_id: string;
  pg_id: string;
  date: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner';
  status: MealTokenStatus;
  claimed_at: string | null;
  claimed_by_staff_id: string | null;
  token_code: string;
  created_at: string;
  resident_name: string;
  room_number: string;
}

export interface MealAttendance {
  id: string;
  pg_id: string;
  date: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner';
  total_expected: number;
  total_claimed: number;
  total_missed: number;
  recorded_by: string;
  notes: string | null;
  created_at?: string;
}

export type GroceryUnit = 'kg' | 'litre' | 'piece' | 'packet';

export interface GroceryItem {
  id: string;
  name: string;
  category: string;
  unit: "kg" | "litre" | "piece" | "packet";
  current_stock: number;
  minimum_stock_alert: number;
  cost_per_unit: number;
  last_restocked_at: string;
}

export interface GroceryUsage {
  id: string;
  item_id: string;
  quantity_used: number;
  date: string;
  logged_by: string;
  notes?: string;
  
  // Helpers
  item_name?: string;
  item_unit?: string;
  logged_by_name?: string;
  created_at?: string;
}

export interface GroceryPurchase {
  id: string;
  pg_id: string;
  item_id: string;
  quantity: number;
  cost_per_unit: number;
  total_cost: number;
  purchased_by: string;
  purchased_at: string;
  invoice_photo: string | null;
  notes: string | null;
  item_name: string;
  purchased_by_name: string;
}

export interface MealFeedback {
  id: string;
  resident_id: string;
  pg_id: string;
  date: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner';
  rating: number; // 1-5
  comment: string | null;
  created_at: string;
  resident_name: string;
}

export interface MealSummary {
  date: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner';
  total_expected: number;
  total_claimed: number;
  total_missed: number;
  total_cancelled: number;
}

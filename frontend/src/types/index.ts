export interface AdminUser {
  id: number;
  username: string;
  full_name: string;
}

export interface LibrarySettings {
  id: number;
  library_name: string;
  director_name: string;
  director_mobile: string;
  manager_name: string;
  manager_mobile: string;
  address: string;
  total_seats: number;
  seat_prefix: string;
  admission_fee: number;
  receipt_prefix: string;
  whatsapp_reminder_template: string;
  whatsapp_receipt_template: string;
}

export interface Shift {
  id: number;
  name: string;
  start_time: string;
  end_time: string;
  default_fee: number;
  is_active: boolean;
}

export interface SeatOccupant {
  id: number;
  name: string;
  mobile: string;
  seat_id: number;
  shift_id: number;
  shift_name: string;
  start_time: string;
  end_time: string;
  next_due_date: string;
  fee_amount: number;
}

export interface Seat {
  id: number;
  seat_number: string;
  sort_order: number;
  status: "available" | "maintenance";
  notes: string;
  occupants: SeatOccupant[];
}

export interface Student {
  id: number;
  seat_id: number | null;
  shift_id: number | null;
  seat_number?: string;
  shift_name?: string;
  start_time?: string;
  end_time?: string;
  name: string;
  mobile: string;
  address: string;
  guardian_name: string;
  guardian_mobile: string;
  id_proof: string;
  admission_date: string;
  fee_period: string;
  fee_amount: number;
  next_due_date: string;
  status: "active" | "inactive";
  notes: string;
}

export interface Payment {
  id: number;
  receipt_no: string;
  student_id: number;
  student_name?: string;
  student_mobile?: string;
  seat_number?: string;
  shift_name?: string;
  payment_type: "admission" | "seat_fee" | "other";
  fee_period: string;
  fee_month?: string;
  period_start: string;
  period_end: string;
  amount: number;
  payment_mode: "Cash" | "UPI" | "Online";
  transaction_ref: string;
  payment_date: string;
  notes: string;
}

export interface ExpenseCategory {
  id: number;
  name: string;
  is_active: boolean;
}

export interface Expense {
  id: number;
  category_id: number | null;
  category_name?: string;
  title: string;
  amount: number;
  payment_mode: "Cash" | "UPI" | "Online";
  expense_date: string;
  notes: string;
}

export interface MonthlyReport {
  month: string;
  income_amount: number;
  expenditure_amount: number;
  saving_amount: number;
  cash_income: number;
  online_income: number;
  cash_expenditure: number;
  online_expenditure: number;
  expenditure_report: Expense[];
  category_breakdown: { category_name: string; total: string }[];
}

export interface Enquiry {
  id: number;
  name: string;
  mobile: string;
  preferred_shift_id: number | null;
  preferred_shift_name?: string;
  status: "waiting" | "converted" | "closed";
  notes: string;
  created_at: string;
}

export interface DashboardSummary {
  month: string;
  active_students: number;
  total_seats: number;
  occupied_seats: number;
  occupancy_rate: number;
  today_income: number;
  monthly_income: number;
  monthly_expenditure: number;
  monthly_saving: number;
  overdue_count: number;
  waiting_enquiries: number;
  due_students: {
    id: number;
    name: string;
    mobile: string;
    fee_amount: number;
    fee_period: string;
    next_due_date: string;
    seat_number: string | null;
    shift_name: string | null;
  }[];
  monthly_trend: {
    month: string;
    label: string;
    income: number;
    expenditure: number;
    saving: number;
  }[];
  shift_occupancy: {
    id: number;
    shift_name: string;
    start_time: string;
    end_time: string;
    student_count: number;
  }[];
  payment_mode_split: {
    payment_mode: string;
    total: number;
  }[];
}

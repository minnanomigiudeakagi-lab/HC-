// Cloudflare Bindings型定義
export type Bindings = {
  DB: D1Database;
};

// ユーザー型
export interface User {
  id: number;
  username: string;
  password_hash: string;
  email: string;
  role: 'admin' | 'member';
  company_name?: string;
  created_at: string;
  updated_at: string;
}

// 顧客型
export interface Customer {
  id: number;
  customer_name: string;
  facility_name?: string;
  address?: string;
  contact_person?: string;
  contact_email?: string;
  contact_phone?: string;
  power_company?: string;
  contract_type?: string;
  contract_power?: number;
  basic_rate?: number;
  power_rate?: number;
  notes?: string;
  created_by?: number;
  created_at: string;
  updated_at: string;
}

// エアコン機器型
export interface AirConditioner {
  id: number;
  customer_id: number;
  unit_number?: number;
  outdoor_location?: string;
  air_condition_location: string;
  manufacturer: string;
  outdoor_model: string;
  cooling_power: number;
  heating_power: number;
  unit_count: number;
  compressor_rate: number;
  refrigerant_type: string;
  refrigerant_amount?: number;
  additional_refrigerant?: number;
  cooling_hours_per_day?: number;
  cooling_days_per_month?: number;
  cooling_months_per_year?: number;
  heating_hours_per_day?: number;
  heating_days_per_month?: number;
  heating_months_per_year?: number;
  created_at: string;
  updated_at: string;
}

// 測定データ型
export interface Measurement {
  id: number;
  air_conditioner_id: number;
  measurement_date: string;
  measured_by?: number;
  before_power_consumption?: number;
  after_power_consumption?: number;
  power_reduction_rate?: number;
  before_temperature?: number;
  after_temperature?: number;
  before_pressure?: number;
  after_pressure?: number;
  work_status: 'scheduled' | 'in_progress' | 'completed';
  notes?: string;
  created_at: string;
  updated_at: string;
}

// 見積もり型
export interface Quote {
  id: number;
  customer_id: number;
  quote_number: string;
  quote_date: string;
  total_construction_cost: number;
  total_refrigerant_cost?: number;
  total_labor_cost?: number;
  expected_annual_savings_year1?: number;
  expected_annual_savings_year2plus?: number;
  expected_power_reduction?: number;
  expected_co2_reduction?: number;
  payback_period?: number;
  status: 'draft' | 'sent' | 'approved' | 'rejected';
  notes?: string;
  created_by?: number;
  created_at: string;
  updated_at: string;
}

// プロジェクト型
export interface Project {
  id: number;
  customer_id: number;
  quote_id?: number;
  project_name: string;
  project_status: 'planning' | 'in_progress' | 'completed' | 'cancelled';
  start_date?: string;
  completion_date?: string;
  actual_savings?: number;
  actual_power_reduction?: number;
  actual_co2_reduction?: number;
  notes?: string;
  created_by?: number;
  created_at: string;
  updated_at: string;
}

// 統計データ型
export interface Statistics {
  totalCustomers: number;
  totalAirConditioners: number;
  totalProjects: number;
  completedProjects: number;
  totalCO2Reduction: number;
  totalPowerReduction: number;
  manufacturerStats: {
    manufacturer: string;
    count: number;
    avgReductionRate: number;
  }[];
}

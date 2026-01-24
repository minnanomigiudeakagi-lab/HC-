// TypeScript型定義

export interface User {
  id: number;
  username: string;
  password_hash: string;
  email?: string;
  role: 'admin' | 'member';
  company_name?: string;
  created_at: string;
}

export interface Customer {
  id: number;
  name: string;
  facility_name?: string;
  contact_person?: string;
  phone?: string;
  email?: string;
  address?: string;
  power_company?: string;
  power_contract_type?: string;
  monthly_basic_charge?: number;
  power_unit_price?: number;
  demand_charge?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface AirConditioner {
  id: number;
  customer_id: number;
  location?: string; // 室外機 場所
  ac_location?: string; // 空調場所
  manufacturer: string; // メーカー
  model: string; // 室外機 型番
  rated_power_cooling?: number; // 定格消費電力[kw] 冷房
  rated_power_heating?: number; // 定格消費電力[kw] 暖房
  unit_count: number; // 台数
  compressor_percentage?: number; // 圧縮機[%]
  refrigerant_type?: string; // 冷媒
  standard_refrigerant_amount?: number; // 標準冷媒量[kg]
  additional_refrigerant_amount?: number; // 追加冷媒[kg]
  cooling_hours_per_day?: number; // 冷房 時間/日
  cooling_days_per_month?: number; // 冷房 日/月
  cooling_months_per_year?: number; // 冷房 月/年
  heating_hours_per_day?: number; // 暖房 時間/日
  heating_days_per_month?: number; // 暖房 日/月
  heating_months_per_year?: number; // 暖房 月/年
  total_annual_hours?: number; // 合計 年間時間
  compressor_wear_rate?: number; // 圧縮機 摩耗率
  intake_sensor_location?: string; // 吸込センサー取付
  installation_year?: number; // 設置年度
  annual_power_consumption?: number; // 年間消費電力
  created_at: string;
  updated_at: string;
}

export interface PowerUsage {
  id: number;
  customer_id: number;
  year_month: string;
  total_usage?: number;
  ac_usage?: number;
  other_usage?: number;
  total_cost?: number;
  notes?: string;
  created_at: string;
}

export interface Measurement {
  id: number;
  air_conditioner_id: number;
  measurement_number: number; // 1-10
  status: 'in_progress' | 'completed';
  manufacturer?: string;
  outdoor_unit_model?: string;
  refrigerant_type?: string;
  refrigerant_recovery_amount?: number;
  
  // 室内機 交換前
  indoor_intake_temp_before?: number;
  indoor_discharge_temp_before?: number;
  
  // 室外機 交換前（最大6回分）
  outdoor_freq_1_before?: number;
  outdoor_amp_1_before?: number;
  outdoor_freq_2_before?: number;
  outdoor_amp_2_before?: number;
  outdoor_freq_3_before?: number;
  outdoor_amp_3_before?: number;
  outdoor_freq_4_before?: number;
  outdoor_amp_4_before?: number;
  outdoor_freq_5_before?: number;
  outdoor_amp_5_before?: number;
  outdoor_freq_6_before?: number;
  outdoor_amp_6_before?: number;
  
  // その他温度・圧力（交換前）
  discharge_refrigerant_temp_before?: number;
  intake_refrigerant_temp_before?: number;
  liquid_pipe_temp_before?: number;
  gas_pipe_temp_before?: number;
  operation_pressure_before?: number;
  
  // 室内機 交換後
  indoor_intake_temp_after?: number;
  indoor_discharge_temp_after?: number;
  
  // 室外機 交換後（最大6回分）
  outdoor_freq_1_after?: number;
  outdoor_amp_1_after?: number;
  outdoor_freq_2_after?: number;
  outdoor_amp_2_after?: number;
  outdoor_freq_3_after?: number;
  outdoor_amp_3_after?: number;
  outdoor_freq_4_after?: number;
  outdoor_amp_4_after?: number;
  outdoor_freq_5_after?: number;
  outdoor_amp_5_after?: number;
  outdoor_freq_6_after?: number;
  outdoor_amp_6_after?: number;
  
  // その他温度・圧力（交換後）
  discharge_refrigerant_temp_after?: number;
  intake_refrigerant_temp_after?: number;
  liquid_pipe_temp_after?: number;
  gas_pipe_temp_after?: number;
  operation_pressure_after?: number;
  
  // システム情報
  switch_system?: string;
  equipment_type?: string;
  notes?: string;
  
  measured_at: string;
  created_at: string;
  updated_at: string;
}

export interface Quote {
  id: number;
  customer_id: number;
  title: string;
  total_cost: number;
  total_annual_savings: number;
  total_co2_reduction: number;
  payback_period: number;
  status: 'draft' | 'sent' | 'accepted' | 'rejected';
  current_annual_power_usage?: number;
  current_annual_power_cost?: number;
  ac_power_usage_ratio?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface QuoteItem {
  id: number;
  quote_id: number;
  air_conditioner_id?: number;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  annual_savings: number;
  co2_reduction: number;
  notes?: string;
}

export interface Project {
  id: number;
  customer_id: number;
  quote_id?: number;
  name: string;
  status: 'planning' | 'in_progress' | 'completed' | 'cancelled';
  start_date?: string;
  completion_date?: string;
  actual_savings?: number;
  actual_co2_reduction?: number;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// 統計情報
export interface Statistics {
  total_customers: number;
  total_air_conditioners: number;
  total_measurements: number;
  total_co2_reduction: number;
  total_cost_savings: number;
  manufacturer_stats: ManufacturerStats[];
}

export interface ManufacturerStats {
  manufacturer: string;
  count: number;
  avg_reduction_rate: number;
  total_units: number;
}

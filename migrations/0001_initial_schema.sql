-- ユーザーテーブル
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  email TEXT,
  role TEXT DEFAULT 'member', -- admin, member
  company_name TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 顧客テーブル
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  facility_name TEXT,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  
  -- 電力契約情報
  power_company TEXT, -- 電力会社
  power_contract_type TEXT, -- 契約種別（従量電灯、低圧、高圧等）
  monthly_basic_charge REAL DEFAULT 0, -- 月額基本料金
  power_unit_price REAL DEFAULT 30, -- 電力単価（円/kWh）
  demand_charge REAL DEFAULT 0, -- デマンド料金
  
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- エアコン機器テーブル（CSV対象機器情報の全項目）
CREATE TABLE IF NOT EXISTS air_conditioners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  
  -- 基本情報
  location TEXT, -- 室外機 場所（屋外、室内等）
  ac_location TEXT, -- 空調場所（ホール①、会議室等）
  manufacturer TEXT NOT NULL, -- メーカー
  model TEXT NOT NULL, -- 室外機 型番
  
  -- 消費電力
  rated_power_cooling REAL, -- 定格消費電力[kw] 冷房
  rated_power_heating REAL, -- 定格消費電力[kw] 暖房
  unit_count REAL DEFAULT 1, -- 台数[ユニット]
  compressor_percentage REAL, -- 圧縮機[%]
  
  -- 冷媒
  refrigerant_type TEXT, -- 冷媒（R410A、R32等）
  standard_refrigerant_amount REAL, -- 標準冷媒量[kg]
  additional_refrigerant_amount REAL DEFAULT 0, -- 追加冷媒[kg]
  
  -- 運転時間
  cooling_hours_per_day REAL, -- 冷房 時間/日
  cooling_days_per_month REAL, -- 冷房 日/月
  cooling_months_per_year REAL, -- 冷房 月/年
  heating_hours_per_day REAL, -- 暖房 時間/日
  heating_days_per_month REAL, -- 暖房 日/月
  heating_months_per_year REAL, -- 暖房 月/年
  total_annual_hours REAL, -- 合計 年間時間
  
  -- センサー・施工情報
  compressor_wear_rate REAL, -- 圧縮機 摩耗率
  intake_sensor_location TEXT, -- 吸込センサー取付
  installation_year INTEGER, -- 設置年度
  annual_power_consumption REAL, -- 年間消費電力(設置時)
  
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- 電力使用実績テーブル
CREATE TABLE IF NOT EXISTS power_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  year_month TEXT NOT NULL, -- YYYY-MM形式
  total_usage REAL, -- 総使用量(kWh)
  ac_usage REAL, -- 空調使用量(kWh)
  other_usage REAL, -- その他使用量(kWh)
  total_cost REAL, -- 総電力料金
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- 測定データテーブル（10回測定対応 + 施工データシート全項目）
CREATE TABLE IF NOT EXISTS measurements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  air_conditioner_id INTEGER NOT NULL,
  measurement_number INTEGER NOT NULL DEFAULT 1, -- 測定回数（1-10）
  status TEXT DEFAULT 'in_progress', -- in_progress, completed
  
  -- 基本情報（施工データシート）
  manufacturer TEXT,
  outdoor_unit_model TEXT,
  refrigerant_type TEXT,
  refrigerant_recovery_amount REAL,
  
  -- 室内機 交換前データ
  indoor_intake_temp_before REAL, -- 施工前吸込温度
  indoor_discharge_temp_before REAL, -- 施工前吐出温度
  
  -- 室外機 交換前データ（最大6回分）
  outdoor_freq_1_before REAL, -- 運転周波数1
  outdoor_amp_1_before REAL, -- アンペア1
  outdoor_freq_2_before REAL,
  outdoor_amp_2_before REAL,
  outdoor_freq_3_before REAL,
  outdoor_amp_3_before REAL,
  outdoor_freq_4_before REAL,
  outdoor_amp_4_before REAL,
  outdoor_freq_5_before REAL,
  outdoor_amp_5_before REAL,
  outdoor_freq_6_before REAL,
  outdoor_amp_6_before REAL,
  
  -- その他温度・圧力データ（交換前）
  discharge_refrigerant_temp_before REAL, -- 吐出冷媒温度
  intake_refrigerant_temp_before REAL, -- 吸込冷媒温度
  liquid_pipe_temp_before REAL, -- 液管温度
  gas_pipe_temp_before REAL, -- ガス管温度
  operation_pressure_before REAL, -- 運転圧力
  
  -- 室内機 交換後データ
  indoor_intake_temp_after REAL,
  indoor_discharge_temp_after REAL,
  
  -- 室外機 交換後データ（最大6回分）
  outdoor_freq_1_after REAL,
  outdoor_amp_1_after REAL,
  outdoor_freq_2_after REAL,
  outdoor_amp_2_after REAL,
  outdoor_freq_3_after REAL,
  outdoor_amp_3_after REAL,
  outdoor_freq_4_after REAL,
  outdoor_amp_4_after REAL,
  outdoor_freq_5_after REAL,
  outdoor_amp_5_after REAL,
  outdoor_freq_6_after REAL,
  outdoor_amp_6_after REAL,
  
  -- その他温度・圧力データ（交換後）
  discharge_refrigerant_temp_after REAL,
  intake_refrigerant_temp_after REAL,
  liquid_pipe_temp_after REAL,
  gas_pipe_temp_after REAL,
  operation_pressure_after REAL,
  
  -- システム情報
  switch_system TEXT, -- スイッチ系統
  equipment_type TEXT, -- マルチエアコン/パッケージエアコン/ルームエアコン/冷凍機/その他
  notes TEXT, -- 特記事項
  
  -- メタデータ
  measured_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (air_conditioner_id) REFERENCES air_conditioners(id) ON DELETE CASCADE
);

-- 見積書テーブル
CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  total_cost REAL DEFAULT 0,
  total_annual_savings REAL DEFAULT 0,
  total_co2_reduction REAL DEFAULT 0,
  payback_period REAL DEFAULT 0,
  status TEXT DEFAULT 'draft', -- draft, sent, accepted, rejected
  
  -- 現状分析
  current_annual_power_usage REAL, -- 現状年間電力使用量
  current_annual_power_cost REAL, -- 現状年間電力料金
  ac_power_usage_ratio REAL, -- 空調電力使用比率
  
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- 見積書明細テーブル
CREATE TABLE IF NOT EXISTS quote_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quote_id INTEGER NOT NULL,
  air_conditioner_id INTEGER,
  item_name TEXT NOT NULL,
  quantity REAL DEFAULT 1,
  unit_price REAL DEFAULT 0,
  total_price REAL DEFAULT 0,
  annual_savings REAL DEFAULT 0,
  co2_reduction REAL DEFAULT 0,
  notes TEXT,
  
  FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE,
  FOREIGN KEY (air_conditioner_id) REFERENCES air_conditioners(id) ON DELETE SET NULL
);

-- プロジェクトテーブル
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  quote_id INTEGER,
  name TEXT NOT NULL,
  status TEXT DEFAULT 'planning', -- planning, in_progress, completed, cancelled
  start_date DATE,
  completion_date DATE,
  actual_savings REAL,
  actual_co2_reduction REAL,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE SET NULL
);

-- インデックス作成
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);
CREATE INDEX IF NOT EXISTS idx_ac_customer_id ON air_conditioners(customer_id);
CREATE INDEX IF NOT EXISTS idx_ac_manufacturer ON air_conditioners(manufacturer);
CREATE INDEX IF NOT EXISTS idx_measurements_ac_id ON measurements(air_conditioner_id);
CREATE INDEX IF NOT EXISTS idx_measurements_number ON measurements(measurement_number);
CREATE INDEX IF NOT EXISTS idx_measurements_status ON measurements(status);
CREATE INDEX IF NOT EXISTS idx_power_usage_customer ON power_usage(customer_id);
CREATE INDEX IF NOT EXISTS idx_power_usage_month ON power_usage(year_month);
CREATE INDEX IF NOT EXISTS idx_quotes_customer ON quotes(customer_id);
CREATE INDEX IF NOT EXISTS idx_quote_items_quote ON quote_items(quote_id);
CREATE INDEX IF NOT EXISTS idx_projects_customer ON projects(customer_id);

-- デフォルト管理者ユーザー
INSERT INTO users (username, password_hash, email, role, company_name) VALUES 
('admin', 'admin123', 'admin@example.com', 'admin', '管理会社');

// データベース初期化関数
export async function initializeDatabase(db: D1Database) {
  try {
    // usersテーブルが存在するか確認
    const result = await db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='users'"
    ).first();

    if (!result) {
      console.log('Initializing database...');
      
      // テーブル作成
      await db.exec(`
        -- ユーザー（会員）テーブル
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          role TEXT NOT NULL DEFAULT 'member',
          company_name TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        -- 顧客テーブル
        CREATE TABLE IF NOT EXISTS customers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          customer_name TEXT NOT NULL,
          facility_name TEXT,
          address TEXT,
          contact_person TEXT,
          contact_email TEXT,
          contact_phone TEXT,
          power_company TEXT,
          contract_type TEXT,
          contract_power REAL,
          basic_rate REAL,
          power_rate REAL,
          notes TEXT,
          created_by INTEGER,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (created_by) REFERENCES users(id)
        );

        -- エアコン機器テーブル
        CREATE TABLE IF NOT EXISTS air_conditioners (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          customer_id INTEGER NOT NULL,
          unit_number INTEGER,
          outdoor_location TEXT,
          air_condition_location TEXT NOT NULL,
          manufacturer TEXT NOT NULL,
          outdoor_model TEXT NOT NULL,
          cooling_power REAL NOT NULL,
          heating_power REAL NOT NULL,
          unit_count INTEGER NOT NULL DEFAULT 1,
          compressor_rate REAL NOT NULL DEFAULT 0.35,
          refrigerant_type TEXT NOT NULL,
          refrigerant_amount REAL,
          additional_refrigerant REAL,
          cooling_hours_per_day REAL DEFAULT 16,
          cooling_days_per_month REAL DEFAULT 26,
          cooling_months_per_year REAL DEFAULT 5,
          heating_hours_per_day REAL DEFAULT 16,
          heating_days_per_month REAL DEFAULT 26,
          heating_months_per_year REAL DEFAULT 5,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
        );

        -- 電力使用実績テーブル
        CREATE TABLE IF NOT EXISTS power_usage (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          customer_id INTEGER NOT NULL,
          year INTEGER NOT NULL,
          month INTEGER NOT NULL,
          total_usage REAL NOT NULL,
          air_conditioning_usage REAL,
          other_usage REAL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
          UNIQUE(customer_id, year, month)
        );

        -- 測定データテーブル
        CREATE TABLE IF NOT EXISTS measurements (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          air_conditioner_id INTEGER NOT NULL,
          measurement_date DATETIME NOT NULL,
          measured_by INTEGER,
          before_power_consumption REAL,
          after_power_consumption REAL,
          power_reduction_rate REAL,
          before_temperature REAL,
          after_temperature REAL,
          before_pressure REAL,
          after_pressure REAL,
          work_status TEXT,
          notes TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (air_conditioner_id) REFERENCES air_conditioners(id) ON DELETE CASCADE,
          FOREIGN KEY (measured_by) REFERENCES users(id)
        );

        -- 見積もりテーブル
        CREATE TABLE IF NOT EXISTS quotes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          customer_id INTEGER NOT NULL,
          quote_number TEXT UNIQUE NOT NULL,
          quote_date DATE NOT NULL,
          total_construction_cost REAL NOT NULL,
          total_refrigerant_cost REAL,
          total_labor_cost REAL,
          expected_annual_savings_year1 REAL,
          expected_annual_savings_year2plus REAL,
          expected_power_reduction REAL,
          expected_co2_reduction REAL,
          payback_period REAL,
          status TEXT NOT NULL DEFAULT 'draft',
          notes TEXT,
          created_by INTEGER,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
          FOREIGN KEY (created_by) REFERENCES users(id)
        );

        -- 見積明細テーブル
        CREATE TABLE IF NOT EXISTS quote_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          quote_id INTEGER NOT NULL,
          air_conditioner_id INTEGER NOT NULL,
          item_description TEXT,
          unit_price REAL,
          quantity INTEGER DEFAULT 1,
          total_price REAL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE,
          FOREIGN KEY (air_conditioner_id) REFERENCES air_conditioners(id)
        );

        -- プロジェクトテーブル
        CREATE TABLE IF NOT EXISTS projects (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          customer_id INTEGER NOT NULL,
          quote_id INTEGER,
          project_name TEXT NOT NULL,
          project_status TEXT NOT NULL DEFAULT 'planning',
          start_date DATE,
          completion_date DATE,
          actual_savings REAL,
          actual_power_reduction REAL,
          actual_co2_reduction REAL,
          notes TEXT,
          created_by INTEGER,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
          FOREIGN KEY (quote_id) REFERENCES quotes(id),
          FOREIGN KEY (created_by) REFERENCES users(id)
        );

        -- インデックス作成
        CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(customer_name);
        CREATE INDEX IF NOT EXISTS idx_air_conditioners_customer ON air_conditioners(customer_id);
        CREATE INDEX IF NOT EXISTS idx_air_conditioners_manufacturer ON air_conditioners(manufacturer);
        CREATE INDEX IF NOT EXISTS idx_measurements_ac ON measurements(air_conditioner_id);
        CREATE INDEX IF NOT EXISTS idx_measurements_date ON measurements(measurement_date);
        CREATE INDEX IF NOT EXISTS idx_power_usage_customer ON power_usage(customer_id);
        CREATE INDEX IF NOT EXISTS idx_quotes_customer ON quotes(customer_id);
        CREATE INDEX IF NOT EXISTS idx_quotes_status ON quotes(status);
        CREATE INDEX IF NOT EXISTS idx_projects_customer ON projects(customer_id);
        CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(project_status);

        -- デフォルト管理者ユーザー作成
        INSERT OR IGNORE INTO users (id, username, password_hash, email, role, company_name) 
        VALUES (1, 'admin', 'admin123', 'admin@example.com', 'admin', '管理会社');
      `);

      console.log('Database initialized successfully!');
    } else {
      console.log('Database already initialized.');
    }
  } catch (error) {
    console.error('Database initialization error:', error);
    throw error;
  }
}

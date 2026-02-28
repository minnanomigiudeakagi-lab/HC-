-- エアコンレトロフィットCRM データベーススキーマ
-- Cloudflare D1 (SQLite互換)

-- ========================================
-- 1. ロールテーブル
-- ========================================
CREATE TABLE roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    mask_other_org_customers INTEGER DEFAULT 0,
    can_manage_users INTEGER DEFAULT 0,
    can_manage_roles INTEGER DEFAULT 0,
    can_manage_organizations INTEGER DEFAULT 0,
    can_view_all_data INTEGER DEFAULT 0,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ロールデータ
INSERT INTO roles (id, name, display_name, mask_other_org_customers, can_manage_users, can_manage_roles, can_manage_organizations, can_view_all_data, description) VALUES
(1, 'super_admin', 'HCジャパン', 0, 1, 1, 1, 1, 'システム全体の管理者'),
(2, 'admin', '代理店', 0, 1, 1, 0, 0, '自組織のユーザー・ロール管理'),
(4, 'staff', 'スタッフ', 1, 0, 0, 0, 0, '顧客・機器登録/編集、他組織データマスク'),
(5, 'viewer', '閲覧者', 1, 0, 0, 0, 0, '閲覧のみ、他組織データマスク');

-- ========================================
-- 2. 組織テーブル
-- ========================================
CREATE TABLE organizations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    parent_id INTEGER,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_id) REFERENCES organizations(id)
);

-- 組織データ
INSERT INTO organizations (id, name, parent_id, description) VALUES
(1, '株式会社みんなの右腕', NULL, '本社'),
(6, 'HCジャパン株式会社', NULL, 'テスト組織'),
(7, 'テスト会社', NULL, 'テスト組織');

-- ========================================
-- 3. ユーザーテーブル
-- ========================================
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    password_plain TEXT,
    email TEXT,
    role_id INTEGER NOT NULL,
    company_name TEXT,
    status TEXT DEFAULT 'active',
    last_login_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id)
);

-- ========================================
-- 4. ユーザー-組織リンクテーブル
-- ========================================
CREATE TABLE user_organizations (
    user_id INTEGER NOT NULL,
    organization_id INTEGER NOT NULL,
    PRIMARY KEY (user_id, organization_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

-- ========================================
-- 5. 顧客テーブル
-- ========================================
CREATE TABLE customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    facility_name TEXT,
    contact_person TEXT,
    phone TEXT,
    email TEXT,
    address TEXT,
    power_company TEXT,
    power_contract_type TEXT,
    monthly_basic_charge REAL DEFAULT 0,
    power_unit_price REAL DEFAULT 30,
    demand_charge REAL DEFAULT 0,
    contract_power REAL,
    organization_id INTEGER,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(id)
);

-- インデックス
CREATE INDEX idx_customers_organization_id ON customers(organization_id);

-- ========================================
-- 6. エアコン機器テーブル
-- ========================================
CREATE TABLE air_conditioners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    location TEXT NOT NULL,
    manufacturer TEXT,
    model TEXT,
    rated_power_cooling REAL,
    rated_power_heating REAL,
    unit_count INTEGER DEFAULT 1,
    compressor_percentage REAL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

-- インデックス
CREATE INDEX idx_air_conditioners_customer_id ON air_conditioners(customer_id);

-- ========================================
-- 7. 測定データテーブル
-- ========================================
CREATE TABLE measurements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    air_conditioner_id INTEGER NOT NULL,
    measurement_date DATE NOT NULL,
    indoor_intake_temp_before REAL,
    indoor_discharge_temp_before REAL,
    outdoor_temp_before REAL,
    indoor_intake_temp_after REAL,
    indoor_discharge_temp_after REAL,
    outdoor_temp_after REAL,
    measurer_name TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (air_conditioner_id) REFERENCES air_conditioners(id) ON DELETE CASCADE
);

-- インデックス
CREATE INDEX idx_measurements_air_conditioner_id ON measurements(air_conditioner_id);
CREATE INDEX idx_measurements_date ON measurements(measurement_date);

-- ========================================
-- 8. レポートテーブル
-- ========================================
CREATE TABLE reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    report_type TEXT NOT NULL,
    report_data TEXT,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- インデックス
CREATE INDEX idx_reports_customer_id ON reports(customer_id);
CREATE INDEX idx_reports_type ON reports(report_type);

-- ========================================
-- 権限マトリックス（参考）
-- ========================================
-- | ロール      | ID | 他組織マスク | ユーザー管理 | ロール管理 | 組織管理 | 全データ閲覧 |
-- |------------|----|-----------|-----------|---------|---------|-----------
-- | HCジャパン   | 1  | 0         | 1         | 1       | 1       | 1         |
-- | 代理店      | 2  | 0         | 1         | 1       | 0       | 0         |
-- | スタッフ    | 4  | 1         | 0         | 0       | 0       | 0         |
-- | 閲覧者      | 5  | 1         | 0         | 0       | 0       | 0         |

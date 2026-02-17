-- 組織テーブル
CREATE TABLE IF NOT EXISTS organizations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  parent_id INTEGER,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (parent_id) REFERENCES organizations(id) ON DELETE SET NULL
);

-- ロールテーブル
CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 権限テーブル
CREATE TABLE IF NOT EXISTS permissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  resource TEXT NOT NULL, -- customers, air_conditioners, measurements, quotes, reports, users, settings
  action TEXT NOT NULL, -- view, create, edit, delete, export
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ロール-権限 中間テーブル
CREATE TABLE IF NOT EXISTS role_permissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role_id INTEGER NOT NULL,
  permission_id INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
  UNIQUE(role_id, permission_id)
);

-- ユーザー-組織 中間テーブル
CREATE TABLE IF NOT EXISTS user_organizations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  organization_id INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  UNIQUE(user_id, organization_id)
);

-- usersテーブルにロールIDとステータスカラムを追加
ALTER TABLE users ADD COLUMN role_id INTEGER;
ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active'; -- active, inactive
ALTER TABLE users ADD COLUMN last_login_at DATETIME;

-- インデックス作成
CREATE INDEX IF NOT EXISTS idx_organizations_parent ON organizations(parent_id);
CREATE INDEX IF NOT EXISTS idx_permissions_resource ON permissions(resource);
CREATE INDEX IF NOT EXISTS idx_permissions_action ON permissions(action);
CREATE INDEX IF NOT EXISTS idx_role_permissions_role ON role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_permission ON role_permissions(permission_id);
CREATE INDEX IF NOT EXISTS idx_user_organizations_user ON user_organizations(user_id);
CREATE INDEX IF NOT EXISTS idx_user_organizations_org ON user_organizations(organization_id);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);

-- デフォルト組織
INSERT INTO organizations (name, description) VALUES 
('株式会社Resow', '本社'),
('株式会社LIVECREATE', '関連会社'),
('株式会社SFR', '関連会社'),
('株式会社宝来サポート', '関連会社'),
('株式会社リアライズ', '関連会社');

-- デフォルトロール
INSERT INTO roles (name, display_name, description) VALUES 
('super_admin', 'スーパー管理者', 'すべての権限を持つ管理者'),
('admin', '管理者', '組織内の全機能を管理'),
('manager', 'マネージャー', '顧客管理と見積書作成が可能'),
('staff', 'スタッフ', '基本的な閲覧と編集が可能'),
('viewer', '閲覧者', '閲覧のみ可能');

-- 権限の定義
-- 顧客管理
INSERT INTO permissions (name, display_name, resource, action, description) VALUES 
('customers.view', '顧客閲覧', 'customers', 'view', '顧客情報を閲覧'),
('customers.create', '顧客作成', 'customers', 'create', '新規顧客を作成'),
('customers.edit', '顧客編集', 'customers', 'edit', '顧客情報を編集'),
('customers.delete', '顧客削除', 'customers', 'delete', '顧客を削除'),
('customers.export', '顧客エクスポート', 'customers', 'export', '顧客データをエクスポート');

-- エアコン管理
INSERT INTO permissions (name, display_name, resource, action, description) VALUES 
('air_conditioners.view', 'エアコン閲覧', 'air_conditioners', 'view', 'エアコン情報を閲覧'),
('air_conditioners.create', 'エアコン作成', 'air_conditioners', 'create', '新規エアコンを登録'),
('air_conditioners.edit', 'エアコン編集', 'air_conditioners', 'edit', 'エアコン情報を編集'),
('air_conditioners.delete', 'エアコン削除', 'air_conditioners', 'delete', 'エアコンを削除');

-- 測定データ
INSERT INTO permissions (name, display_name, resource, action, description) VALUES 
('measurements.view', '測定データ閲覧', 'measurements', 'view', '測定データを閲覧'),
('measurements.create', '測定データ作成', 'measurements', 'create', '新規測定データを作成'),
('measurements.edit', '測定データ編集', 'measurements', 'edit', '測定データを編集'),
('measurements.delete', '測定データ削除', 'measurements', 'delete', '測定データを削除');

-- 見積書・提案書
INSERT INTO permissions (name, display_name, resource, action, description) VALUES 
('quotes.view', '見積書閲覧', 'quotes', 'view', '見積書を閲覧'),
('quotes.create', '見積書作成', 'quotes', 'create', '新規見積書を作成'),
('quotes.edit', '見積書編集', 'quotes', 'edit', '見積書を編集'),
('quotes.delete', '見積書削除', 'quotes', 'delete', '見積書を削除'),
('quotes.export', '見積書エクスポート', 'quotes', 'export', '見積書をPDF出力');

-- レポート
INSERT INTO permissions (name, display_name, resource, action, description) VALUES 
('reports.view', 'レポート閲覧', 'reports', 'view', 'レポートを閲覧'),
('reports.create', 'レポート作成', 'reports', 'create', '新規レポートを作成'),
('reports.export', 'レポートエクスポート', 'reports', 'export', 'レポートをエクスポート');

-- ユーザー管理
INSERT INTO permissions (name, display_name, resource, action, description) VALUES 
('users.view', 'ユーザー閲覧', 'users', 'view', 'ユーザー情報を閲覧'),
('users.create', 'ユーザー作成', 'users', 'create', '新規ユーザーを作成'),
('users.edit', 'ユーザー編集', 'users', 'edit', 'ユーザー情報を編集'),
('users.delete', 'ユーザー削除', 'users', 'delete', 'ユーザーを削除');

-- 設定
INSERT INTO permissions (name, display_name, resource, action, description) VALUES 
('settings.view', '設定閲覧', 'settings', 'view', 'システム設定を閲覧'),
('settings.edit', '設定編集', 'settings', 'edit', 'システム設定を編集');

-- スーパー管理者にすべての権限を付与
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p WHERE r.name = 'super_admin';

-- 管理者に必要な権限を付与（ユーザー管理と設定以外）
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p 
WHERE r.name = 'admin' 
AND p.resource IN ('customers', 'air_conditioners', 'measurements', 'quotes', 'reports');

-- マネージャーに必要な権限を付与（削除以外）
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p 
WHERE r.name = 'manager' 
AND p.resource IN ('customers', 'air_conditioners', 'measurements', 'quotes', 'reports')
AND p.action IN ('view', 'create', 'edit', 'export');

-- スタッフに基本権限を付与
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p 
WHERE r.name = 'staff' 
AND p.resource IN ('customers', 'air_conditioners', 'measurements', 'quotes')
AND p.action IN ('view', 'create', 'edit');

-- 閲覧者に閲覧権限のみ付与
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p 
WHERE r.name = 'viewer' 
AND p.action = 'view';

-- 既存のadminユーザーをスーパー管理者に設定
UPDATE users SET role_id = (SELECT id FROM roles WHERE name = 'super_admin'), status = 'active' WHERE username = 'admin';

-- 既存のadminユーザーを株式会社Resowに所属
INSERT INTO user_organizations (user_id, organization_id)
SELECT u.id, o.id FROM users u, organizations o 
WHERE u.username = 'admin' AND o.name = '株式会社Resow';

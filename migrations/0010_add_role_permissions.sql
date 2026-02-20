-- ロールテーブルに権限フラグを追加
ALTER TABLE roles ADD COLUMN mask_other_org_customers BOOLEAN DEFAULT 1;
ALTER TABLE roles ADD COLUMN can_manage_users BOOLEAN DEFAULT 0;
ALTER TABLE roles ADD COLUMN can_manage_roles BOOLEAN DEFAULT 0;
ALTER TABLE roles ADD COLUMN can_manage_organizations BOOLEAN DEFAULT 0;
ALTER TABLE roles ADD COLUMN can_view_all_data BOOLEAN DEFAULT 0;

-- スーパー管理者ロールの権限を更新
UPDATE roles SET 
  mask_other_org_customers = 0,
  can_manage_users = 1,
  can_manage_roles = 1,
  can_manage_organizations = 1,
  can_view_all_data = 1
WHERE name = 'super_admin';

-- 管理者ロールの権限を更新
UPDATE roles SET 
  mask_other_org_customers = 0,
  can_manage_users = 1,
  can_manage_roles = 1,
  can_manage_organizations = 0,
  can_view_all_data = 0
WHERE name = 'admin';

-- スタッフロールの権限を更新
UPDATE roles SET 
  mask_other_org_customers = 1,
  can_manage_users = 0,
  can_manage_roles = 0,
  can_manage_organizations = 0,
  can_view_all_data = 0
WHERE name = 'staff';

-- 閲覧者ロールの権限を更新（存在する場合）
UPDATE roles SET 
  mask_other_org_customers = 1,
  can_manage_users = 0,
  can_manage_roles = 0,
  can_manage_organizations = 0,
  can_view_all_data = 0
WHERE name = 'viewer';

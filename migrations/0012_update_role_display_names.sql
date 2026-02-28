-- ロール表示名を更新
UPDATE roles SET display_name = 'HCジャパン' WHERE name = 'super_admin';
UPDATE roles SET display_name = '代理店' WHERE name = 'admin';
UPDATE roles SET display_name = 'スタッフ' WHERE name = 'staff';
UPDATE roles SET display_name = '閲覧者' WHERE name = 'viewer';

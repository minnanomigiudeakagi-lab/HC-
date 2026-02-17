-- パスワード平文保存用カラムを追加（管理者が確認できるように）
ALTER TABLE users ADD COLUMN password_plain TEXT;

-- 既存のadminユーザーのパスワードを設定
UPDATE users SET password_plain = 'admin123' WHERE username = 'admin';

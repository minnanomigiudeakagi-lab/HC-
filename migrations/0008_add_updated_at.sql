-- Add updated_at column to users table (if not exists)
-- SQLite doesn't support IF NOT EXISTS for ALTER TABLE, so we check if it already exists
-- If it fails with "duplicate column", it means it's already there

-- For users
ALTER TABLE users ADD COLUMN updated_at DATETIME;
UPDATE users SET updated_at = COALESCE(updated_at, created_at);

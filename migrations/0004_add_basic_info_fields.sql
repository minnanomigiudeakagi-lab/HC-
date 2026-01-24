-- 基本情報フィールドを追加
ALTER TABLE measurements ADD COLUMN measurement_date TEXT;
ALTER TABLE measurements ADD COLUMN natural_refrigerant_type TEXT;
ALTER TABLE measurements ADD COLUMN natural_refrigerant_amount REAL;
ALTER TABLE measurements ADD COLUMN filling_rate REAL;

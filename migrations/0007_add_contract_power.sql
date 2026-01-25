-- Add contract_power column to customers table
ALTER TABLE customers ADD COLUMN contract_power REAL DEFAULT NULL;

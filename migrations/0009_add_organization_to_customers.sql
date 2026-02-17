-- Add organization_id to customers table
ALTER TABLE customers ADD COLUMN organization_id INTEGER;

-- Create index for faster organization-based queries
CREATE INDEX IF NOT EXISTS idx_customers_organization_id ON customers(organization_id);

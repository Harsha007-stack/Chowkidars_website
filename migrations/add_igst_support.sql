-- Add IGST support to sites table
ALTER TABLE sites ADD COLUMN IF NOT EXISTS igst_percent numeric(5,2) DEFAULT 18;
ALTER TABLE sites ADD COLUMN IF NOT EXISTS is_out_of_state boolean DEFAULT false;

-- Add IGST column to site_invoices table
ALTER TABLE site_invoices ADD COLUMN IF NOT EXISTS igst numeric(10,2) DEFAULT 0;

-- Create index on is_out_of_state for quick filtering
CREATE INDEX IF NOT EXISTS idx_sites_is_out_of_state ON sites(is_out_of_state);

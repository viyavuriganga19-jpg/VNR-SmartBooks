-- Add columns to track entry status and archiving
ALTER TABLE supplier_entries 
ADD COLUMN IF NOT EXISTS archived BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS payment_completed BOOLEAN DEFAULT FALSE;

-- Add column to track archive/start date for suppliers
ALTER TABLE supplier_settings
ADD COLUMN IF NOT EXISTS archive_before_date DATE;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_supplier_entries_archived ON supplier_entries(archived);
CREATE INDEX IF NOT EXISTS idx_supplier_entries_payment_completed ON supplier_entries(payment_completed);
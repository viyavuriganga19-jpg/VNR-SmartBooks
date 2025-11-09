-- Add paid_amount column to supplier_entries table
ALTER TABLE public.supplier_entries 
ADD COLUMN paid_amount numeric DEFAULT 0 NOT NULL;

-- Add comment for clarity
COMMENT ON COLUMN public.supplier_entries.paid_amount IS 'Amount paid by vendor on the date of entry';
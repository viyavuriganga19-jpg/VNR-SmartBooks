-- Create supplier_entries table
CREATE TABLE public.supplier_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  supplier_name TEXT NOT NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  time TIME NOT NULL DEFAULT CURRENT_TIME,
  total_amount DECIMAL(10, 2) NOT NULL,
  notes TEXT,
  receipt_id TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.supplier_entries ENABLE ROW LEVEL SECURITY;

-- Create policy for public access (no auth required for this app)
CREATE POLICY "Allow public read access" 
ON public.supplier_entries 
FOR SELECT 
USING (true);

CREATE POLICY "Allow public insert" 
ON public.supplier_entries 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Allow public update" 
ON public.supplier_entries 
FOR UPDATE 
USING (true);

CREATE POLICY "Allow public delete" 
ON public.supplier_entries 
FOR DELETE 
USING (true);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_supplier_entries_updated_at
BEFORE UPDATE ON public.supplier_entries
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster queries
CREATE INDEX idx_supplier_entries_supplier_name ON public.supplier_entries(supplier_name);
CREATE INDEX idx_supplier_entries_date ON public.supplier_entries(date);
CREATE INDEX idx_supplier_entries_created_at ON public.supplier_entries(created_at DESC);
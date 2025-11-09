-- Create supplier_settings table for storing opening balances and preferences
CREATE TABLE IF NOT EXISTS public.supplier_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  supplier_name TEXT NOT NULL UNIQUE,
  opening_balance NUMERIC NOT NULL DEFAULT 0,
  phone_number TEXT,
  notification_enabled BOOLEAN DEFAULT false,
  notification_days TEXT[], -- Array of days like ['Monday', 'Friday']
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.supplier_settings ENABLE ROW LEVEL SECURITY;

-- Create policies for public access
CREATE POLICY "Allow public read access" 
ON public.supplier_settings 
FOR SELECT 
USING (true);

CREATE POLICY "Allow public insert" 
ON public.supplier_settings 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Allow public update" 
ON public.supplier_settings 
FOR UPDATE 
USING (true);

CREATE POLICY "Allow public delete" 
ON public.supplier_settings 
FOR DELETE 
USING (true);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_supplier_settings_updated_at
BEFORE UPDATE ON public.supplier_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default settings for the three suppliers
INSERT INTO public.supplier_settings (supplier_name, opening_balance, phone_number) 
VALUES 
  ('YR Vegetables', 0, NULL),
  ('VZD RAVI Vegetables', 0, NULL),
  ('SEENU BABU Vegetables', 0, NULL)
ON CONFLICT (supplier_name) DO NOTHING;
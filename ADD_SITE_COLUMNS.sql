-- Add columns to sites table for invoice management
ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS client_name text;
ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS client_gstin text;
ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS rate_per_guard numeric DEFAULT 0;
ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS cgst_percent numeric DEFAULT 9;
ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS sgst_percent numeric DEFAULT 9;
ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS apply_gst boolean DEFAULT true;

-- Add shift support to guards table
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS shift text DEFAULT 'day' CHECK (shift IN ('day', 'night'));

-- Update attendance table to track shift
ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS shift text DEFAULT 'day' CHECK (shift IN ('day', 'night'));

-- Create table to track invoices generated
CREATE TABLE IF NOT EXISTS public.site_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  invoice_number text NOT NULL UNIQUE,
  month text NOT NULL,
  year text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_site_invoices_site_id ON public.site_invoices(site_id);
CREATE INDEX IF NOT EXISTS idx_site_invoices_month_year ON public.site_invoices(month, year);

-- Add upi_id column to guards table
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS upi_id text;

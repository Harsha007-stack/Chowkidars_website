-- Add OT hours and OT rate columns to guards table
ALTER TABLE public.guards
ADD COLUMN IF NOT EXISTS ot_hours DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS ot_rate DECIMAL(10, 2) DEFAULT 120;

-- Add comment for clarity
COMMENT ON COLUMN public.guards.ot_hours IS 'Overtime hours for this employee';
COMMENT ON COLUMN public.guards.ot_rate IS 'Overtime rate per hour';

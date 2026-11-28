-- Add designation and monthly_rate columns to guards table

-- Add designation column
ALTER TABLE public.guards 
ADD COLUMN IF NOT EXISTS designation VARCHAR(50) DEFAULT 'Security Guard (Day)',
ADD COLUMN IF NOT EXISTS monthly_rate NUMERIC(10, 2) DEFAULT 0;

-- Add comment for clarity
COMMENT ON COLUMN public.guards.designation IS 'Employee designation: Security Guard (Day), Security Guard (Night), Housekeeping, Office';
COMMENT ON COLUMN public.guards.monthly_rate IS 'Monthly rate charged to company (what they pay us)';

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_guards_designation ON public.guards(designation);

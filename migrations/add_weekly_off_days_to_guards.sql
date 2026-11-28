-- Add weekly_off_days column to guards table
ALTER TABLE public.guards
ADD COLUMN IF NOT EXISTS weekly_off_days INTEGER DEFAULT 0;

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_guards_weekly_off_days ON public.guards(weekly_off_days);

-- Set default values for existing guards (0 days off)
UPDATE public.guards SET weekly_off_days = 0 WHERE weekly_off_days IS NULL;

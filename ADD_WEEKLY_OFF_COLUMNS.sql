-- Add weekly off choice columns to sites table
ALTER TABLE public.sites 
ADD COLUMN IF NOT EXISTS weekly_off_choice VARCHAR(20) DEFAULT 'sundays',
ADD COLUMN IF NOT EXISTS weekly_off_days INTEGER DEFAULT NULL;

-- Add comment for clarity
COMMENT ON COLUMN public.sites.weekly_off_choice IS 'sundays or custom';
COMMENT ON COLUMN public.sites.weekly_off_days IS 'Custom number of weekly off days (only used if weekly_off_choice is custom)';

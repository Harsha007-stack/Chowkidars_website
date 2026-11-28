-- Add payroll configuration columns to guards table

BEGIN;

ALTER TABLE public.guards 
ADD COLUMN IF NOT EXISTS basic_percent numeric DEFAULT 50,
ADD COLUMN IF NOT EXISTS da_percent numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS da_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS hra_percent numeric DEFAULT 40,
ADD COLUMN IF NOT EXISTS hra_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS lta_percent numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS lta_enabled boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS special_allowance_percent numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS special_allowance_enabled boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS bonus_percent numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS bonus_enabled boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS epf_percent numeric DEFAULT 12,
ADD COLUMN IF NOT EXISTS epf_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS esi_percent numeric DEFAULT 0.75,
ADD COLUMN IF NOT EXISTS esi_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS edli_percent numeric DEFAULT 1,
ADD COLUMN IF NOT EXISTS edli_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS pt_amount numeric DEFAULT 200,
ADD COLUMN IF NOT EXISTS pt_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS other_deduction numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS other_deduction_enabled boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS employer_epf_percent numeric DEFAULT 3.67,
ADD COLUMN IF NOT EXISTS employer_epf_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS employer_eps_percent numeric DEFAULT 8.33,
ADD COLUMN IF NOT EXISTS employer_eps_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS employer_esi_percent numeric DEFAULT 3.25,
ADD COLUMN IF NOT EXISTS employer_esi_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS shift_start time,
ADD COLUMN IF NOT EXISTS shift_end time;

COMMIT;

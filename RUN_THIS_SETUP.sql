-- ============================================================
-- GUARDTRACK PAYROLL ENHANCEMENT - DATABASE MIGRATION
-- Copy all SQL below and paste into Supabase SQL Editor
-- ============================================================

BEGIN;

-- Add employee statutory information columns
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS epf_uan text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS esi_number text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_name text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_ifsc text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_account_number text;

-- Add shift time columns
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS shift_start time;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS shift_end time;

-- Add earnings structure columns
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS basic_percent numeric DEFAULT 50;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS da_percent numeric DEFAULT 0;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS da_enabled boolean DEFAULT true;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS hra_percent numeric DEFAULT 40;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS hra_enabled boolean DEFAULT true;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS lta_percent numeric DEFAULT 0;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS lta_enabled boolean DEFAULT false;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS special_allowance_percent numeric DEFAULT 0;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS special_allowance_enabled boolean DEFAULT false;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bonus_percent numeric DEFAULT 0;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bonus_enabled boolean DEFAULT false;

-- Add employee deductions columns
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS epf_percent numeric DEFAULT 12;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS epf_enabled boolean DEFAULT true;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS esi_percent numeric DEFAULT 0.75;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS esi_enabled boolean DEFAULT true;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS edli_percent numeric DEFAULT 1;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS edli_enabled boolean DEFAULT true;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS pt_amount numeric DEFAULT 200;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS pt_enabled boolean DEFAULT true;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS other_deduction numeric DEFAULT 0;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS other_deduction_enabled boolean DEFAULT false;

-- Add employer contributions columns
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_epf_percent numeric DEFAULT 3.67;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_epf_enabled boolean DEFAULT true;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_eps_percent numeric DEFAULT 8.33;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_eps_enabled boolean DEFAULT true;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_esi_percent numeric DEFAULT 3.25;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_esi_enabled boolean DEFAULT true;

COMMIT;

-- Verify migration completed
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'guards' 
ORDER BY ordinal_position;

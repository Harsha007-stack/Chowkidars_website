# Database Migration Instructions

## Step 1: Copy the SQL Below

Execute this SQL in your Supabase SQL Editor:

```sql
-- Add payroll configuration columns to guards table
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
```

## Step 2: Access Supabase SQL Editor

1. Go to your Supabase Project Dashboard
2. Click on "SQL Editor" in the left sidebar
3. Click "New Query"
4. Paste the SQL above
5. Click "Run"

## Step 3: Verify Success

The columns should now be added to the guards table. You should see no errors.

## What Was Added?

### Employee Details Fields:
- `epf_uan` - Employee's EPF UAN number
- `esi_number` - Employee's ESI number  
- `bank_account_number` - Employee's bank account number
- `bank_ifsc` - Employee's bank IFSC code
- `bank_name` - Employee's bank name

### Payroll Configuration Fields:
- All earnings percentages (basic, DA, HRA, LTA, special allowance, bonus)
- All employee deductions (EPF, ESI, EDLI, PT, other deductions) - **NEW: EDLI added**
- All employer contributions (EPF, EPS, ESI)
- Shift times (shift_start, shift_end)

## Features Now Available:

✓ Add employee statutory details (EPF, ESI, bank info) - admin only
✓ EDLI (Employee Deposit Linked Insurance) deduction at 1% (editable)
✓ Professional payslip PDF with all employee details
✓ Bank details display on payslips

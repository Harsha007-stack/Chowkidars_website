# Quick Start - Database Migration

## ONE THING YOU NEED TO DO:

Execute this in your **Supabase SQL Editor**:

```sql
ALTER TABLE public.guards 
ADD COLUMN IF NOT EXISTS edli_percent numeric DEFAULT 1,
ADD COLUMN IF NOT EXISTS edli_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS epf_uan text,
ADD COLUMN IF NOT EXISTS esi_number text,
ADD COLUMN IF NOT EXISTS bank_name text,
ADD COLUMN IF NOT EXISTS bank_ifsc text,
ADD COLUMN IF NOT EXISTS bank_account_number text,
ADD COLUMN IF NOT EXISTS shift_start time,
ADD COLUMN IF NOT EXISTS shift_end time,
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
ADD COLUMN IF NOT EXISTS pt_amount numeric DEFAULT 200,
ADD COLUMN IF NOT EXISTS pt_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS other_deduction numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS other_deduction_enabled boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS employer_epf_percent numeric DEFAULT 3.67,
ADD COLUMN IF NOT EXISTS employer_epf_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS employer_eps_percent numeric DEFAULT 8.33,
ADD COLUMN IF NOT EXISTS employer_eps_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS employer_esi_percent numeric DEFAULT 3.25,
ADD COLUMN IF NOT EXISTS employer_esi_enabled boolean DEFAULT true;
```

**That's it!** The app is ready to use after executing this SQL.

---

## What You Get Now:

### ✓ EDLI Deduction
- 1% of Basic + DA (editable by admin)
- Toggle on/off for each guard
- Shows on payslips

### ✓ Employee Details
- EPF UAN number
- ESI number
- Bank name, IFSC, account number
- Only admins can add/edit

### ✓ Professional Payslip
- All details displayed nicely
- Bank information section
- All statutory info in one place

---

## Where to Find Features:

**Admin Dashboard:**
Go to Guards → Edit any guard → Scroll down to see "Employee details" section

**Payslip:**
Download any guard's payslip to see the new professional format with bank details

---

## Support
See `CHANGES_SUMMARY.md` for complete documentation

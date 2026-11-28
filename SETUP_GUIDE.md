# GuardTrack AI - Complete Setup Guide

All code changes have been implemented. You just need to run ONE simple SQL command to activate everything!

## ✨ What's New

✅ **EDLI (Employee Deposit Linked Insurance)**
- 1% deduction (fully editable)
- Calculated as % of Basic + DA
- Shown on payslips

✅ **Employee Details** (Admin-only)
- EPF UAN number
- ESI number  
- Bank name
- Bank IFSC code
- Bank account number

✅ **Professional Payslip Format**
- All employee details displayed
- Bank information included
- EDLI shown in deductions
- Matches your sample PDF format

---

## 🚀 Setup (2 Minutes)

### Step 1: Open Supabase SQL Editor
1. Go to your Supabase Dashboard
2. Click **SQL Editor** in the left sidebar
3. Click **New Query**

### Step 2: Copy the Migration SQL

**Option A: Copy from File**
1. Open: `DATABASE_SETUP.sql` in your project
2. Copy all the SQL code

**Option B: Use Interactive Setup**
1. Open: `http://localhost:3000/setup.html`
2. Click "Copy SQL to Clipboard"

**Option C: Direct Copy**
```sql
-- Copy everything below this line into Supabase SQL Editor

-- Add employee details columns
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS epf_uan text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS esi_number text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_name text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_ifsc text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_account_number text;

-- Add shift times
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS shift_start time;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS shift_end time;

-- Add earnings structure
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

-- Add employee deductions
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

-- Add employer contributions
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_epf_percent numeric DEFAULT 3.67;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_epf_enabled boolean DEFAULT true;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_eps_percent numeric DEFAULT 8.33;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_eps_enabled boolean DEFAULT true;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_esi_percent numeric DEFAULT 3.25;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_esi_enabled boolean DEFAULT true;
```

### Step 3: Run in Supabase
1. Paste the SQL into the Supabase SQL Editor
2. Click the **"Run"** button (or press Ctrl+Enter)
3. You should see: `Queries executed successfully`

### Step 4: Done! 🎉
- Refresh your app
- All new features are now active!
- Go to Guards → Click a guard → Edit to see the new fields
- Download a payslip to see the new format

---

## 📝 Where to Use the New Features

### As Admin:

**1. Edit Guard Details**
- Go to: **Guards** page
- Click any guard row to edit
- New section: **"Employee details"**
  - Add EPF UAN
  - Add ESI number
  - Add bank details (name, IFSC, account)
- Only admin can edit these fields

**2. Configure EDLI**
- Same edit form
- Section: **"Employee deductions"**
- EDLI shows at 1% (default, fully editable)
- Toggle on/off with the checkbox

**3. View Updated Payslips**
- Go to: **Salary** page
- Select a guard
- Click **"Download Payslip"**
- New format includes all details:
  - EPF UAN
  - ESI number
  - Bank information
  - EDLI deduction

---

## ✅ Verification Checklist

After running the SQL, verify:

- [ ] Can see employee details in guard edit form
- [ ] Can add EPF UAN number
- [ ] Can add ESI number  
- [ ] Can add bank details
- [ ] EDLI appears in payroll config (1% default)
- [ ] Downloaded payslip includes new details
- [ ] All existing features still work
- [ ] No console errors

---

## 🆘 Troubleshooting

**Q: I'm getting an error when running the SQL**
- A: Ignore errors about "already exists" - that means the columns are already there

**Q: The new fields don't show up**
- A: Refresh the page with Ctrl+Shift+R (hard refresh)
- A: Check browser console for errors
- A: Verify the SQL ran successfully in Supabase

**Q: Still not working?**
- A: Check that the browser dev tools console shows no errors
- A: Verify Supabase connection is working
- A: Try restarting the dev server

---

## 📚 Code Changes Made

### Files Modified:
- `lib/salary.ts` - EDLI calculations
- `app/admin/guard-detail-actions.ts` - Database queries
- `components/admin-guard-row.tsx` - Admin UI
- `app/admin/actions.ts` - Save functionality
- `lib/payslip-pdf.ts` - Professional payslip format
- `components/guard-card.tsx` - Hydration fix

### Files Added:
- `DATABASE_SETUP.sql` - Migration SQL
- `public/setup.html` - Interactive setup wizard
- `SETUP_GUIDE.md` - This file
- `QUICK_START.md` - Quick reference
- `CHANGES_SUMMARY.md` - Detailed changes

---

## 🚀 You're All Set!

**Next steps:**
1. Run the SQL from DATABASE_SETUP.sql
2. Refresh the app
3. Start using the new features!

If you have any questions, check the other documentation files or review the code changes in the git history.

Happy payslip processing! 🎉

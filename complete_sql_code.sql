
-- ============================================================
-- GUARDTRACK AI - COMPLETE DATABASE SCHEMA
-- Supabase PostgreSQL
-- ============================================================
-- Requires Supabase auth schema.
-- Intended for a fresh compatible project.
-- ============================================================

BEGIN;

-- ============================================================
-- 1. SITES TABLE
-- ============================================================

CREATE TABLE public.sites (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  site_name text NOT NULL,
  address text,
  qr_code_value text DEFAULT (gen_random_uuid())::text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  client_name text,
  client_gstin text,
  agency_charges numeric DEFAULT 0,
  rate_per_guard numeric DEFAULT 0,
  cgst_percent numeric DEFAULT 9,
  sgst_percent numeric DEFAULT 9,
  apply_gst boolean DEFAULT true,
  weekly_off_choice varchar(20) DEFAULT 'sundays',
  weekly_off_days integer,
  reverse_charges boolean DEFAULT false,
  company_id integer,
  igst_percent numeric(5,2) DEFAULT 18,
  is_out_of_state boolean DEFAULT false,
  add_header boolean DEFAULT true,
  account_type varchar(20) DEFAULT 'company',
  weekly_off_mode text DEFAULT 'sundays' NOT NULL,
  add_invoice_header boolean DEFAULT true NOT NULL,
  invoice_account_type text DEFAULT 'company' NOT NULL,
  out_of_state boolean DEFAULT false NOT NULL,
  ot_rate numeric DEFAULT 0 NOT NULL,
  CONSTRAINT sites_pkey PRIMARY KEY (id),
  CONSTRAINT sites_company_id_key UNIQUE (company_id),
  CONSTRAINT sites_qr_code_value_key UNIQUE (qr_code_value)
);

-- ============================================================
-- 2. GUARDS TABLE
-- ============================================================

CREATE TABLE public.guards (
  id uuid NOT NULL,
  full_name text NOT NULL,
  phone text,
  email text,
  site_id uuid,
  base_salary numeric DEFAULT 0 NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  epf_percent numeric DEFAULT 12 NOT NULL,
  esi_percent numeric DEFAULT 0.75 NOT NULL,
  epf_enabled boolean DEFAULT true NOT NULL,
  esi_enabled boolean DEFAULT true NOT NULL,
  shift_start time,
  shift_end time,
  basic_percent numeric DEFAULT 30 NOT NULL,
  da_percent numeric DEFAULT 10 NOT NULL,
  da_enabled boolean DEFAULT true NOT NULL,
  hra_percent numeric DEFAULT 20 NOT NULL,
  hra_enabled boolean DEFAULT true NOT NULL,
  lta_percent numeric DEFAULT 10 NOT NULL,
  lta_enabled boolean DEFAULT true NOT NULL,
  special_allowance_percent numeric DEFAULT 20 NOT NULL,
  special_allowance_enabled boolean DEFAULT true NOT NULL,
  bonus_percent numeric DEFAULT 10 NOT NULL,
  bonus_enabled boolean DEFAULT true NOT NULL,
  pt_amount numeric DEFAULT 200 NOT NULL,
  pt_enabled boolean DEFAULT true NOT NULL,
  other_deduction numeric DEFAULT 0 NOT NULL,
  other_deduction_enabled boolean DEFAULT false NOT NULL,
  employer_epf_percent numeric DEFAULT 3.67 NOT NULL,
  employer_eps_percent numeric DEFAULT 8.33 NOT NULL,
  employer_esi_percent numeric DEFAULT 3.25 NOT NULL,
  employer_epf_enabled boolean DEFAULT true NOT NULL,
  employer_eps_enabled boolean DEFAULT true NOT NULL,
  employer_esi_enabled boolean DEFAULT true NOT NULL,
  edli_percent numeric DEFAULT 1,
  edli_enabled boolean DEFAULT true,
  epf_uan text,
  esi_number text,
  bank_name text,
  bank_ifsc text,
  bank_account_number text,
  communication_address text,
  permanent_address text,
  designation varchar(50) DEFAULT 'Security Guard (Day)',
  monthly_rate numeric(14,2) DEFAULT 0,
  weekly_off_days integer DEFAULT 0,
  ot_hours numeric(14,2) DEFAULT 0,
  ot_rate numeric(14,2) DEFAULT 120,
  upi_id text,
  employee_id varchar(10),
  employee_id_number text,
  gender text,
  aadhaar_number text,
  pan_number text,
  leave_encashment_enabled boolean DEFAULT false NOT NULL,
  date_of_joining date,
  date_of_birth date,
  blood_group text,
  CONSTRAINT guards_pkey PRIMARY KEY (id),
  CONSTRAINT guards_employee_id_key UNIQUE (employee_id),
  CONSTRAINT guards_gender_check CHECK (
    gender IS NULL OR gender IN ('Male', 'Female')
  ),
  CONSTRAINT guards_id_fkey
    FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT guards_site_id_fkey
    FOREIGN KEY (site_id) REFERENCES public.sites(id) ON DELETE SET NULL
);

-- ============================================================
-- 3. PROFILES TABLE
-- ============================================================

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  full_name text,
  phone text,
  role text DEFAULT 'guard' NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  can_download_reports boolean DEFAULT true NOT NULL,
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey
    FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT profiles_role_check CHECK (
    role IN ('guard', 'admin', 'field_officer')
  )
);

-- ============================================================
-- 4. ADMIN SETTINGS TABLE
-- ============================================================

CREATE TABLE public.admin_settings (
  id uuid NOT NULL,
  quotation_draft jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  agreement_draft jsonb,
  CONSTRAINT admin_settings_pkey PRIMARY KEY (id),
  CONSTRAINT admin_settings_id_fkey
    FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- ============================================================
-- 5. ATTENDANCE TABLE
-- ============================================================

CREATE TABLE public.attendance (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  guard_id uuid NOT NULL,
  site_id uuid NOT NULL,
  date date DEFAULT CURRENT_DATE NOT NULL,
  marked_at timestamptz DEFAULT now() NOT NULL,
  status text DEFAULT 'present' NOT NULL,
  latitude double precision,
  longitude double precision,
  accuracy_m double precision,
  ot_hours numeric(8,2) DEFAULT 0 NOT NULL,
  CONSTRAINT attendance_pkey PRIMARY KEY (id),
  CONSTRAINT attendance_guard_id_date_key UNIQUE (guard_id, date),
  CONSTRAINT attendance_guard_id_fkey
    FOREIGN KEY (guard_id) REFERENCES public.guards(id) ON DELETE CASCADE,
  CONSTRAINT attendance_site_id_fkey
    FOREIGN KEY (site_id) REFERENCES public.sites(id) ON DELETE CASCADE,
  CONSTRAINT attendance_ot_hours_nonnegative CHECK (ot_hours >= 0),
  CONSTRAINT attendance_status_check CHECK (
    status IN ('present', 'absent', 'wo', 'half_day', 'leave', 'holiday')
  )
);

-- ============================================================
-- 6. LATE ALERTS TABLE
-- ============================================================

CREATE TABLE public.late_alerts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  guard_id uuid NOT NULL,
  date date DEFAULT CURRENT_DATE NOT NULL,
  sent_at timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT late_alerts_pkey PRIMARY KEY (id),
  CONSTRAINT late_alerts_guard_id_date_key UNIQUE (guard_id, date),
  CONSTRAINT late_alerts_guard_id_fkey
    FOREIGN KEY (guard_id) REFERENCES public.guards(id) ON DELETE CASCADE
);

-- ============================================================
-- 7. SITE INVOICES TABLE
-- ============================================================

CREATE TABLE public.site_invoices (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  site_id uuid NOT NULL,
  invoice_number text NOT NULL,
  month text NOT NULL,
  year text NOT NULL,
  created_at timestamptz DEFAULT now(),
  igst numeric(10,2) DEFAULT 0,
  CONSTRAINT site_invoices_pkey PRIMARY KEY (id),
  CONSTRAINT site_invoices_invoice_number_key UNIQUE (invoice_number),
  CONSTRAINT site_invoices_site_id_fkey
    FOREIGN KEY (site_id) REFERENCES public.sites(id) ON DELETE CASCADE
);

-- ============================================================
-- 8. SITE EMPLOYEES TABLE
-- ============================================================

CREATE TABLE public.site_employees (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  site_id uuid NOT NULL,
  guard_id uuid NOT NULL,
  employee_name text NOT NULL,
  designation text,
  actual_days integer DEFAULT 30,
  weekly_off integer DEFAULT 0,
  number_of_days_worked integer DEFAULT 0,
  actual_days_worked integer DEFAULT 0,
  ot_hours numeric(14,2) DEFAULT 0,
  ot_rate numeric(14,2) DEFAULT 120,
  amount numeric(16,2) DEFAULT 0,
  description text,
  created_at timestamptz DEFAULT timezone('utc', now()),
  updated_at timestamptz DEFAULT timezone('utc', now()),
  CONSTRAINT site_employees_pkey PRIMARY KEY (id),
  CONSTRAINT site_employees_guard_id_fkey
    FOREIGN KEY (guard_id) REFERENCES public.guards(id) ON DELETE CASCADE,
  CONSTRAINT site_employees_site_id_fkey
    FOREIGN KEY (site_id) REFERENCES public.sites(id) ON DELETE CASCADE
);

-- ============================================================
-- 9. SALARY PAYMENTS TABLE
-- ============================================================

CREATE TABLE public.salary_payments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  guard_id uuid NOT NULL,
  month_start date NOT NULL,
  paid_at timestamptz DEFAULT now() NOT NULL,
  paid_by uuid,
  CONSTRAINT salary_payments_pkey PRIMARY KEY (id),
  CONSTRAINT salary_payments_guard_id_month_start_key
    UNIQUE (guard_id, month_start),
  CONSTRAINT salary_payments_guard_id_fkey
    FOREIGN KEY (guard_id) REFERENCES public.guards(id) ON DELETE CASCADE,
  CONSTRAINT salary_payments_paid_by_fkey
    FOREIGN KEY (paid_by) REFERENCES auth.users(id) ON DELETE SET NULL
);

-- ============================================================
-- 10. AUDIT LOG TABLE
-- ============================================================

CREATE TABLE public.audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  user_id uuid,
  user_email text,
  action text NOT NULL,
  resource text NOT NULL,
  details jsonb,
  CONSTRAINT audit_log_pkey PRIMARY KEY (id),
  CONSTRAINT audit_log_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL
);

-- ============================================================
-- 11. ADMIN CHECK FUNCTION
-- IMPORTANT: Create after profiles table.
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_admin(user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE profiles.id = user_id
      AND profiles.role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated;

-- ============================================================
-- 12. INDEXES
-- ============================================================

CREATE INDEX audit_log_created_at_idx
  ON public.audit_log USING btree (created_at DESC);

CREATE INDEX audit_log_user_idx
  ON public.audit_log USING btree (user_id);

CREATE UNIQUE INDEX guards_employee_id_number_unique
  ON public.guards USING btree (employee_id_number)
  WHERE employee_id_number IS NOT NULL
    AND btrim(employee_id_number) <> '';

CREATE INDEX idx_guards_designation
  ON public.guards USING btree (designation);

CREATE INDEX idx_guards_employee_id
  ON public.guards USING btree (employee_id);

CREATE INDEX idx_guards_weekly_off_days
  ON public.guards USING btree (weekly_off_days);

CREATE INDEX idx_site_employees_guard_id
  ON public.site_employees USING btree (guard_id);

CREATE INDEX idx_site_employees_site_guard
  ON public.site_employees USING btree (site_id, guard_id);

CREATE INDEX idx_site_employees_site_id
  ON public.site_employees USING btree (site_id);

-- ============================================================
-- 13. ENABLE ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.late_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 14. ADMIN SETTINGS POLICIES
-- ============================================================

CREATE POLICY admin_settings_insert_own
ON public.admin_settings
FOR INSERT
WITH CHECK (auth.uid() = id);

CREATE POLICY admin_settings_select_own
ON public.admin_settings
FOR SELECT
USING (auth.uid() = id);

CREATE POLICY admin_settings_update_own
ON public.admin_settings
FOR UPDATE
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- ============================================================
-- 15. ATTENDANCE POLICIES
-- ============================================================

CREATE POLICY attendance_delete_admin
ON public.attendance
FOR DELETE
USING (public.is_admin(auth.uid()));

CREATE POLICY attendance_insert_self
ON public.attendance
FOR INSERT
WITH CHECK (auth.uid() = guard_id);

CREATE POLICY attendance_select
ON public.attendance
FOR SELECT
USING (auth.uid() = guard_id OR public.is_admin(auth.uid()));

CREATE POLICY attendance_update_admin
ON public.attendance
FOR UPDATE
USING (public.is_admin(auth.uid()));

-- ============================================================
-- 16. AUDIT LOG POLICIES
-- ============================================================

CREATE POLICY audit_log_select_admin
ON public.audit_log
FOR SELECT
TO authenticated
USING (public.is_admin(auth.uid()));

-- ============================================================
-- 17. GUARDS POLICIES
-- ============================================================

CREATE POLICY guards_delete_admin
ON public.guards
FOR DELETE
USING (public.is_admin(auth.uid()));

CREATE POLICY guards_insert
ON public.guards
FOR INSERT
WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY guards_select
ON public.guards
FOR SELECT
USING (auth.uid() = id OR public.is_admin(auth.uid()));

CREATE POLICY guards_update
ON public.guards
FOR UPDATE
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================
-- 18. PROFILES POLICIES
-- ============================================================

CREATE POLICY profiles_insert_own
ON public.profiles
FOR INSERT
WITH CHECK (auth.uid() = id AND role = 'guard');

CREATE POLICY profiles_select
ON public.profiles
FOR SELECT
USING (auth.uid() = id OR public.is_admin(auth.uid()));

CREATE POLICY profiles_update
ON public.profiles
FOR UPDATE
USING (auth.uid() = id OR public.is_admin(auth.uid()));

-- ============================================================
-- 19. SALARY PAYMENT POLICIES
-- ============================================================

CREATE POLICY salary_payments_admin
ON public.salary_payments
FOR ALL
TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================
-- 20. SITE EMPLOYEES POLICIES
-- ============================================================

CREATE POLICY site_employees_admin
ON public.site_employees
FOR ALL
TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================
-- 21. SITES POLICIES
-- ============================================================

CREATE POLICY sites_delete_admin
ON public.sites
FOR DELETE
USING (public.is_admin(auth.uid()));

CREATE POLICY sites_insert_admin
ON public.sites
FOR INSERT
WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY sites_select
ON public.sites
FOR SELECT
USING (auth.role() = 'authenticated');

CREATE POLICY sites_update_admin
ON public.sites
FOR UPDATE
USING (public.is_admin(auth.uid()));

-- ============================================================
-- 22. COMMIT
-- ============================================================

COMMIT;

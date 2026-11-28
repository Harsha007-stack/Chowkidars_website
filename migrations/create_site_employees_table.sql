-- Create site_employees table for storing invoice details per site per employee
CREATE TABLE IF NOT EXISTS public.site_employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  guard_id UUID NOT NULL REFERENCES public.guards(id) ON DELETE CASCADE,
  employee_name TEXT NOT NULL,
  designation TEXT,
  actual_days INTEGER DEFAULT 30,
  weekly_off INTEGER DEFAULT 0,
  number_of_days_worked INTEGER DEFAULT 0,
  actual_days_worked INTEGER DEFAULT 0,
  ot_hours DECIMAL(10, 2) DEFAULT 0,
  ot_rate DECIMAL(10, 2) DEFAULT 120,
  amount DECIMAL(15, 2) DEFAULT 0,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Create index for fast lookups
CREATE INDEX IF NOT EXISTS idx_site_employees_site_id ON public.site_employees(site_id);
CREATE INDEX IF NOT EXISTS idx_site_employees_guard_id ON public.site_employees(guard_id);
CREATE INDEX IF NOT EXISTS idx_site_employees_site_guard ON public.site_employees(site_id, guard_id);

-- Enable RLS
ALTER TABLE public.site_employees ENABLE ROW LEVEL SECURITY;

-- Create RLS policy for authenticated users
CREATE POLICY "site_employees_select" ON public.site_employees
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "site_employees_insert" ON public.site_employees
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "site_employees_update" ON public.site_employees
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "site_employees_delete" ON public.site_employees
  FOR DELETE TO authenticated
  USING (true);

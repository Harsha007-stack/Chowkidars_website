import { createClient } from '@supabase/supabase-js';

let initialized = false;

export async function initializeDatabase() {
  if (initialized) return;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.log('[v0] Database initialization: credentials not available');
    return;
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey);

    // The migration statements - PostgreSQL allows multiple statements if separated properly
    const migrationSQL = `
BEGIN;

ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS epf_uan text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS esi_number text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_name text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_ifsc text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_account_number text;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS shift_start time;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS shift_end time;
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
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_epf_percent numeric DEFAULT 3.67;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_epf_enabled boolean DEFAULT true;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_eps_percent numeric DEFAULT 8.33;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_eps_enabled boolean DEFAULT true;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_esi_percent numeric DEFAULT 3.25;
ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_esi_enabled boolean DEFAULT true;

COMMIT;
    `;

    console.log('[v0] Database: Attempting migration...');
    
    // Try to execute the migration via RPC if available
    const rpcResult = await supabase.rpc('exec_sql', { sql: migrationSQL });
    const error = 'error' in rpcResult ? rpcResult.error : null;

    if (!error) {
      console.log('[v0] ✓ Database migration executed successfully');
      initialized = true;
    } else {
      console.log('[v0] ⚠ Database migration note:', error.message);
    }
  } catch (err: any) {
    console.log('[v0] Database initialization info:', err.message);
  }
}

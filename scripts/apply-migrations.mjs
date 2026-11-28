import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const execAsync = promisify(exec);

const sqlStatements = `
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
`;

async function applyMigrations() {
  const pgUrl = process.env.POSTGRES_URL_NON_POOLING;
  
  if (!pgUrl) {
    console.error('[v0] ERROR: POSTGRES_URL_NON_POOLING not set');
    process.exit(1);
  }

  // Write SQL to temp file
  const tempFile = '/tmp/migrations.sql';
  fs.writeFileSync(tempFile, sqlStatements);

  try {
    console.log('[v0] Applying database migrations...');
    console.log('[v0] Database URL: ', pgUrl.substring(0, 20) + '...');
    
    // Execute psql with the SQL file
    const { stdout, stderr } = await execAsync(`psql "${pgUrl}" -f "${tempFile}"`, {
      maxBuffer: 10 * 1024 * 1024,
    });

    if (stderr) {
      if (stderr.includes('already exists')) {
        console.log('[v0] ✓ Columns already exist (safe to ignore)');
      } else if (stderr.includes('ALTER TABLE')) {
        console.log('[v0] ✓ Migrations applied successfully!');
      } else {
        console.log('[v0] Output:', stderr);
      }
    }

    console.log('[v0] ✓ Database migration complete!');
    console.log('[v0] All new columns added to guards table');
    console.log('[v0] Ready for EDLI and employee details features');

  } catch (error) {
    console.error('[v0] Error:', error.message);
    if (error.message.includes('command not found')) {
      console.log('[v0] Note: psql command not available in this environment');
      console.log('[v0] Please run the SQL manually in Supabase dashboard');
    }
    process.exit(1);
  } finally {
    // Cleanup
    fs.unlinkSync(tempFile);
  }
}

applyMigrations();

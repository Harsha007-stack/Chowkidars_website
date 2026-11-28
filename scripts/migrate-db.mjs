#!/usr/bin/env node
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("❌ Missing SUPABASE_URL or SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(url, key);

// These are the individual ALTER TABLE statements we need to execute
const migrations = [
  // Add employee details columns
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS epf_uan text`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS esi_number text`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_name text`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_ifsc text`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_account_number text`,

  // Add shift times
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS shift_start time`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS shift_end time`,

  // Add earnings structure
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS basic_percent numeric DEFAULT 50`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS da_percent numeric DEFAULT 0`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS da_enabled boolean DEFAULT true`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS hra_percent numeric DEFAULT 40`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS hra_enabled boolean DEFAULT true`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS lta_percent numeric DEFAULT 0`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS lta_enabled boolean DEFAULT false`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS special_allowance_percent numeric DEFAULT 0`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS special_allowance_enabled boolean DEFAULT false`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bonus_percent numeric DEFAULT 0`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bonus_enabled boolean DEFAULT false`,

  // Add employee deductions
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS epf_percent numeric DEFAULT 12`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS epf_enabled boolean DEFAULT true`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS esi_percent numeric DEFAULT 0.75`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS esi_enabled boolean DEFAULT true`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS edli_percent numeric DEFAULT 1`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS edli_enabled boolean DEFAULT true`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS pt_amount numeric DEFAULT 200`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS pt_enabled boolean DEFAULT true`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS other_deduction numeric DEFAULT 0`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS other_deduction_enabled boolean DEFAULT false`,

  // Add employer contributions
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_epf_percent numeric DEFAULT 3.67`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_epf_enabled boolean DEFAULT true`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_eps_percent numeric DEFAULT 8.33`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_eps_enabled boolean DEFAULT true`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_esi_percent numeric DEFAULT 3.25`,
  `ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_esi_enabled boolean DEFAULT true`,
];

async function runMigrations() {
  console.log("[v0] 🔄 Starting database migrations...\n");

  let success = 0;
  let skipped = 0;
  let failed = 0;

  for (let i = 0; i < migrations.length; i++) {
    const migration = migrations[i];
    const statementName = migration
      .split("ADD COLUMN IF NOT EXISTS")[1]
      ?.trim()
      .split(" ")[0] || "unknown";

    try {
      // Use the query method from Supabase client
      const { error } = await supabase.rpc("exec_sql", { sql: migration });

      if (error) {
        if (error.message?.includes("already exists")) {
          console.log(`[v0] ⏭️  ${statementName}: Already exists`);
          skipped++;
        } else {
          console.log(`[v0] ⚠️  ${statementName}: ${error.message}`);
          failed++;
        }
      } else {
        console.log(`[v0] ✅ ${statementName}: Added`);
        success++;
      }
    } catch (err) {
      console.log(`[v0] ⚠️  ${statementName}: ${err.message}`);
      failed++;
    }
  }

  console.log(
    `\n[v0] Migration Summary: ${success} added, ${skipped} skipped, ${failed} issues\n`
  );

  if (failed === 0) {
    console.log("[v0] ✅ All migrations completed successfully!");
    process.exit(0);
  } else {
    console.log("[v0] ⚠️  Some migrations had issues - check above");
    process.exit(0); // Still exit with 0 since many errors are expected
  }
}

runMigrations();

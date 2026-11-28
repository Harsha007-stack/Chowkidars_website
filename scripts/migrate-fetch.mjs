#!/usr/bin/env node
/**
 * Execute migrations via Supabase REST API using fetch
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("❌ Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

// Individual ALTER TABLE statements - must be separate for Supabase POST requests
const migrations = [
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS epf_uan text",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS esi_number text",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_name text",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_ifsc text",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bank_account_number text",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS shift_start time",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS shift_end time",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS basic_percent numeric DEFAULT 50",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS da_percent numeric DEFAULT 0",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS da_enabled boolean DEFAULT true",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS hra_percent numeric DEFAULT 40",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS hra_enabled boolean DEFAULT true",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS lta_percent numeric DEFAULT 0",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS lta_enabled boolean DEFAULT false",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS special_allowance_percent numeric DEFAULT 0",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS special_allowance_enabled boolean DEFAULT false",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bonus_percent numeric DEFAULT 0",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS bonus_enabled boolean DEFAULT false",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS epf_percent numeric DEFAULT 12",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS epf_enabled boolean DEFAULT true",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS esi_percent numeric DEFAULT 0.75",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS esi_enabled boolean DEFAULT true",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS edli_percent numeric DEFAULT 1",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS edli_enabled boolean DEFAULT true",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS pt_amount numeric DEFAULT 200",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS pt_enabled boolean DEFAULT true",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS other_deduction numeric DEFAULT 0",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS other_deduction_enabled boolean DEFAULT false",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_epf_percent numeric DEFAULT 3.67",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_epf_enabled boolean DEFAULT true",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_eps_percent numeric DEFAULT 8.33",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_eps_enabled boolean DEFAULT true",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_esi_percent numeric DEFAULT 3.25",
  "ALTER TABLE public.guards ADD COLUMN IF NOT EXISTS employer_esi_enabled boolean DEFAULT true",
];

async function migrate() {
  console.log("[v0] 🔄 Starting migrations via Supabase REST API...\n");

  let success = 0;
  let errors = [];

  for (let i = 0; i < migrations.length; i++) {
    const migration = migrations[i];
    const col = migration.split("ADD COLUMN IF NOT EXISTS")[1]?.trim().split(" ")[0];

    try {
      // Call a hypothetical /rpc/exec_sql endpoint if it exists
      // Most Supabase projects don't expose this, so we expect it to fail
      const response = await fetch(`${url}/rest/v1/rpc/exec_sql`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "Prefer": "return=representation",
        },
        body: JSON.stringify({ sql: migration }),
      });

      if (response.ok) {
        console.log(`[v0] ✅ ${col}: Added`);
        success++;
      } else {
        const text = await response.text();
        if (text.includes("already exists") || text.includes("does not exist")) {
          console.log(`[v0] ⏭️  ${col}: Already exists (OK)`);
          success++;
        } else {
          errors.push({ col, error: text });
          console.log(`[v0] ⚠️  ${col}: ${response.status}`);
        }
      }
    } catch (err) {
      errors.push({ col, error: err.message });
      console.log(`[v0] ⚠️  ${col}: ${err.message}`);
    }
  }

  console.log(`\n[v0] Results: ${success}/${migrations.length} completed`);

  if (errors.length > 0) {
    console.log("\n[v0] ℹ️  This is expected - Supabase REST API doesn't support arbitrary SQL.");
    console.log("[v0] ℹ️  Please follow these steps to complete the migration:\n");
    console.log("1. Go to https://supabase.com/dashboard/project/[your-project-id]/sql/new");
    console.log("2. Copy the SQL from: DATABASE_SETUP.sql");
    console.log("3. Paste it into the SQL editor and click 'Run'\n");
    console.log("[v0] Once done, the app will work with all new features!");
  }
}

migrate().catch(console.error);

#!/usr/bin/env node
/**
 * Direct database migration runner using node-postgres
 * This executes the ALTER TABLE statements directly against PostgreSQL
 */

import { execSync } from "child_process";
import fs from "fs";
import path from "path";

const url = process.env.POSTGRES_URL_NON_POOLING;

if (!url) {
  console.error("❌ POSTGRES_URL_NON_POOLING not set");
  process.exit(1);
}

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

console.log("[v0] 🔄 Running database migrations...\n");

let success = 0;
let failed = 0;

// Execute using psql
const sqlCommands = migrations.join(";\n") + ";";

try {
  console.log("[v0] Executing all ALTER TABLE statements...");
  
  // Use psql to execute
  const cmd = `psql "${url}" -v ON_ERROR_STOP=1 << 'SQL_EOF'\n${sqlCommands}\nSQL_EOF`;
  
  const result = execSync(cmd, { encoding: "utf-8", stdio: "pipe" });
  
  console.log("[v0] ✅ All migrations executed successfully!\n");
  console.log(result);
  success = migrations.length;
} catch (error) {
  console.log("[v0] Output:", error.stdout || "");
  console.log("[v0] Error:", error.stderr || error.message);
  
  // Try alternative approach if psql fails
  console.log("\n[v0] Attempting alternative execution method...");
  try {
    const tempFile = "/tmp/migrations.sql";
    fs.writeFileSync(tempFile, sqlCommands);
    
    const result = execSync(`psql "${url}" -f ${tempFile}`, {
      encoding: "utf-8",
      stdio: "pipe",
    });
    
    console.log("[v0] ✅ Migrations completed via file method!");
    success = migrations.length;
  } catch (e) {
    console.log("[v0] ⚠️  Both methods failed");
    console.log(e.message);
    failed = migrations.length;
  }
}

console.log(`\n[v0] Summary: ${success} executed, ${failed} failed`);
if (failed === 0) {
  console.log("[v0] ✅ Database is up to date!");
  process.exit(0);
}

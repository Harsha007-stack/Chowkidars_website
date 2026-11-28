import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function runMigration() {
  try {
    console.log("[v0] 🔄 Starting migration...");

    // Read the migration SQL file
    const sqlPath = path.join(__dirname, "001_create_schema.sql");
    const sql = fs.readFileSync(sqlPath, "utf-8");

    console.log("[v0] 📄 SQL file loaded");

    // Split into individual statements
    const statements = sql
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith("--"));

    console.log(`[v0] Found ${statements.length} SQL statements`);

    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      console.log(`[v0] Executing statement ${i + 1}/${statements.length}...`);

      const { error } = await supabase.rpc("exec_sql", {
        sql: stmt + ";",
      });

      if (error) {
        // Ignore "already exists" errors - those are fine
        if (error.message && error.message.includes("already exists")) {
          console.log(`[v0] ⏭️  Skipped (already exists)`);
        } else {
          console.warn(`[v0] ⚠️  Warning: ${error.message}`);
        }
      } else {
        console.log(`[v0] ✅ Statement executed`);
      }
    }

    console.log("[v0] ✅ Migration complete!");
    process.exit(0);
  } catch (error) {
    console.error("[v0] ❌ Migration failed:", error.message);
    process.exit(1);
  }
}

runMigration();

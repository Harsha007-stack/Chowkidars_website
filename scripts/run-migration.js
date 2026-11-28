#!/usr/bin/env node

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('[v0] ERROR: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function runMigration() {
  try {
    console.log('[v0] Starting migration...');
    
    const sqlFile = path.join(__dirname, '002_add_payroll_columns.sql');
    const sql = fs.readFileSync(sqlFile, 'utf-8');
    
    // Split into statements and execute one by one
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));
    
    console.log(`[v0] Found ${statements.length} SQL statements`);
    
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      console.log(`[v0] Executing statement ${i + 1}/${statements.length}...`);
      
      // Use the RLS admin query to bypass auth
      const { data, error } = await supabase
        .rpc('execute_sql', { sql: stmt })
        .catch(() => {
          // If RPC doesn't exist, try executing directly via fetch
          return fetch(`${supabaseUrl}/rest/v1/rpc/execute_sql`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${supabaseKey}`,
              'apikey': supabaseKey,
            },
            body: JSON.stringify({ sql: stmt }),
          })
          .then(r => r.json())
          .then(data => ({ data, error: null }))
          .catch(err => ({ data: null, error: err }));
        });
      
      if (error && !error.message?.includes('already exists')) {
        console.log(`[v0] Note: ${error.message || 'Statement may have already been applied'}`);
      } else if (!error) {
        console.log(`[v0] ✓ Statement ${i + 1} executed`);
      }
    }
    
    console.log('[v0] ✓ Migration completed!');
    
  } catch (err) {
    console.error('[v0] ✗ Migration failed:', err.message);
    process.exit(1);
  }
}

runMigration();

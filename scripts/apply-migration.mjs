#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('[v0] ERROR: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

async function executeSql(sql) {
  try {
    // Read the SQL file
    const sqlContent = fs.readFileSync(path.join(__dirname, '002_add_payroll_columns.sql'), 'utf-8');
    
    console.log('[v0] SQL content loaded (' + sqlContent.length + ' bytes)');
    console.log('[v0] Attempting to execute migration...');
    
    // Try to execute via Supabase query API
    const response = await fetch(`${supabaseUrl}/rest/v1/`, {
      method: 'OPTIONS',
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
      }
    });

    console.log('[v0] Supabase API check:', response.status);
    
    // Since we can't directly execute raw SQL via REST API, we need to use the SQL editor
    // Print instructions for manual execution
    console.log('\n[v0] ⚠️  IMPORTANT: Database schema migration needs manual setup');
    console.log('[v0] Please execute the following in your Supabase SQL Editor:\n');
    console.log(sqlContent);
    console.log('\n[v0] After executing the SQL, the migration will be complete.');
    
  } catch (err) {
    console.error('[v0] Error:', err.message);
  }
}

executeSql();

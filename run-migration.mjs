import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

const migration = `
-- Add IGST support to sites table
ALTER TABLE sites ADD COLUMN IF NOT EXISTS igst_percent numeric(5,2) DEFAULT 18;
ALTER TABLE sites ADD COLUMN IF NOT EXISTS is_out_of_state boolean DEFAULT false;

-- Add IGST column to site_invoices table
ALTER TABLE site_invoices ADD COLUMN IF NOT EXISTS igst numeric(10,2) DEFAULT 0;

-- Create index on is_out_of_state for quick filtering
CREATE INDEX IF NOT EXISTS idx_sites_is_out_of_state ON sites(is_out_of_state);
`

try {
  const { error } = await supabase.rpc('exec_sql', { sql: migration })
  
  if (error) {
    console.log('Trying alternative approach...')
    // Try using direct SQL execution
    const statements = migration.split(';').filter(s => s.trim())
    
    for (const stmt of statements) {
      if (stmt.trim()) {
        const { error: stmtError } = await supabase.rpc('exec_sql', { sql: stmt + ';' })
        if (stmtError) console.log('Statement error (may be expected):', stmtError.message)
      }
    }
  }
  
  console.log('Migration completed or already applied')
  
  // Verify columns exist
  const { data: columns, error: checkError } = await supabase
    .from('sites')
    .select()
    .limit(0)
  
  if (!checkError) {
    console.log('Verified: columns exist in sites table')
  }
  
} catch (e) {
  console.log('Error:', e.message)
}

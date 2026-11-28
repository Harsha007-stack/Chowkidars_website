import pkg from 'pg'
const { Client } = pkg

const client = new Client({
  connectionString: process.env.POSTGRES_URL_NON_POOLING,
  ssl: { rejectUnauthorized: false }
})

try {
  await client.connect()
  console.log('Connected to database')

  // Add columns to sites table
  await client.query('ALTER TABLE sites ADD COLUMN IF NOT EXISTS igst_percent numeric(5,2) DEFAULT 18')
  console.log('✓ Added igst_percent column')
  
  await client.query('ALTER TABLE sites ADD COLUMN IF NOT EXISTS is_out_of_state boolean DEFAULT false')
  console.log('✓ Added is_out_of_state column')
  
  // Add IGST column to site_invoices table
  await client.query('ALTER TABLE site_invoices ADD COLUMN IF NOT EXISTS igst numeric(10,2) DEFAULT 0')
  console.log('✓ Added igst column to site_invoices')
  
  // Create index
  await client.query('CREATE INDEX IF NOT EXISTS idx_sites_is_out_of_state ON sites(is_out_of_state)')
  console.log('✓ Created index on is_out_of_state')
  
  // Verify columns exist
  const result = await client.query(`
    SELECT column_name 
    FROM information_schema.columns 
    WHERE table_name = 'sites' 
    AND column_name IN ('igst_percent', 'is_out_of_state')
  `)
  
  console.log('\nVerification - Columns created:', result.rows.map(r => r.column_name))
  
  await client.end()
  console.log('\n✓ Migration completed successfully!')
  
} catch (error) {
  console.error('Migration error:', error.message)
  process.exit(1)
}

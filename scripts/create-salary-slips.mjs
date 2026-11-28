import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

console.log('Creating salary_slips table...')

// Create table
const { error: createError } = await supabase.rpc('exec_sql', {
  sql: `
    CREATE TABLE IF NOT EXISTS salary_slips (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      guard_id UUID NOT NULL REFERENCES guards(id) ON DELETE CASCADE,
      month VARCHAR(7) NOT NULL,
      
      basic_pay DECIMAL(10, 2) DEFAULT 0,
      hra DECIMAL(10, 2) DEFAULT 0,
      vda DECIMAL(10, 2) DEFAULT 0,
      da DECIMAL(10, 2) DEFAULT 0,
      lta DECIMAL(10, 2) DEFAULT 0,
      special_allowance DECIMAL(10, 2) DEFAULT 0,
      other_allowance DECIMAL(10, 2) DEFAULT 0,
      ot_amount DECIMAL(10, 2) DEFAULT 0,
      weekly_off_amount DECIMAL(10, 2) DEFAULT 0,
      earned_salary DECIMAL(10, 2) NOT NULL,
      
      epf DECIMAL(10, 2) DEFAULT 0,
      esi DECIMAL(10, 2) DEFAULT 0,
      professional_tax DECIMAL(10, 2) DEFAULT 0,
      edli DECIMAL(10, 2) DEFAULT 0,
      other_deductions DECIMAL(10, 2) DEFAULT 0,
      total_deductions DECIMAL(10, 2) DEFAULT 0,
      
      net_salary_payable DECIMAL(10, 2) NOT NULL,
      
      employer_epf DECIMAL(10, 2) DEFAULT 0,
      employer_eps DECIMAL(10, 2) DEFAULT 0,
      employer_esi DECIMAL(10, 2) DEFAULT 0,
      
      days_present INT DEFAULT 0,
      days_absent INT DEFAULT 0,
      ncp_days INT DEFAULT 0,
      
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW(),
      
      UNIQUE(guard_id, month)
    );
    
    CREATE INDEX IF NOT EXISTS idx_salary_slips_month ON salary_slips(month);
    CREATE INDEX IF NOT EXISTS idx_salary_slips_guard_month ON salary_slips(guard_id, month);
  `
})

if (createError && !createError.message.includes('already exists')) {
  console.error('Error creating table:', createError)
  process.exit(1)
}

console.log('Table created/verified!')

// Now fetch all guards and create salary slip records for June 2026
const { data: guards } = await supabase
  .from('guards')
  .select('*')

console.log(`Found ${guards.length} guards`)

// For now, just show that the table exists and is ready
console.log('salary_slips table is ready!')
console.log('Note: You need to populate it with monthly salary data')

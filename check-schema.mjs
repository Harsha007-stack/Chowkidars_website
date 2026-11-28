import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Get guards table schema and sample data
const { data: guards, error } = await supabase
  .from('guards')
  .select('*')
  .limit(3)

if (!error) {
  console.log('Guards table columns:', Object.keys(guards[0] || {}))
  console.log('\nSample guard data:')
  guards.forEach(g => {
    console.log(`- ID: ${g.id}, Name: ${g.full_name}, Employee ID: ${g.employee_id || 'EMPTY'}`)
  })
} else {
  console.log('Error:', error)
}

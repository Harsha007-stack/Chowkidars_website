import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

try {
  // Get all guards without employee_id
  const { data: guards, error: fetchError } = await supabase
    .from('guards')
    .select('id, full_name')
    .order('created_at', { ascending: true })

  if (fetchError) throw fetchError

  console.log(`Found ${guards.length} guards`)

  // Generate and assign employee IDs
  let count = 0
  for (let i = 0; i < guards.length; i++) {
    const guard = guards[i]
    const employeeId = String(i + 1).padStart(4, '0') // EMP0001, EMP0002, etc.
    
    const { error: updateError } = await supabase
      .from('guards')
      .update({ employee_id: employeeId })
      .eq('id', guard.id)

    if (updateError) {
      console.log(`✗ Error for ${guard.full_name}:`, updateError.message)
    } else {
      console.log(`✓ ${guard.full_name}: ${employeeId}`)
      count++
    }
  }

  console.log(`\n✓ Successfully assigned ${count} employee IDs`)

  // Verify
  const { data: verified } = await supabase
    .from('guards')
    .select('full_name, employee_id')
    .limit(5)

  console.log('\nVerification (first 5):')
  verified.forEach(g => {
    console.log(`- ${g.full_name}: ${g.employee_id}`)
  })

} catch (error) {
  console.error('Error:', error.message)
  process.exit(1)
}

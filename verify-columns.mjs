import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Get schema info
const { data, error } = await supabase
  .from('sites')
  .select()
  .limit(1)

if (error) {
  console.log('Error fetching from sites:', error)
} else {
  console.log('Sites table columns:', Object.keys(data[0] || {}))
}

// Try fetching with explicit columns
const { data: data2, error: error2 } = await supabase
  .from('sites')
  .select('id, site_name, igst_percent, is_out_of_state')
  .limit(1)

if (error2) {
  console.log('Error with IGST columns:', error2.message)
} else {
  console.log('IGST columns available:', Object.keys(data2[0] || {}))
}

import { createClient } from '@supabase/supabase-js'
import { calculateSalary } from '../lib/salary.ts'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

console.log('[v0] Initializing salary slips for June 2026...')

// Get all guards with their payroll config
const { data: guards } = await supabase
  .from('guards')
  .select('*')

if (!guards || guards.length === 0) {
  console.log('No guards found')
  process.exit(1)
}

console.log(`[v0] Found ${guards.length} guards`)

// Get attendance for June 2026
const { data: attendance } = await supabase
  .from('attendance')
  .select('guard_id, status')
  .gte('date', '2026-06-01')
  .lte('date', '2026-06-30')

// Build attendance map
const attendanceMap = new Map()
guards.forEach(g => attendanceMap.set(g.id, { present: 0, ncp: 0 }))

attendance?.forEach(a => {
  const current = attendanceMap.get(a.guard_id) || { present: 0, ncp: 0 }
  if (a.status === 'present') current.present++
  if (a.status === 'ncp') current.ncp++
  attendanceMap.set(a.guard_id, current)
})

// Create salary slip records for each guard
const month = '2026-06'
const daysInMonth = 30

for (const guard of guards) {
  const attendData = attendanceMap.get(guard.id) || { present: 0, ncp: 0 }
  const presentDays = attendData.present
  const ncpDays = attendData.ncp

  // Build payroll config with defaults
  const config = {
    basicPercent: guard.basic_percent ?? 50,
    daPercent: guard.da_percent ?? 10,
    daEnabled: guard.da_enabled !== false,
    hraPercent: guard.hra_percent ?? 20,
    hraEnabled: guard.hra_enabled !== false,
    ltaPercent: guard.lta_percent ?? 5,
    ltaEnabled: guard.lta_enabled !== false,
    specialAllowancePercent: guard.special_allowance_percent ?? 0,
    specialAllowanceEnabled: guard.special_allowance_enabled !== false,
    epfPercent: guard.epf_percent ?? 12,
    epfEnabled: guard.epf_enabled !== false,
    employerEpfPercent: guard.employer_epf_percent ?? 12,
    employerEpfEnabled: guard.employer_epf_enabled !== false,
    employerEpsPercent: guard.employer_eps_percent ?? 8.33,
    employerEpsEnabled: guard.employer_eps_enabled !== false,
  }

  // Calculate salary
  const salary = calculateSalary(guard.base_salary, presentDays, config, 0, 120, 0, daysInMonth)

  // Upsert salary slip
  const { error } = await supabase
    .from('salary_slips')
    .upsert({
      guard_id: guard.id,
      month: month,
      basic_pay: Math.round(salary.basic),
      hra: Math.round(salary.hra),
      vda: Math.round(salary.da),
      da: Math.round(salary.da),
      lta: Math.round(salary.lta),
      special_allowance: Math.round(salary.specialAllowance),
      earned_salary: Math.round(salary.earned),
      epf: Math.round(salary.epf),
      employer_epf: Math.round(salary.employerEpf),
      employer_eps: Math.round(salary.employerEps),
      net_salary_payable: Math.round(salary.earned - salary.epf),
      days_present: presentDays,
      days_absent: daysInMonth - presentDays - ncpDays,
      ncp_days: ncpDays,
    }, {
      onConflict: 'guard_id,month'
    })

  if (error) {
    console.error(`Error saving salary slip for ${guard.full_name}:`, error)
  } else {
    console.log(`[v0] Saved salary slip for ${guard.full_name} - Present: ${presentDays}, Earned: ${Math.round(salary.earned)}`)
  }
}

console.log('[v0] Salary slips initialization complete!')
EOF
node --env-file-if-exists=/vercel/share/.env.project scripts/init-salary-slips.mjs

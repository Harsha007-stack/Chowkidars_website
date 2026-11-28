import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Get first guard with full payroll config
const { data: guards } = await supabase
  .from('guards')
  .select('*')
  .limit(1)

if (guards.length === 0) {
  console.log('No guards')
  process.exit(1)
}

const guard = guards[0]

// Get attendance for June 2026
const { data: att } = await supabase
  .from('attendance')
  .select('status')
  .eq('guard_id', guard.id)
  .gte('date', '2026-06-01')
  .lte('date', '2026-06-30')

const presentDays = att.filter(a => a.status === 'present').length

console.log('Guard:', guard.full_name)
console.log('Base Salary:', guard.base_salary)
console.log('Present Days:', presentDays)

// Now import and use calculateSalary
import { calculateSalary } from './lib/salary.ts'

const config = {
  basicPercent: guard.basic_percent || 50,
  daPercent: guard.da_percent || 10,
  daEnabled: guard.da_enabled !== false,
  hraPercent: guard.hra_percent || 20,
  hraEnabled: guard.hra_enabled !== false,
  ltaPercent: guard.lta_percent || 5,
  ltaEnabled: guard.lta_enabled !== false,
  specialAllowancePercent: guard.special_allowance_percent || 0,
  specialAllowanceEnabled: guard.special_allowance_enabled !== false,
  bonusPercent: guard.bonus_percent || 0,
  bonusEnabled: guard.bonus_enabled !== false,
  epfPercent: guard.epf_percent || 12,
  epfEnabled: guard.epf_enabled !== false,
  esiPercent: guard.esi_percent || 0,
  esiEnabled: guard.esi_enabled !== false,
  edliPercent: guard.edli_percent || 0,
  edliEnabled: guard.edli_enabled !== false,
  ptAmount: guard.pt_amount || 0,
  ptEnabled: guard.pt_enabled !== false,
  otherDeduction: guard.other_deduction || 0,
  otherDeductionEnabled: guard.other_deduction_enabled !== false,
  employerEpfPercent: guard.employer_epf_percent || 12,
  employerEpfEnabled: guard.employer_epf_enabled !== false,
  employerEpsPercent: guard.employer_eps_percent || 8.33,
  employerEpsEnabled: guard.employer_eps_enabled !== false,
  employerEsiPercent: guard.employer_esi_percent || 0,
  employerEsiEnabled: guard.employer_esi_enabled !== false,
}

const salary = calculateSalary(guard.base_salary, presentDays, config, 0, 120, 0, 30)

console.log('\nSalary Object Keys:')
Object.keys(salary).forEach(key => {
  console.log(`  ${key}: ${salary[key]}`)
})

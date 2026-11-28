import * as XLSX from 'xlsx'
import { createClient } from '@supabase/supabase-js'
import { calculateSalary } from '@/lib/salary'

export async function generateESICContribution(month: string, year: string) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Format month as YYYY-MM
  const monthStr = `${year}-${month.padStart(2, '0')}`
  const monthStart = `${monthStr}-01`
  const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate()
  const monthEnd = `${monthStr}-${lastDay.toString().padStart(2, '0')}`

  // Get all guards with ESI information
  const { data: guards } = await supabase
    .from('guards')
    .select('*')
    .order('full_name')

  if (!guards || guards.length === 0) {
    throw new Error('No guards found')
  }

  // Get attendance for this month
  const { data: attendance } = await supabase
    .from('attendance')
    .select('guard_id, status')
    .gte('date', monthStart)
    .lte('date', monthEnd)

  // Build attendance map
  const attendanceMap = new Map<string, { present: number; ncp: number }>()
  guards.forEach(g => attendanceMap.set(g.id, { present: 0, ncp: 0 }))

  attendance?.forEach(a => {
    const current = attendanceMap.get(a.guard_id) || { present: 0, ncp: 0 }
    if (a.status === 'present') current.present++
    if (a.status === 'ncp') current.ncp++
    attendanceMap.set(a.guard_id, current)
  })

  // Create workbook
  const wb = XLSX.utils.book_new()
  const wsData: (string | number)[][] = []

  // Title
  wsData.push(['ESIC MONTHLY CONTRIBUTION REPORT'])
  wsData.push([])

  // Month info
  const monthDate = new Date(`${monthStr}-01`)
  const monthName = monthDate.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
  wsData.push([`Month: ${monthName}`])
  wsData.push([])

  // Headers
  const headers = [
    'IP Number',
    'IP Name',
    'No of Days for which wages paid/payable during the month',
    'Total Monthly Wages',
    'Reason Code for Zero Working Days',
    'Last Working Day',
  ]
  wsData.push(headers)

  // Data rows
  let totalWages = 0
  let totalDays = 0

  for (const guard of guards) {
    const attendData = attendanceMap.get(guard.id) || { present: 0, ncp: 0 }
    const daysPresent = attendData.present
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
      bonusPercent: guard.bonus_percent ?? 0,
      bonusEnabled: guard.bonus_enabled !== false,
      epfPercent: guard.epf_percent ?? 12,
      epfEnabled: guard.epf_enabled !== false,
      esiPercent: guard.esi_percent ?? 0,
      esiEnabled: guard.esi_enabled !== false,
      edliPercent: guard.edli_percent ?? 0,
      edliEnabled: guard.edli_enabled !== false,
      ptAmount: guard.pt_amount ?? 0,
      ptEnabled: guard.pt_enabled !== false,
      otherDeduction: guard.other_deduction ?? 0,
      otherDeductionEnabled: guard.other_deduction_enabled !== false,
      employerEpfPercent: guard.employer_epf_percent ?? 12,
      employerEpfEnabled: guard.employer_epf_enabled !== false,
      employerEpsPercent: guard.employer_eps_percent ?? 8.33,
      employerEpsEnabled: guard.employer_eps_enabled !== false,
      employerEsiPercent: guard.employer_esi_percent ?? 0,
      employerEsiEnabled: guard.employer_esi_enabled !== false,
    }

    // Calculate salary
    const salary = calculateSalary(
      guard.base_salary || 0,
      daysPresent,
      config,
      0,
      120,
      0,
      lastDay
    )

    // ESIC contribution details
    const ipNumber = guard.esi_number || '' // Will be empty until user adds it
    const ipName = guard.full_name || ''
    const daysForWages = daysPresent + ncpDays // Days for which wages paid (present + NCP)
    const totalMonthlyWages = Math.round(salary.earned) // Use earned salary (net payable)

    wsData.push([
      ipNumber,
      ipName,
      daysForWages,
      totalMonthlyWages,
      '', // Reason Code - blank
      '', // Last Working Day - blank
    ])

    totalWages += totalMonthlyWages
    totalDays += daysForWages
  }

  // Totals row
  wsData.push([])
  wsData.push([
    'TOTAL',
    '',
    totalDays,
    totalWages,
    '',
    '',
  ])

  // Create worksheet with formatting
  const ws = XLSX.utils.aoa_to_sheet(wsData)

  // Set column widths
  ws['!cols'] = [
    { wch: 15 }, // IP Number
    { wch: 25 }, // IP Name
    { wch: 20 }, // Days for wages
    { wch: 20 }, // Total Wages
    { wch: 25 }, // Reason Code
    { wch: 20 }, // Last Working Day
  ]

  // Add worksheet to workbook
  XLSX.utils.book_append_sheet(wb, ws, 'ESIC Contribution')

  // Generate filename
  const filename = `ESIC_Contribution_${monthStr}.xlsx`

  // Return workbook for download
  return { wb, filename }
}

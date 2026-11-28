import * as XLSX from 'xlsx'
import { createClient } from '@supabase/supabase-js'
import { calculateSalary } from '@/lib/salary'

export interface EPFECRRow {
  uan: string
  name: string
  gross_wages: number
  epf_wages: number
  eps_wages: number
  edli_wages: number
  epf_contribution: number
  eps_contribution: number
  diff_contribution: number
  ncp_days: number
  refund_advances: number
}

export async function generateEPFECR(month: string, year: string) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Format month as YYYY-MM
  const monthStr = `${year}-${month.padStart(2, '0')}`

  // Get all guards with payroll configuration
  const { data: guards } = await supabase
    .from('guards')
    .select('*')
    .order('full_name')

  if (!guards || guards.length === 0) {
    throw new Error('No guards found')
  }

  // Get attendance for this month
  const monthStart = `${monthStr}-01`
  const lastDay = new Date(parseInt(year), parseInt(month) - 1 + 1, 0).getDate()
  const monthEnd = `${monthStr}-${lastDay.toString().padStart(2, '0')}`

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

  // Generate salary data for all guards
  const salarySlips: any[] = []
  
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

    // Calculate salary using the same method as salary statements
    const salary = calculateSalary(
      guard.base_salary || 0,
      presentDays,
      config,
      0, // otHours
      120, // otRate
      0, // weeklyOffDays
      lastDay
    )

    salarySlips.push({
      guard_id: guard.id,
      guards: {
        full_name: guard.full_name,
        epf_uan: guard.epf_uan,
      },
      month: monthStr,
      basic_pay: salary.basic,
      vda: salary.da,
      da: salary.da,
      earned_salary: salary.earned,
      epf: salary.epf,
      employer_eps: salary.employerEps,
      employer_epf: salary.employerEpf,
      ncp_days: ncpDays,
    })
  }

  // Create workbook
  const wb = XLSX.utils.book_new()
  const wsData: (string | number | null)[][] = []

  // Title
  wsData.push(['CHOWKIDAR SECURITY SERVICES'])
  wsData.push(['EPF ELECTRONIC CHALLAN CUM RETURN (ECR)'])
  const monthDate = new Date(`${monthStr}-01`)
  const monthLabel = monthDate.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
  wsData.push([`Month: ${monthLabel}`])
  wsData.push([])

  // Headers
  wsData.push([
    'UAN',
    'NAME',
    'GROSS_WAGES',
    'EPF_WAGES',
    'EPS_WAGES',
    'EDLI_WAGES',
    'EPF_CONTRIBUTION_REMITTED',
    'EPS_CONTRIBUTION_REMITTED',
    'DIFF_EPF_EPS_CONTRIBUTION_REMITTED',
    'NCP_DAYS',
    'REFUND_OF_ADVANCES',
  ])

  // Data rows - use calculated salary data
  let totalGrossWages = 0
  let totalEPFWages = 0
  let totalEPSWages = 0
  let totalEDLIWages = 0
  let totalEPFContribution = 0
  let totalEPSContribution = 0
  let totalDiffContribution = 0
  let totalNCPDays = 0

  for (const slip of salarySlips) {
    // EPF Wages = Basic + VDA (Variable Dearness Allowance)
    const epfWages = Math.round((slip.basic_pay + slip.vda) || 0)
    
    // EPS Wages = Same as EPF Wages
    const epsWages = epfWages
    
    // EDLI Wages = Same as EPF Wages
    const edliWages = epfWages
    
    // Gross Wages = Earned Salary
    const grossWages = Math.round(slip.earned_salary || 0)
    
    // Use calculated EPF/EPS/Employer values
    const epfContributionRemitted = Math.round(slip.epf || 0)
    const epsContributionRemitted = Math.round(slip.employer_eps || 0)
    const diffContributionRemitted = Math.round(slip.employer_epf || 0)
    const ncpDays = slip.ncp_days || 0

    wsData.push([
      slip.guards.epf_uan || '',
      slip.guards.full_name || '',
      grossWages,
      epfWages,
      epsWages,
      edliWages,
      epfContributionRemitted,
      epsContributionRemitted,
      diffContributionRemitted,
      ncpDays,
      0, // Refund of advances
    ])

    totalGrossWages += grossWages
    totalEPFWages += epfWages
    totalEPSWages += epsWages
    totalEDLIWages += edliWages
    totalEPFContribution += epfContributionRemitted
    totalEPSContribution += epsContributionRemitted
    totalDiffContribution += diffContributionRemitted
    totalNCPDays += ncpDays
  }

  // Totals row
  wsData.push([
    'TOTAL',
    '',
    totalGrossWages,
    totalEPFWages,
    totalEPSWages,
    totalEDLIWages,
    totalEPFContribution,
    totalEPSContribution,
    totalDiffContribution,
    totalNCPDays,
    0,
  ])

  // Create sheet
  const ws = XLSX.utils.aoa_to_sheet(wsData)

  // Set column widths
  ws['!cols'] = [
    { wch: 15 }, // UAN
    { wch: 20 }, // NAME
    { wch: 14 }, // GROSS_WAGES
    { wch: 12 }, // EPF_WAGES
    { wch: 12 }, // EPS_WAGES
    { wch: 12 }, // EDLI_WAGES
    { wch: 18 }, // EPF_CONTRIBUTION_REMITTED
    { wch: 18 }, // EPS_CONTRIBUTION_REMITTED
    { wch: 22 }, // DIFF_EPF_EPS_CONTRIBUTION_REMITTED
    { wch: 10 }, // NCP_DAYS
    { wch: 16 }, // REFUND_OF_ADVANCES
  ]

  // Add formatting for numbers
  const formatNumber = (row: number) => {
    for (let col = 2; col <= 10; col++) {
      const cellRef = XLSX.utils.encode_col(col) + row
      if (ws[cellRef]) {
        ws[cellRef].z = '#,##0'
      }
    }
  }

  // Format header row
  for (let col = 0; col < 11; col++) {
    const cellRef = XLSX.utils.encode_col(col) + '5'
    if (ws[cellRef]) {
      ws[cellRef].s = {
        font: { bold: true },
        fill: { fgColor: { rgb: 'CCCCCC' } },
        alignment: { horizontal: 'center', vertical: 'center' },
      }
    }
  }

  // Format data rows for numbers
  for (let row = 6; row < wsData.length; row++) {
    formatNumber(row)
  }

  XLSX.utils.book_append_sheet(wb, ws, 'EPF ECR')

  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
}

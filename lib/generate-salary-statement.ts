import * as XLSX from 'xlsx'
import { GuardDetail } from '@/app/admin/guard-detail-actions'
import { calculateSalary, formatINR } from '@/lib/salary'
import { createClient } from '@supabase/supabase-js'

export interface SalaryStatementGuard {
  sl: number
  employee_id: string
  employee_name: string
  designation: string
  uan_no: string
  esi_no: string
  bank_account: string
  days_worked: number
  basic: number
  hra: number
  vda: number
  special_allowance: number
  gross_salary: number
  epf_employee: number
  esi_employee: number
  other_deduction: number
  net_salary: number
}

export async function generateSalaryStatement(month: string) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Get all guards with their salary data and site information for the month
  const { data: guards, error } = await supabase
    .from('guards')
    .select('*, sites(site_name, id)')
    .order('full_name')

  if (error || !guards) {
    throw new Error(`Failed to fetch guards: ${error?.message}`)
  }

  // Create workbook
  const wb = XLSX.utils.book_new()
  const wsData: (string | number)[][] = []

  // Title
  wsData.push(['CHOWKIDAR SECURITY SERVICES – MONTHLY SALARY STATEMENT'])
  wsData.push([])

  // Month info
  const monthDate = new Date(`${month}-01`)
  const monthName = monthDate.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
  wsData.push([`Month: ${monthName}`])
  wsData.push([])

  // Headers
  const headers = [
    'Sl. No.',
    'Employee ID',
    'Employee Name',
    'Designation',
    'Site Name',
    'UAN No.',
    'ESI No.',
    'Bank A/C No.',
    'Days Worked',
    'OT Hours',
    'OT Rate (₹)',
    'OT Amount (₹)',
    'Basic (₹)',
    'DA (₹)',
    'HRA (₹)',
    'LTA (₹)',
    'Special Allowance (₹)',
    'Bonus (₹)',
    'Other Allowance (₹)',
    'Gross Salary (₹)',
    'EPF Employee (₹)',
    'ESI Employee (₹)',
    'Other Deduction (₹)',
    'Net Salary (₹)',
    'Signature'
  ]
  wsData.push(headers)

  let totalGross = 0
  let totalEpf = 0
  let totalEsi = 0
  let totalNet = 0
  let totalOtAmount = 0

  // Parse month to get year and month number
  const [year, monthNum] = month.split('-')
  const daysInMonth = new Date(parseInt(year), parseInt(monthNum), 0).getDate()
  
  // Get attendance data
  const startDate = `${year}-${String(monthNum).padStart(2, "0")}-01`
  const endDate = `${year}-${String(monthNum).padStart(2, "0")}-${daysInMonth}`
  
  const { data: attendance } = await supabase
    .from("attendance")
    .select("guard_id, status, date")
    .gte("date", startDate)
    .lte("date", endDate)

  // OT is maintained per guard/site assignment in site_employees.
  const { data: siteEmployees, error: siteEmployeesError } = await supabase
    .from("site_employees")
    .select("guard_id, site_id, ot_hours, ot_rate")

  if (siteEmployeesError) {
    throw new Error(`Failed to fetch OT data: ${siteEmployeesError.message}`)
  }

  // Guard data rows
  guards.forEach((guard, index) => {
    const baseSalary = guard.base_salary || 0
    
    // Calculate actual present days from attendance records
    const guardAttendance = (attendance || []).filter((a) => a.guard_id === guard.id)
    const presentDays = guardAttendance.filter((a) => a.status === "present").length
    const halfDays = guardAttendance.filter((a) => a.status === "half_day").length
    const weeklyOffDays = guardAttendance.filter((a) => a.status === "wo").length
    
    // WO (Weekly Off) counts as present days
    const effectivePresentDays = presentDays + weeklyOffDays + (halfDays * 0.5)
    
    const siteId = (guard as { site_id?: string | null }).site_id ?? null
    const employeeData = (siteEmployees || []).find(
      (employee) => employee.guard_id === guard.id && employee.site_id === siteId,
    )
    const otHours = Math.max(0, Number(employeeData?.ot_hours) || 0)
    const otRate = Math.max(0, Number(employeeData?.ot_rate) || 0)
    const otAmount = Math.round(otHours * otRate)

    // Calculate salary breakdown with WO days. OT is added as a separate earning
    // so statutory deductions remain based on the configured salary.
    const salary = calculateSalary(
      baseSalary, 
      effectivePresentDays, 
      {
        basicPercent: guard.basic_percent || 50,
        daPercent: guard.da_percent || 0,
        daEnabled: guard.da_enabled ?? true,
        hraPercent: guard.hra_percent || 40,
        hraEnabled: guard.hra_enabled ?? true,
        ltaPercent: guard.lta_percent || 0,
        ltaEnabled: guard.lta_enabled ?? false,
        specialAllowancePercent: guard.special_allowance_percent || 0,
        specialAllowanceEnabled: guard.special_allowance_enabled ?? false,
        bonusPercent: guard.bonus_percent || 0,
        bonusEnabled: guard.bonus_enabled ?? false,
        epfPercent: guard.epf_percent || 12,
        epfEnabled: guard.epf_enabled ?? true,
        esiPercent: guard.esi_percent || 0.75,
        esiEnabled: guard.esi_enabled ?? true,
        edliPercent: guard.edli_percent || 1,
        edliEnabled: guard.edli_enabled ?? true,
        ptAmount: guard.pt_amount || 200,
        ptEnabled: guard.pt_enabled ?? true,
        otherDeduction: guard.other_deduction || 0,
        otherDeductionEnabled: guard.other_deduction_enabled ?? false,
        employerEpfPercent: guard.employer_epf_percent || 3.67,
        employerEpfEnabled: guard.employer_epf_enabled ?? true,
        employerEpsPercent: guard.employer_eps_percent || 8.33,
        employerEpsEnabled: guard.employer_eps_enabled ?? true,
        employerEsiPercent: guard.employer_esi_percent || 3.25,
        employerEsiEnabled: guard.employer_esi_enabled ?? true,
      },
      0, // otHours
      otHours,
      otRate,
      weeklyOffDays,
    )

    const netSalaryWithOt = Math.round(salary.finalSalary + otAmount)

    // Get site name from the joined sites object - handle both object and array formats
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const siteData = (guard as any).sites
    const siteName = siteData?.site_name || ''
    const designation = (guard as any).designation || 'Security Guard'
    
    const row = [
      index + 1,
      guard.employee_id_number || '', // Employee ID from the guards table
      guard.full_name,
      designation,
      siteName,
      guard.epf_uan || '',
      guard.esi_number || '',
      guard.bank_account_number || '',
      Math.round(effectivePresentDays * 10) / 10, // Show actual days worked (with .5 for half days)
      otHours > 0 ? otHours : '',
      otRate,
      otAmount > 0 ? otAmount : '',
      Math.round(salary.basic),
      Math.round(salary.da), // Add DA
      Math.round(salary.hra),
      Math.round(salary.lta), // Add LTA
      Math.round(salary.specialAllowance),
      Math.round(salary.bonus), // Add Bonus
      Math.round(salary.otherAllowance), // Add Other Allowance
      Math.round(salary.earned),
      Math.round(salary.epf),
      Math.round(salary.esi),
      Math.round(salary.otherDeduction),
      netSalaryWithOt,
      '' // Signature
    ]

    wsData.push(row)
    totalGross += salary.earned
    totalEpf += salary.epf
    totalEsi += salary.esi
    totalNet += netSalaryWithOt
    totalOtAmount += otAmount
  })

  // Totals section
  wsData.push([])
  wsData.push(['Total Gross Salary', '', '', '', '', '', '', '', '', '', '', '', Math.round(totalGross)])
  wsData.push(['Total EPF', '', '', '', '', '', '', '', '', '', '', '', Math.round(totalEpf)])
  wsData.push(['Total ESI', '', '', '', '', '', '', '', '', '', '', '', Math.round(totalEsi)])
  wsData.push(['Total OT Amount', '', '', '', '', '', '', '', '', '', '', '', '', Math.round(totalOtAmount)])
  wsData.push(['Total Net Salary Paid (including OT)', '', '', '', '', '', '', '', '', '', '', '', Math.round(totalNet)])

  // Create worksheet
  const ws = XLSX.utils.aoa_to_sheet(wsData)

  // Set column widths
  const colWidths = [
    { wch: 8 },   // Sl. No.
    { wch: 14 },  // Employee ID
    { wch: 22 },  // Employee Name
    { wch: 18 },  // Designation
    { wch: 18 },  // Site Name
    { wch: 16 },  // UAN No.
    { wch: 14 },  // ESI No.
    { wch: 18 },  // Bank A/C No.
    { wch: 12 },  // Days Worked
    { wch: 10 },  // OT Hours
    { wch: 12 },  // OT Rate
    { wch: 14 },  // OT Amount
    { wch: 12 },  // Basic
    { wch: 10 },  // DA
    { wch: 10 },  // HRA
    { wch: 10 },  // LTA
    { wch: 16 },  // Special Allowance
    { wch: 10 },  // Bonus
    { wch: 16 },  // Other Allowance
    { wch: 15 },  // Gross Salary
    { wch: 16 },  // EPF Employee
    { wch: 15 },  // ESI Employee
    { wch: 16 },  // Other Deduction
    { wch: 13 },  // Net Salary
    { wch: 13 },  // Signature
  ]
  ws['!cols'] = colWidths

  XLSX.utils.book_append_sheet(wb, ws, 'Salary Statement')

  // Generate filename
  const [filenameYear, filenameMonth] = month.split('-')
  const monthDate2 = new Date(parseInt(filenameYear), parseInt(filenameMonth) - 1)
  const monthName2 = monthDate2.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
  const filename = `Chowkidar_Salary_Statement_${monthName2.replace(' ', '_')}.xlsx`

  // Write file
  XLSX.writeFile(wb, filename)
}

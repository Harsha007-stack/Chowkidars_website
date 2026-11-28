import { requireAdminApi } from '@/lib/api-auth'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { calculateSalary } from '@/lib/salary'
import * as XLSX from 'xlsx'

export async function POST(req: NextRequest) {
  const denied = await requireAdminApi(req, { reports: true })
  if (denied) return denied

  try {
    const { month } = await req.json()

    if (!month) {
      return NextResponse.json({ error: 'Month is required (YYYY-MM format)' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Get all guards with site information
    const { data: guards, error } = await supabase
      .from('guards')
      .select('*, sites(site_name, id)')
      .order('full_name')

    if (error || !guards) {
      return NextResponse.json({ error: `Failed to fetch guards: ${error?.message}` }, { status: 500 })
    }

    // OT hours/rate are maintained per guard/site assignment in site_employees
    const { data: siteEmployees, error: siteEmployeesError } = await supabase
      .from('site_employees')
      .select('guard_id, site_id, ot_hours, ot_rate, amount')

    if (siteEmployeesError) {
      return NextResponse.json({ error: `Failed to fetch OT data: ${siteEmployeesError.message}` }, { status: 500 })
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
      'WO (Weekly Off)',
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
      'Employer EPF (₹)',
      'Employer EPS (₹)',
      'Employer ESI (₹)',
      'Labour Welfare Fund (₹)',
      'Total Employer Contribution (₹)',
      'Net Salary + Employer Contribution (₹)',
      'Signature'
    ]
    wsData.push(headers)

    let totalGross = 0
    let totalEpf = 0
    let totalEsi = 0
    let totalNet = 0
    let totalOtAmount = 0
    let totalEmployerEpf = 0
    let totalEmployerEps = 0
    let totalEmployerEsi = 0
    let totalEmployerContribution = 0
    let totalCostToCompany = 0

    // Parse month and get attendance data
    const [year, monthNum] = month.split('-')
    const daysInMonth = new Date(parseInt(year), parseInt(monthNum), 0).getDate()
    const startDate = `${year}-${String(monthNum).padStart(2, '0')}-01`
    const endDate = `${year}-${String(monthNum).padStart(2, '0')}-${daysInMonth}`

    const { data: attendance } = await supabase
      .from('attendance')
      .select('guard_id, status, date')
      .gte('date', startDate)
      .lte('date', endDate)

    // Guard data rows
    guards.forEach((guard, index) => {
      const baseSalary = guard.base_salary || 0
      
      // Calculate actual present days from attendance records
      const guardAttendance = (attendance || []).filter((a) => a.guard_id === guard.id)
      const presentDays = guardAttendance.filter((a) => a.status === 'present').length
      const halfDays = guardAttendance.filter((a) => a.status === 'half_day').length
      const woDays = guardAttendance.filter((a) => a.status === 'wo').length
      
      // WO counts as present days
      const effectivePresentDays = presentDays + woDays + (halfDays * 0.5)

      // OT from site_employees for this guard/site
      const guardSiteId = (guard as any).site_id ?? null
      const employeeOt = (siteEmployees || []).find(
        (e) => e.guard_id === guard.id && e.site_id === guardSiteId
      )
      const otHours = Math.max(0, Number(employeeOt?.ot_hours) || 0)
      const otRate = Math.max(0, Number(employeeOt?.ot_rate) || 0)
      // Prefer the stored amount column; fall back to hours × rate
      const storedOtAmount = Math.max(0, Number(employeeOt?.amount) || 0)
      const otAmount = storedOtAmount > 0 ? Math.round(storedOtAmount) : Math.round(otHours * otRate)

      const salary = calculateSalary(baseSalary, effectivePresentDays, {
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
      }, 0, 120, 0, daysInMonth)

      // Get site name and designation
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const siteData = (guard as any).sites
      const siteName = siteData?.site_name || ''
      const designation = (guard as any).designation || 'Security Guard'

      const netSalaryWithOt = Math.round(salary.finalSalary)
      const costToCompany = Math.round(netSalaryWithOt + salary.totalEmployerContribution)
      const row = [
        index + 1,
        guard.employee_id_number || '',
        guard.full_name,
        designation,
        siteName,
        guard.epf_uan || '',
        guard.esi_number || '',
        guard.bank_account_number || '',
        Math.round(effectivePresentDays * 10) / 10,
        woDays,
        otHours > 0 ? otHours : '',
        otRate,
        otAmount > 0 ? otAmount : '',
        Math.round(salary.basic),
        Math.round(salary.da),
        Math.round(salary.hra),
        Math.round(salary.lta),
        Math.round(salary.specialAllowance),
        Math.round(salary.bonus),
        Math.round(salary.otherAllowance),
        Math.round(salary.earned),
        Math.round(salary.epf),
        Math.round(salary.esi),
        Math.round(salary.otherDeduction),
        netSalaryWithOt,
        Math.round(salary.employerEpf),
        Math.round(salary.employerEps),
        Math.round(salary.employerEsi),
        0, // Labour Welfare Fund
        Math.round(salary.totalEmployerContribution),
        costToCompany,
        ''
      ]

      wsData.push(row)
      totalGross += salary.earned
      totalEpf += salary.epf
      totalEsi += salary.esi
      totalNet += netSalaryWithOt
      totalOtAmount += otAmount
      totalEmployerEpf += salary.employerEpf
      totalEmployerEps += salary.employerEps
      totalEmployerEsi += salary.employerEsi
      totalEmployerContribution += salary.totalEmployerContribution
      totalCostToCompany += costToCompany
    })

    // Totals — build rows by column index to stay aligned with the header
    const TOTAL_COLS = headers.length
    const buildTotalRow = (label: string, entries: [number, string | number][]) => {
      const r: (string | number)[] = new Array(TOTAL_COLS).fill('')
      r[0] = label
      for (const [idx, val] of entries) r[idx] = val
      return r
    }
    const COL = {
      otAmount: 12,
      gross: 20,
      epf: 21,
      esi: 22,
      net: 24,
      employerEpf: 25,
      employerEps: 26,
      employerEsi: 27,
      lwf: 28,
      employerTotal: 29,
      costToCompany: 30,
    }

    wsData.push([])
    wsData.push(buildTotalRow('Total Gross Salary', [[COL.gross, Math.round(totalGross)]]))
    wsData.push(buildTotalRow('Total EPF Deduction', [[COL.epf, Math.round(totalEpf)]]))
    wsData.push(buildTotalRow('Total ESI Deduction', [[COL.esi, Math.round(totalEsi)]]))
    wsData.push(buildTotalRow('Total OT Amount', [[COL.otAmount, Math.round(totalOtAmount)]]))
    wsData.push(buildTotalRow('Total Net Salary Paid (including OT)', [[COL.net, Math.round(totalNet)]]))
    wsData.push(buildTotalRow('Total Cost to Company', [[COL.costToCompany, Math.round(totalCostToCompany)]]))
    wsData.push([])
    wsData.push(
      buildTotalRow('EMPLOYER CONTRIBUTIONS TOTALS', [
        [COL.employerEpf, Math.round(totalEmployerEpf)],
        [COL.employerEps, Math.round(totalEmployerEps)],
        [COL.employerEsi, Math.round(totalEmployerEsi)],
        [COL.lwf, 0],
        [COL.employerTotal, Math.round(totalEmployerContribution)],
      ])
    )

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
      { wch: 16 },  // WO (Weekly Off)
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
      { wch: 16 },  // Employer EPF
      { wch: 16 },  // Employer EPS
      { wch: 16 },  // Employer ESI
      { wch: 18 },  // Labour Welfare Fund
      { wch: 24 },  // Total Employer Contribution
      { wch: 28 },  // Net Salary + Employer Contribution
      { wch: 10 },  // Signature
    ]
    ws['!cols'] = colWidths

    XLSX.utils.book_append_sheet(wb, ws, 'Salary Statement')

    // Generate Excel buffer
    const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' })

    // Create filename
    const filename = `Chowkidar_Salary_Statement_${monthName.replace(' ', '_')}.xlsx`

    return new NextResponse(buffer, {
      headers: {
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      }
    })
  } catch (error: any) {
    console.error('[v0] Salary statement error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

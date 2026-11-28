import * as XLSX from 'xlsx'
import { createClient } from '@supabase/supabase-js'
import { formatINR } from '@/lib/salary'

export interface SiteInvoiceStatementRow {
  sl: number
  site_name: string
  guard_name: string
  designation: string
  present_days: number
  half_days: number
  total_days: number
  monthly_salary: number
  daily_salary: number
  payable_salary: number
  ot_hours: number
  ot_rate: number
  ot_amount: number
  weekly_off_days: number
  weekly_off_amount: number
  amount: number
}

export async function generateSiteInvoiceStatement(month: string, siteId?: string) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const [year, monthNum] = month.split('-')
  const daysInMonth = new Date(parseInt(year), parseInt(monthNum), 0).getDate()

  // Get attendance data for the month
  const startDate = `${year}-${String(monthNum).padStart(2, '0')}-01`
  const endDate = `${year}-${String(monthNum).padStart(2, '0')}-${daysInMonth}`

  const { data: attendance } = await supabase
    .from('attendance')
    .select('guard_id, status, date')
    .gte('date', startDate)
    .lte('date', endDate)

  // Get all site assignments (or filter by siteId if provided)
  let query = supabase
    .from('site_guards')
    .select('guard_id, site_id')

  if (siteId) {
    query = query.eq('site_id', siteId)
  }

  const { data: siteGuards } = await query

  // Get all guards
  const { data: guards } = await supabase
    .from('guards')
    .select('*')
    .order('full_name')

  // Get all sites
  const { data: sites } = await supabase
    .from('sites')
    .select('id, site_name')

  // Get site employees data (for OT, weekly off)
  const { data: siteEmployees } = await supabase
    .from('site_employees')
    .select('guard_id, site_id, ot_hours, ot_rate, weekly_off, number_of_days_worked, actual_days_worked')

  if (!guards || !sites || !siteGuards) {
    throw new Error('Failed to fetch required data')
  }

  // Create workbook
  const wb = XLSX.utils.book_new()
  const wsData: (string | number | null)[][] = []

  // Title
  wsData.push(['CHOWKIDAR SECURITY SERVICES – MONTHLY SITE INVOICE STATEMENT'])
  wsData.push([])

  // Month info
  const monthDate = new Date(`${year}-${monthNum}-01`)
  const monthName = monthDate.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
  wsData.push([`Month: ${monthName}`])
  wsData.push([])

  // Headers
  const headers = [
    'Sl. No.',
    'Site Name',
    'Guard Name',
    'Designation',
    'Present Days',
    'Half Days',
    'Total Days',
    'Monthly Salary (₹)',
    'Daily Salary (₹)',
    'Payable Salary (₹)',
    'OT Hours',
    'OT Rate (₹)',
    'OT Amount (₹)',
    'Weekly Off Days',
    'Weekly Off Amount (₹)',
    'Total Amount (₹)',
  ]
  wsData.push(headers)

  let slNo = 0
  let totalPayableAmount = 0
  let totalOtAmount = 0
  let totalWeeklyOffAmount = 0
  let totalAmount = 0

  // Process each guard assigned to sites
  const processedGuards = new Set<string>()

  siteGuards?.forEach((sg) => {
    const guard = guards.find((g) => g.id === sg.guard_id)
    const site = sites.find((s) => s.id === sg.site_id)
    const employeeData = siteEmployees?.find((se) => se.guard_id === sg.guard_id && se.site_id === sg.site_id)

    if (guard && site) {
      const key = `${guard.id}-${site.id}`
      if (processedGuards.has(key)) return
      processedGuards.add(key)

      const guardAttendance = (attendance || []).filter((a) => a.guard_id === guard.id)
      const presentDays = guardAttendance.filter((a) => a.status === 'present').length
      const halfDays = guardAttendance.filter((a) => a.status === 'half_day').length
      const woDays = guardAttendance.filter((a) => a.status === 'wo').length
      // WO counts as present days
      const totalDays = presentDays + woDays + (halfDays * 0.5)

      const monthlySalary = guard.base_salary || 0
      const dailySalary = monthlySalary / daysInMonth
      const payableSalary = Math.round(dailySalary * (presentDays + woDays) + (dailySalary * 0.5 * halfDays))

      // OT and Weekly off data
      const otHours = Math.max(0, Number(employeeData?.ot_hours) || 0)
      const otRate = Math.max(0, Number(employeeData?.ot_rate) || 0)
      const otAmount = Math.round(otHours * otRate)

      const weeklyOffDays = employeeData?.weekly_off ? Number(employeeData.weekly_off) : 0
      const weeklyOffAmount = Math.round(weeklyOffDays * dailySalary)

      const totalAmountForGuard = payableSalary + otAmount + weeklyOffAmount

      slNo++
      const row = [
        slNo,
        site.site_name,
        guard.full_name,
        guard.designation || 'Security Guard',
        presentDays,
        halfDays > 0 ? halfDays : '',
        presentDays + (halfDays > 0 ? 0.5 : 0),
        Math.round(monthlySalary),
        Math.round(dailySalary),
        payableSalary,
        otHours > 0 ? otHours : '',
        otRate,
        otAmount > 0 ? otAmount : '',
        weeklyOffDays > 0 ? weeklyOffDays : '',
        weeklyOffAmount > 0 ? weeklyOffAmount : '',
        totalAmountForGuard,
      ]

      wsData.push(row)
      totalPayableAmount += payableSalary
      totalOtAmount += otAmount
      totalWeeklyOffAmount += weeklyOffAmount
      totalAmount += totalAmountForGuard
    }
  })

  // Totals section
  wsData.push([])
  wsData.push(['TOTALS', '', '', '', '', '', '', '', '', Math.round(totalPayableAmount), '', '', Math.round(totalOtAmount), '', '', Math.round(totalAmount)])

  // Create worksheet
  const ws = XLSX.utils.aoa_to_sheet(wsData)

  // Set column widths
  const colWidths = [
    { wch: 8 },    // Sl. No.
    { wch: 20 },   // Site Name
    { wch: 22 },   // Guard Name
    { wch: 18 },   // Designation
    { wch: 12 },   // Present Days
    { wch: 12 },   // Half Days
    { wch: 12 },   // Total Days
    { wch: 16 },   // Monthly Salary
    { wch: 14 },   // Daily Salary
    { wch: 16 },   // Payable Salary
    { wch: 10 },   // OT Hours
    { wch: 12 },   // OT Rate
    { wch: 14 },   // OT Amount
    { wch: 14 },   // Weekly Off Days
    { wch: 18 },   // Weekly Off Amount
    { wch: 16 },   // Total Amount
  ]
  ws['!cols'] = colWidths

  XLSX.utils.book_append_sheet(wb, ws, 'Invoice Statement')

  // Generate filename
  const monthDate2 = new Date(parseInt(year), parseInt(monthNum) - 1)
  const monthName2 = monthDate2.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
  const filename = `Chowkidar_Site_Invoice_Statement_${monthName2.replace(' ', '_')}.xlsx`

  // Write file
  XLSX.writeFile(wb, filename)
}

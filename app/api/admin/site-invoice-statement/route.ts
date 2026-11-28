import { requireAdminApi } from '@/lib/api-auth'
import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi(request, { reports: true })
  if (denied) return denied

  try {
    const { month } = await request.json()

    if (!month || !month.match(/^\d{4}-\d{2}$/)) {
      return NextResponse.json({ error: 'Invalid month format. Use YYYY-MM' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const [year, monthNum] = month.split('-')
    const yearInt = parseInt(year)
    const monthInt = parseInt(monthNum)
    const daysInMonth = new Date(yearInt, monthInt, 0).getDate()

    console.log('[v0] Building invoice statement for month:', monthInt, 'year:', yearInt)

    const startDate = `${year}-${String(monthNum).padStart(2, '0')}-01`
    const endDate = `${year}-${String(monthNum).padStart(2, '0')}-${daysInMonth}`

    // Fetch everything needed to replicate the exact site invoice calculation
    const [sitesRes, guardsRes, attendanceRes, siteEmployeesRes] = await Promise.all([
      supabase
        .from('sites')
        .select('id, site_name, client_gstin, cgst_percent, sgst_percent, apply_gst')
        .order('site_name'),
      supabase
        .from('guards')
        .select('id, full_name, monthly_rate, weekly_off_days, shift_start, site_id'),
      supabase
        .from('attendance')
        .select('guard_id, status, date')
        .gte('date', startDate)
        .lte('date', endDate),
      supabase
        .from('site_employees')
        .select('guard_id, site_id, ot_hours, ot_rate, weekly_off, amount'),
    ])

    const sites = sitesRes.data || []
    const guards = guardsRes.data || []
    const attendance = attendanceRes.data || []
    const siteEmployees = siteEmployeesRes.data || []

    console.log('[v0] Sites:', sites.length, 'Guards:', guards.length)

    // Create workbook
    const wb = XLSX.utils.book_new()
    const wsData: (string | number | null)[][] = []

    // Title
    const monthDate = new Date(yearInt, monthInt - 1)
    const monthName = monthDate.toLocaleString('en-IN', { month: 'long', year: 'numeric' }).toUpperCase()
    wsData.push([`MONTHLY INVOICE DETAILS FOR THE MONTH OF ${monthName}`])
    wsData.push([])

    // Headers
    const headers = [
      'SL NO',
      'INVOICE N',
      'SITE NAME',
      'GSTIN NO',
      'NO. of Employees',
      'Base Amount',
      'OT Amount',
      'Total',
      'CGST',
      'SGST',
      'IGST',
      'Grand Total',
    ]
    wsData.push(headers)

    let slNo = 0
    let grandTotalBase = 0
    let grandTotalOt = 0
    let grandTotalAmount = 0
    let grandTotalCGST = 0
    let grandTotalSGST = 0
    let grandTotalGrand = 0
    let grandTotalEmployees = 0

    // Process each site - replicate the exact site invoice PDF calculation
    sites.forEach((site) => {
      // Guards assigned to this site
      const siteGuards = guards.filter((g) => g.site_id === site.id)
      if (siteGuards.length === 0) return

      let totalCompanyRateAmount = 0 // sum of per-employee amounts (monthly_rate based, no OT)
      let totalOtAmount = 0

      siteGuards.forEach((guard) => {
        const guardAttendance = attendance.filter((a) => a.guard_id === guard.id)
        const presentDays = guardAttendance.filter((a) => a.status === 'present').length

        // Saved OT/weekly-off data from site_employees, matching the invoice route
        const savedData = siteEmployees.find(
          (s) => s.guard_id === guard.id && s.site_id === site.id
        )

        const weeklyOffDays =
          savedData?.weekly_off != null
            ? Number(savedData.weekly_off)
            : guard.weekly_off_days || 0

        // amount = (monthly_rate / daysInMonth) * (weeklyOff + presentDays)
        const dailyRate = (guard.monthly_rate || 0) / daysInMonth
        const totalDaysForCalculation = weeklyOffDays + presentDays
        const amountForThisEmployee = Math.round(dailyRate * totalDaysForCalculation)
        totalCompanyRateAmount += amountForThisEmployee

        const otHours = Math.max(0, Number(savedData?.ot_hours) || 0)
        const otRate = Math.max(0, Number(savedData?.ot_rate) || 0)
        // Prefer the stored amount column; fall back to hours × rate
        const storedOtAmount = Math.max(0, Number(savedData?.amount) || 0)
        totalOtAmount += storedOtAmount > 0 ? Math.round(storedOtAmount) : Math.round(otHours * otRate)
      })

      // GST — apply only when apply_gst is not false, exactly like the invoice
      const cgstPercent = site.cgst_percent ?? 9
      const sgstPercent = site.sgst_percent ?? 9
      const applyGst = site.apply_gst !== false
      const cgst = applyGst ? Math.round(totalCompanyRateAmount * (cgstPercent / 100)) : 0
      const sgst = applyGst ? Math.round(totalCompanyRateAmount * (sgstPercent / 100)) : 0

      // Match the invoice: Total row includes OT, Grand Total uses company rate + GST
      const totalRow = Math.round(totalCompanyRateAmount) + totalOtAmount
      const grandTotal = totalCompanyRateAmount + cgst + sgst

      const numberOfEmployees = siteGuards.length

      // Invoice number matches invoice route: first 3 letters of site + month
      const prefix = site.site_name.substring(0, 3).toUpperCase().replace(/[^A-Z]/g, '')
      const invoiceNumber = prefix ? `${prefix}${monthInt}` : `INV${monthInt}`

      const baseAmount = Math.round(totalCompanyRateAmount)

      slNo++
      wsData.push([
        slNo,
        invoiceNumber,
        site.site_name,
        site.client_gstin || '',
        numberOfEmployees,
        baseAmount,
        totalOtAmount,
        totalRow,
        cgst,
        sgst,
        0,
        Math.round(grandTotal),
      ])

      grandTotalBase += baseAmount
      grandTotalOt += totalOtAmount
      grandTotalAmount += totalRow
      grandTotalCGST += cgst
      grandTotalSGST += sgst
      grandTotalGrand += Math.round(grandTotal)
      grandTotalEmployees += numberOfEmployees
    })

    // Totals section
    if (slNo === 0) {
      wsData.push(['', '', 'No site data found for this month', '', '', '', '', '', '', '', '', ''])
    } else {
      wsData.push([])
      wsData.push([
        '',
        '',
        'Total',
        '',
        grandTotalEmployees,
        grandTotalBase,
        grandTotalOt,
        grandTotalAmount,
        grandTotalCGST,
        grandTotalSGST,
        0,
        grandTotalGrand,
      ])
    }

    // Create worksheet
    const ws = XLSX.utils.aoa_to_sheet(wsData)

    ws['!cols'] = [
      { wch: 8 },
      { wch: 12 },
      { wch: 20 },
      { wch: 15 },
      { wch: 15 },
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 14 },
    ]

    XLSX.utils.book_append_sheet(wb, ws, 'Invoice Statement')

    const monthStr = monthDate.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
    const filename = `Chowkidar_Site_Invoice_Statement_${monthStr.replace(' ', '_')}.xlsx`

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (error: any) {
    console.error('[v0] Error generating site invoice statement:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to generate site invoice statement' },
      { status: 500 }
    )
  }
}

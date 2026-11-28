import { requireAdminApi } from '@/lib/api-auth'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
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

    // Get all guards (with their site name)
    const { data: guards, error } = await supabase
      .from('guards')
      .select('id, full_name, designation, weekly_off_days, site_id, sites:site_id ( site_name )')
      .order('full_name')

    if (error || !guards) {
      return NextResponse.json({ error: `Failed to fetch guards: ${error?.message}` }, { status: 500 })
    }

    // Parse month range
    const [year, monthNum] = month.split('-')
    const yearInt = parseInt(year)
    const monthInt = parseInt(monthNum)
    const daysInMonth = new Date(yearInt, monthInt, 0).getDate()
    const startDate = `${year}-${String(monthNum).padStart(2, '0')}-01`
    const endDate = `${year}-${String(monthNum).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`

    // Get attendance for the month
    const { data: attendance } = await supabase
      .from('attendance')
      .select('guard_id, status, date')
      .gte('date', startDate)
      .lte('date', endDate)

    // Build a lookup: guard_id -> { day -> status }
    const attMap = new Map<string, Map<number, string>>()
    for (const a of attendance || []) {
      const day = parseInt(String(a.date).slice(8, 10))
      if (!attMap.has(a.guard_id)) attMap.set(a.guard_id, new Map())
      // present takes priority if there are duplicate records
      const existing = attMap.get(a.guard_id)!.get(day)
      if (existing !== 'present') {
        attMap.get(a.guard_id)!.set(day, a.status)
      }
    }

    const monthDate = new Date(`${month}-01`)
    const monthName = monthDate.toLocaleString('en-IN', { month: 'long', year: 'numeric' })

    // Day-of-week short labels for each date column
    const dowLabels = ['Su', 'M', 'Tu', 'W', 'Th', 'F', 'Sa']

    const wb = XLSX.utils.book_new()
    const wsData: (string | number)[][] = []

    // Title
    wsData.push(['CHOWKIDAR SECURITY SERVICES – MONTHLY ATTENDANCE SHEET'])
    wsData.push([`Month: ${monthName}`])
    wsData.push(['Legend:  P = Present    A = Absent    W = Weekly Off'])
    wsData.push([])

    // Day-of-week row (aligned above the numbered day columns)
    const dowRow: (string | number)[] = ['', '', '']
    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(yearInt, monthInt - 1, d).getDay()
      dowRow.push(dowLabels[dow])
    }
    dowRow.push('', '', '', '')
    wsData.push(dowRow)

    // Header row: Sl. No., Name, Site, day numbers, then totals
    const headerRow: (string | number)[] = ['Sl. No.', 'Employee Name', 'Site']
    for (let d = 1; d <= daysInMonth; d++) headerRow.push(d)
    headerRow.push('Present (P)', 'Absent (A)', 'Weekly Off (W)', 'Total Days')
    wsData.push(headerRow)

    // Weekly off is Sunday by default when a guard has weekly_off_days configured (> 0)
    guards.forEach((guard, index) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const siteName = (guard as any).sites?.site_name ?? '—'
      const weeklyOffPerWeek = Number(guard.weekly_off_days) || 0
      const dayMap = attMap.get(guard.id) || new Map<number, string>()

      const row: (string | number)[] = [index + 1, guard.full_name, siteName]

      let presentCount = 0
      let absentCount = 0
      let weeklyOffCount = 0

      for (let d = 1; d <= daysInMonth; d++) {
        const dow = new Date(yearInt, monthInt - 1, d).getDay()
        const status = dayMap.get(d)

        if (status === 'present') {
          row.push('P')
          presentCount++
        } else if (weeklyOffPerWeek > 0 && dow === 0) {
          // Sunday is treated as weekly off when configured
          row.push('W')
          weeklyOffCount++
        } else if (status === 'absent') {
          row.push('A')
          absentCount++
        } else {
          // No record and not a weekly off => absent
          row.push('A')
          absentCount++
        }
      }

      row.push(presentCount, absentCount, weeklyOffCount, daysInMonth)
      wsData.push(row)
    })

    const ws = XLSX.utils.aoa_to_sheet(wsData)

    // Column widths: Sl.No, Name, Site, then narrow day columns, then totals
    const colWidths = [{ wch: 6 }, { wch: 22 }, { wch: 18 }]
    for (let d = 1; d <= daysInMonth; d++) colWidths.push({ wch: 4 })
    colWidths.push({ wch: 11 }, { wch: 11 }, { wch: 13 }, { wch: 11 })
    ws['!cols'] = colWidths

    // Freeze the header columns and rows
    ws['!freeze'] = { xSplit: 3, ySplit: 6 }

    // Apply color styling
    const greenFill = { fgColor: { rgb: 'FFD4EDDA' } } // Light green background
    const greenText = { color: { rgb: 'FF155724' } } // Dark green text
    const redFill = { fgColor: { rgb: 'FFF8D7D7' } } // Light red background
    const redText = { color: { rgb: 'FF721C24' } } // Dark red text
    const orangeFill = { fgColor: { rgb: 'FFFFE0CC' } } // Light orange background
    const orangeText = { color: { rgb: 'FFCC6600' } } // Dark orange text
    const orangeBorder = { style: 'medium', color: { rgb: 'FFFF9933' } } // Orange border

    // Apply formatting to each cell
    for (let row = 0; row < wsData.length; row++) {
      for (let col = 0; col < wsData[row].length; col++) {
        const cellRef = XLSX.utils.encode_cell({ r: row, c: col })
        if (!ws[cellRef]) continue

        const cellValue = wsData[row][col]

        // Color attendance cells (P, A, W) - columns 3 to (3 + daysInMonth - 1)
        if (row >= 6 && col >= 3 && col < 3 + daysInMonth) {
          if (cellValue === 'P') {
            ws[cellRef].fill = greenFill
            ws[cellRef].font = { bold: true, color: greenText.color }
          } else if (cellValue === 'A') {
            ws[cellRef].fill = redFill
            ws[cellRef].font = { bold: true, color: redText.color }
          } else if (cellValue === 'W') {
            ws[cellRef].fill = orangeFill
            ws[cellRef].font = { bold: true, color: orangeText.color }
          }
          // Orange border around outer attendance cells
          if (col === 3 || col === 3 + daysInMonth - 1) {
            if (!ws[cellRef].border) ws[cellRef].border = {}
            ws[cellRef].border.left = { style: 'medium', color: { rgb: 'FFFF9933' } }
            ws[cellRef].border.right = { style: 'medium', color: { rgb: 'FFFF9933' } }
          }
          if (row === 6) {
            if (!ws[cellRef].border) ws[cellRef].border = {}
            ws[cellRef].border.top = { style: 'medium', color: { rgb: 'FFFF9933' } }
          }
          if (row === wsData.length - 1) {
            if (!ws[cellRef].border) ws[cellRef].border = {}
            ws[cellRef].border.bottom = { style: 'medium', color: { rgb: 'FFFF9933' } }
          }
        }

        // Style header row (blue background, white text)
        if (row === 5) {
          ws[cellRef].fill = { fgColor: { rgb: 'FF4472C4' } }
          ws[cellRef].font = { bold: true, color: { rgb: 'FFFFFFFF' }, size: 11 }
          ws[cellRef].alignment = { horizontal: 'center', vertical: 'center' }
        }

        // Style title rows
        if (row < 3) {
          ws[cellRef].font = { bold: true, size: row === 0 ? 14 : 12 }
          ws[cellRef].alignment = { horizontal: 'left', vertical: 'center' }
        }

        // Center align day-of-week row
        if (row === 4) {
          ws[cellRef].alignment = { horizontal: 'center', vertical: 'center' }
          ws[cellRef].font = { size: 10 }
        }
      }
    }

    // Center align all attendance cells
    for (let row = 6; row < wsData.length; row++) {
      for (let col = 3; col < 3 + daysInMonth; col++) {
        const cellRef = XLSX.utils.encode_cell({ r: row, c: col })
        if (ws[cellRef]) {
          ws[cellRef].alignment = { horizontal: 'center', vertical: 'center' }
        }
      }
    }

    XLSX.utils.book_append_sheet(wb, ws, 'Attendance')

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
    const filename = `Chowkidar_Attendance_Sheet_${month}.xlsx`

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (err: any) {
    console.error('[v0] Attendance sheet error:', err)
    return NextResponse.json({ error: err.message || 'Failed to generate attendance sheet' }, { status: 500 })
  }
}

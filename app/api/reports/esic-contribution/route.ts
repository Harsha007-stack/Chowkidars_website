import { requireAdminApi } from '@/lib/api-auth'
import { generateESICContribution } from '@/lib/generate-esic-contribution'
import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'

export async function POST(request: NextRequest) {
  const denied = await requireAdminApi(request, { reports: true })
  if (denied) return denied

  try {
    const { month, year } = await request.json()

    if (!month || !year) {
      return NextResponse.json(
        { error: 'Month and year are required' },
        { status: 400 }
      )
    }

    // Generate ESIC contribution report
    const { wb, filename } = await generateESICContribution(month, year)

    // Convert to buffer
    const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' })

    // Return as file download
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (error: any) {
    console.error('ESIC contribution generation error:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to generate ESIC contribution report' },
      { status: 500 }
    )
  }
}

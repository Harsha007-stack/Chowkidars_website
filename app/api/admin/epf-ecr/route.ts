import { requireAdminApi } from '@/lib/api-auth'
import { generateEPFECR } from '@/lib/generate-epf-ecr'

export async function GET(request: Request) {
  const denied = await requireAdminApi(request, { reports: true })
  if (denied) return denied

  try {
    const { searchParams } = new URL(request.url)
    const month = searchParams.get('month') || new Date().getMonth() + 1
    const year = searchParams.get('year') || new Date().getFullYear()

    const buffer = await generateEPFECR(String(month), String(year))

    return new Response(buffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="EPF_ECR_${year}_${String(month).padStart(2, '0')}.xlsx"`,
      },
    })
  } catch (error) {
    console.error('Error generating EPF ECR:', error)
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Failed to generate EPF ECR',
      }),
      { status: 500 }
    )
  }
}

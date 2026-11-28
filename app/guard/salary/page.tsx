import { requireRole } from "@/lib/auth"
import { GuardSalaryView } from "@/components/guard-salary-view"
import { getMyGuardDetail } from "@/app/guard/guard-detail-actions"
import { createClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"
export const revalidate = 0

export default async function SalaryPage() {
  const { user } = await requireRole("guard")
  const supabase = await createClient()

  // Get guard payroll configuration using the same logic as admin
  const guardDetail = await getMyGuardDetail()

  if (!guardDetail) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-semibold tracking-tight">Error loading your salary information</h1>
        <p className="text-sm text-muted-foreground">Please contact your admin.</p>
      </div>
    )
  }

  // Fetch ALL 12 months of attendance in one query (like the original code)
  const now = new Date()
  const startDate = new Date(now.getFullYear(), now.getMonth() - 11, 1)
  const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  
  // Use local date format to avoid timezone issues
  const startStr = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, "0")}-01`
  const endStr = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`

  const { data: allAttendance } = await supabase
    .from("attendance")
    .select("date, status")
    .eq("guard_id", user.id)
    .gte("date", startStr)
    .lte("date", endStr)
    .order("date", { ascending: true })

  // Group attendance by month - only count "present" days
  const attendanceByMonth: { [key: string]: number } = {}
  ;(allAttendance ?? []).forEach((record: any) => {
    if (record.status === "present" || record.status === "wo") {
      const monthKey = record.date.slice(0, 7)
      attendanceByMonth[monthKey] = (attendanceByMonth[monthKey] ?? 0) + 1
    }
  })

  // Build data for all 12 months using local date format
  const allMonthsData: { [key: string]: number } = {}
  for (let i = 0; i < 12; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth() + i, 1)
    // Use local date format to avoid timezone shifts
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    allMonthsData[monthKey] = attendanceByMonth[monthKey] ?? 0
  }

  return (
    <GuardSalaryView
      guardData={{
        full_name: guardDetail.full_name,
        base_salary: guardDetail.base_salary,
        basic_percent: guardDetail.basic_percent,
        da_percent: guardDetail.da_percent,
        da_enabled: guardDetail.da_enabled,
        hra_percent: guardDetail.hra_percent,
        hra_enabled: guardDetail.hra_enabled,
        lta_percent: guardDetail.lta_percent,
        lta_enabled: guardDetail.lta_enabled,
        special_allowance_percent: guardDetail.special_allowance_percent,
        special_allowance_enabled: guardDetail.special_allowance_enabled,
        bonus_percent: guardDetail.bonus_percent,
        bonus_enabled: guardDetail.bonus_enabled,
        epf_percent: guardDetail.epf_percent,
        epf_enabled: guardDetail.epf_enabled,
        esi_percent: guardDetail.esi_percent,
        esi_enabled: guardDetail.esi_enabled,
        pt_amount: guardDetail.pt_amount,
        pt_enabled: guardDetail.pt_enabled,
        other_deduction: guardDetail.other_deduction,
        other_deduction_enabled: guardDetail.other_deduction_enabled,
        employer_epf_percent: guardDetail.employer_epf_percent,
        employer_epf_enabled: guardDetail.employer_epf_enabled,
        employer_eps_percent: guardDetail.employer_eps_percent,
        employer_eps_enabled: guardDetail.employer_eps_enabled,
        employer_esi_percent: guardDetail.employer_esi_percent,
        employer_esi_enabled: guardDetail.employer_esi_enabled,
      }}
      attendanceByMonth={allMonthsData}
    />
  )
}

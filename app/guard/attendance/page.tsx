import { createClient } from "@/lib/supabase/server"
import { requireRole } from "@/lib/auth"
import { AttendanceHistoryView } from "@/components/attendance-history-view"

export const dynamic = "force-dynamic"

export default async function AttendanceHistoryPage() {
  const { user } = await requireRole("guard")
  const supabase = await createClient()

  // Fetch last 12 months of attendance data
  const now = new Date()
  const startDate = new Date(now.getFullYear(), now.getMonth() - 11, 1)
  const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0)

  const startStr = startDate.toISOString().slice(0, 10)
  const endStr = endDate.toISOString().slice(0, 10)

  const { data: allAttendance } = await supabase
    .from("attendance")
    .select("id, date, marked_at, status, sites:site_id ( site_name )")
    .eq("guard_id", user.id)
    .gte("date", startStr)
    .lte("date", endStr)
    .order("date", { ascending: false })

  const attendanceRecords = (allAttendance ?? []).map((record) => {
    const sites = Array.isArray(record.sites) ? record.sites[0] : record.sites
    return { ...record, sites: sites ?? null }
  })

  return <AttendanceHistoryView allAttendance={attendanceRecords} />
}

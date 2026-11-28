"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { AttendanceCalendar } from "@/components/attendance-calendar"
import { createClient } from "@/lib/supabase/client"

interface AttendanceRecord {
  id: string
  date: string
  marked_at: string | null
  status: string
  sites: { site_name: string } | null
}

export function AttendanceHistoryView({ allAttendance: initialAttendance }: { allAttendance: AttendanceRecord[] }) {
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(initialAttendance)

  // Set up real-time subscription to attendance table changes
  useEffect(() => {
    const supabase = createClient()

    const channel = supabase
      .channel(`attendance_changes_${Date.now()}`)
      .on(
        "postgres_changes",
        {
          event: "*", // Listen to INSERT, UPDATE, DELETE
          schema: "public",
          table: "attendance",
        },
        (payload: any) => {
          // Update local state when attendance changes
          setAttendance((prev) => {
            const updated = [...prev]
            
            if (payload.eventType === "DELETE" && payload.old?.id) {
              // Remove the deleted record
              return updated.filter((a) => a.id !== payload.old.id)
            } else if (payload.eventType === "INSERT" && payload.new?.id) {
              // Add new record
              return [...updated, payload.new]
            } else if (payload.eventType === "UPDATE" && payload.new?.id) {
              // Update existing record
              const index = updated.findIndex((a) => a.id === payload.new.id)
              if (index !== -1) {
                updated[index] = payload.new
              } else {
                updated.push(payload.new)
              }
              return updated
            }
            
            return updated
          })
        }
      )
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }, [])  

  const monthLabel = selectedDate.toLocaleDateString("en-IN", { month: "long", year: "numeric" })

  const year = selectedDate.getFullYear()
  const month = selectedDate.getMonth()

  // Get month range
  // Use local date format consistently to avoid timezone issues
  const startDate = new Date(year, month, 1)
  const endDate = new Date(year, month + 1, 0)
  
  const start = `${year}-${String(month + 1).padStart(2, "0")}-01`
  const end = `${year}-${String(month + 1).padStart(2, "0")}-${String(endDate.getDate()).padStart(2, "0")}`

  // Filter attendance for selected month
  const monthRows = (attendance ?? []).filter((r) => r.date >= start && r.date <= end)

  const presentRecords = monthRows.filter((r) => r.status === "present" || r.status === "wo")
  const presentDates = new Set(presentRecords.map((r) => r.date))
  const presentCount = presentDates.size

  // Calculate days so far for the selected month
  const today = new Date()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  let daysSoFar = daysInMonth

  // Only limit to today if viewing current month
  if (today.getMonth() === month && today.getFullYear() === year) {
    daysSoFar = today.getDate()
  }

  const absentCount = Math.max(0, daysSoFar - presentCount)

  const handlePrevMonth = () => {
    setSelectedDate(new Date(year, month - 1, 1))
  }

  const handleNextMonth = () => {
    setSelectedDate(new Date(year, month + 1, 1))
  }

  const handleMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const [y, m] = e.target.value.split("-").map(Number)
    setSelectedDate(new Date(y, m - 1, 1))
  }

  // Generate list of last 12 months for dropdown
  const now = new Date()
  const months = []
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    months.push(d)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Attendance history</h1>
          <p className="text-sm text-muted-foreground">{monthLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={handlePrevMonth}
            className="h-9 w-9"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <select
            value={`${year}-${String(month + 1).padStart(2, "0")}`}
            onChange={handleMonthChange}
            className="rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            {months.map((d) => {
              const y = d.getFullYear()
              const m = d.getMonth() + 1
              const label = d.toLocaleDateString("en-IN", { month: "short", year: "numeric" })
              return (
                <option key={`${y}-${m}`} value={`${y}-${String(m).padStart(2, "0")}`}>
                  {label}
                </option>
              )
            })}
          </select>
          <Button
            variant="outline"
            size="icon"
            onClick={handleNextMonth}
            className="h-9 w-9"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Present days" value={presentCount} tone="primary" />
        <StatCard label="Absent days" value={absentCount} />
        <StatCard label="Days so far" value={daysSoFar} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Calendar view</CardTitle>
        </CardHeader>
        <CardContent>
          <AttendanceCalendar 
            year={year} 
            month={month} 
            presentDates={presentDates}
            allRecordedDates={new Set(monthRows.map(r => r.date))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent scans</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {monthRows && monthRows.length > 0 ? (
            <ul className="divide-y divide-border">
              {monthRows
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                .map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
                    <div>
                      <p className="text-sm font-medium">
                        {new Date(r.date).toLocaleDateString("en-IN", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })}
                      </p>
                      <p className="text-xs text-muted-foreground">{r.sites?.site_name ?? "—"}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium capitalize">{r.status}</p>
                      <p suppressHydrationWarning className="text-xs text-muted-foreground">
                        {r.marked_at ? new Date(r.marked_at).toLocaleTimeString("en-IN") : ""}
                      </p>
                    </div>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="px-6 py-10 text-center text-sm text-muted-foreground">
              No attendance recorded this month yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function StatCard({ label, value, tone }: { label: string; value: number; tone?: "primary" }) {
  return (
    <Card>
      <CardContent className="p-4 md:p-6">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p suppressHydrationWarning className={`mt-1 text-3xl font-semibold ${tone === "primary" ? "text-primary" : "text-foreground"}`}>
          {value}
        </p>
      </CardContent>
    </Card>
  )
}

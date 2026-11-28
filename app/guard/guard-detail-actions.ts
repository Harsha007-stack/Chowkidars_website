"use server"

import { createClient } from "@/lib/supabase/server"
import { requireRole } from "@/lib/auth"
import { getGuardDetail, type GuardDetail } from "@/app/admin/guard-detail-actions"

export async function getMyGuardDetail(monthArg?: string): Promise<GuardDetail | null> {
  const { user } = await requireRole("guard")
  // Call the admin's getGuardDetail but bypass the requireRole check by importing the core logic
  // Instead, we'll fetch the data directly with guard role
  
  const supabase = await createClient()

  const { data: guard } = await supabase
    .from("guards")
    .select(
      "id, full_name, email, phone, upi_id, base_salary, shift_start, shift_end, " +
        "epf_uan, esi_number, bank_account_number, bank_ifsc, bank_name, " +
        "basic_percent, da_percent, da_enabled, hra_percent, hra_enabled, lta_percent, lta_enabled, " +
        "special_allowance_percent, special_allowance_enabled, bonus_percent, bonus_enabled, " +
        "epf_percent, epf_enabled, esi_percent, esi_enabled, edli_percent, edli_enabled, pt_amount, pt_enabled, " +
        "other_deduction, other_deduction_enabled, " +
        "employer_epf_percent, employer_epf_enabled, " +
        "employer_eps_percent, employer_eps_enabled, " +
        "employer_esi_percent, employer_esi_enabled, " +
        "ot_hours, ot_rate, weekly_off_days, sites:site_id ( site_name, address )",
    )
    .eq("id", user.id)
    .single()

  if (!guard) return null
  const guardRecord = guard as unknown as Record<string, unknown>

  // Use the same month resolution logic as admin
  const now = new Date()
  let yearVal = now.getFullYear()
  let monthIdx = now.getMonth() // 0-based
  if (monthArg && /^\d{4}-\d{2}$/.test(monthArg)) {
    const [y, m] = monthArg.split("-").map(Number)
    if (Number.isFinite(y) && Number.isFinite(m) && m >= 1 && m <= 12) {
      yearVal = y
      monthIdx = m - 1
    }
  }
  const start = new Date(yearVal, monthIdx, 1)
  const end = new Date(yearVal, monthIdx + 1, 0)
  const month = `${yearVal}-${String(monthIdx + 1).padStart(2, "0")}`
  const label = start.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
  
  const startStr = start.toISOString().slice(0, 10)
  const endStr = end.toISOString().slice(0, 10)

  const { data: rows } = await supabase
    .from("attendance")
    .select("id, date, marked_at, status, latitude, longitude, accuracy_m, sites:site_id ( site_name )")
    .eq("guard_id", user.id)
    .gte("date", startStr)
    .lte("date", endStr)
    .order("marked_at", { ascending: false })

  // Create a map of existing attendance records
  const attendanceMap = new Map<string, any>()
  ;(rows ?? []).forEach((r) => {
    attendanceMap.set(r.date as string, r)
  })

  // Generate all days in the month and fill in missing days as "absent"
  const monthAttendance: any[] = []
  const startDate = new Date(start)
  const endDate = new Date(end)
  
  for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().slice(0, 10)
    const record = attendanceMap.get(dateStr)
    
    if (record) {
      monthAttendance.push({
        id: record.id as string,
        date: record.date as string,
        marked_at: (record.marked_at as string | null) ?? null,
        status: record.status as string,
        latitude: (record.latitude as number | null) ?? null,
        longitude: (record.longitude as number | null) ?? null,
        accuracy_m: (record.accuracy_m as number | null) ?? null,
        site_name: ((record as any).sites?.site_name as string | undefined) ?? null,
      })
    } else {
      monthAttendance.push({
        id: `absent-${dateStr}`,
        date: dateStr,
        marked_at: null,
        status: "absent",
        latitude: null,
        longitude: null,
        accuracy_m: null,
        site_name: null,
      })
    }
  }
  
  // Sort by date descending (newest first)
  monthAttendance.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

  // Now calculate salary using the same logic as admin
  const { calculateSalary, DEFAULT_PAYROLL } = await import("@/lib/salary")
  
  const presentDaysThisMonth = monthAttendance.filter((r) => r.status === "present" || r.status === "wo").length
  const baseSalary = Number(guardRecord.base_salary) || 0
  
  // Get days in month from the end date string - same as admin
  const daysInMonth = new Date(Number(endStr.split("-")[0]), parseInt(endStr.split("-")[1]), 0).getDate()

  const salary = calculateSalary(
    baseSalary,
    presentDaysThisMonth,
    {
      basicPercent: numOr(guardRecord.basic_percent, DEFAULT_PAYROLL.basicPercent),
      daPercent: numOr(guardRecord.da_percent, DEFAULT_PAYROLL.daPercent),
      daEnabled: boolOr(guardRecord.da_enabled, DEFAULT_PAYROLL.daEnabled),
      hraPercent: numOr(guardRecord.hra_percent, DEFAULT_PAYROLL.hraPercent),
      hraEnabled: boolOr(guardRecord.hra_enabled, DEFAULT_PAYROLL.hraEnabled),
      ltaPercent: numOr(guardRecord.lta_percent, DEFAULT_PAYROLL.ltaPercent),
      ltaEnabled: boolOr(guardRecord.lta_enabled, DEFAULT_PAYROLL.ltaEnabled),
      specialAllowancePercent: numOr(guardRecord.special_allowance_percent, DEFAULT_PAYROLL.specialAllowancePercent),
      specialAllowanceEnabled: boolOr(guardRecord.special_allowance_enabled, DEFAULT_PAYROLL.specialAllowanceEnabled),
      bonusPercent: numOr(guardRecord.bonus_percent, DEFAULT_PAYROLL.bonusPercent),
      bonusEnabled: boolOr(guardRecord.bonus_enabled, DEFAULT_PAYROLL.bonusEnabled),
      epfPercent: numOr(guardRecord.epf_percent, DEFAULT_PAYROLL.epfPercent),
      epfEnabled: boolOr(guardRecord.epf_enabled, DEFAULT_PAYROLL.epfEnabled),
      esiPercent: numOr(guardRecord.esi_percent, DEFAULT_PAYROLL.esiPercent),
      esiEnabled: boolOr(guardRecord.esi_enabled, DEFAULT_PAYROLL.esiEnabled),
      edliPercent: numOr(guardRecord.edli_percent, DEFAULT_PAYROLL.edliPercent),
      edliEnabled: boolOr(guardRecord.edli_enabled, DEFAULT_PAYROLL.edliEnabled),
      ptAmount: numOr(guardRecord.pt_amount, DEFAULT_PAYROLL.ptAmount),
      ptEnabled: boolOr(guardRecord.pt_enabled, DEFAULT_PAYROLL.ptEnabled),
      otherDeduction: numOr(guardRecord.other_deduction, DEFAULT_PAYROLL.otherDeduction),
      otherDeductionEnabled: boolOr(guardRecord.other_deduction_enabled, DEFAULT_PAYROLL.otherDeductionEnabled),
      employerEpfPercent: numOr(guardRecord.employer_epf_percent, DEFAULT_PAYROLL.employerEpfPercent),
      employerEpfEnabled: boolOr(guardRecord.employer_epf_enabled, DEFAULT_PAYROLL.employerEpfEnabled),
      employerEpsPercent: numOr(guardRecord.employer_eps_percent, DEFAULT_PAYROLL.employerEpsPercent),
      employerEpsEnabled: boolOr(guardRecord.employer_eps_enabled, DEFAULT_PAYROLL.employerEpsEnabled),
      employerEsiPercent: numOr(guardRecord.employer_esi_percent, DEFAULT_PAYROLL.employerEsiPercent),
      employerEsiEnabled: boolOr(guardRecord.employer_esi_enabled, DEFAULT_PAYROLL.employerEsiEnabled),
    },
    numOr(guardRecord.ot_hours, 0),
    numOr(guardRecord.ot_rate, 120),
    numOr(guardRecord.weekly_off_days, 0),
    daysInMonth,
  )

  return {
    id: guardRecord.id as string,
    full_name: guardRecord.full_name as string,
    email: (guardRecord.email as string | null) ?? null,
    phone: (guardRecord.phone as string | null) ?? null,
    upi_id: (guardRecord.upi_id as string | null) ?? null,
    base_salary: baseSalary,
    site_name: ((guard as any).sites?.site_name as string | null) ?? null,
    site_address: ((guard as any).sites?.address as string | null) ?? null,
    shift_start: (guardRecord.shift_start as string | null) ?? null,
    shift_end: (guardRecord.shift_end as string | null) ?? null,
    epf_uan: (guardRecord.epf_uan as string | null) ?? null,
    esi_number: (guardRecord.esi_number as string | null) ?? null,
    bank_account_number: (guardRecord.bank_account_number as string | null) ?? null,
    bank_ifsc: (guardRecord.bank_ifsc as string | null) ?? null,
    bank_name: (guardRecord.bank_name as string | null) ?? null,
    month,
    monthLabel: label,
    monthAttendance,
    presentDaysThisMonth,
    salary,
  } as GuardDetail
}

function numOr(v: unknown, fallback: number): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

function boolOr(v: unknown, fallback: boolean): boolean {
  if (v === null || v === undefined) return fallback
  return !!v
}

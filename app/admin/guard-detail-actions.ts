"use server"

import { createClient } from "@/lib/supabase/server"
import { requireRole } from "@/lib/auth"
import { calculateSalary, DEFAULT_PAYROLL, type SalaryBreakdown } from "@/lib/salary"

export type AttendanceRow = {
  id: string
  date: string
  marked_at: string | null
  status: string
  latitude: number | null
  longitude: number | null
  accuracy_m: number | null
  site_name: string | null
}

export type GuardDetail = {
  id: string
  full_name: string
  email: string | null
  phone: string | null
  upi_id: string | null
  base_salary: number
  site_name: string | null
  site_address: string | null
  shift_start: string | null
  shift_end: string | null
  /** Employee's unique ID. */
  employee_id: string | null
  /** Employee's saved designation. */
  designation: string | null
  aadhaar_number: string | null
  pan_number: string | null
  /** Employee's EPF UAN number. */
  epf_uan: string | null
  /** Employee's ESI number. */
  esi_number: string | null
  /** Employee's bank account number. */
  bank_account_number: string | null
  /** Employee's bank IFSC code. */
  bank_ifsc: string | null
  /** Employee's bank name. */
  bank_name: string | null
  basic_percent: number
  da_percent: number
  da_enabled: boolean
  hra_percent: number
  hra_enabled: boolean
  lta_percent: number
  lta_enabled: boolean
  special_allowance_percent: number
  special_allowance_enabled: boolean
  bonus_percent: number
  bonus_enabled: boolean
  epf_percent: number
  epf_enabled: boolean
  esi_percent: number
  esi_enabled: boolean
  edli_percent: number
  edli_enabled: boolean
  pt_amount: number
  pt_enabled: boolean
  other_deduction: number
  other_deduction_enabled: boolean
  employer_epf_percent: number
  employer_epf_enabled: boolean
  employer_eps_percent: number
  employer_eps_enabled: boolean
  employer_esi_percent: number
  employer_esi_enabled: boolean
  ot_hours: number
  ot_rate: number
  weekly_off_days: number
  leave_encashment_enabled: boolean
  /** Month being viewed in YYYY-MM format. */
  month: string
  /** Human label like "April 2026". */
  monthLabel: string
  monthAttendance: AttendanceRow[]
  presentDaysThisMonth: number
  daysInMonth: number
  salary: SalaryBreakdown
  isPaid: boolean
}

const PAYROLL_COLUMNS =
  "basic_percent, da_percent, da_enabled, hra_percent, hra_enabled, lta_percent, lta_enabled, " +
  "special_allowance_percent, special_allowance_enabled, bonus_percent, bonus_enabled, " +
  "epf_percent, epf_enabled, esi_percent, esi_enabled, edli_percent, edli_enabled, pt_amount, pt_enabled, " +
  "other_deduction, other_deduction_enabled, " +
  "employer_epf_percent, employer_epf_enabled, " +
  "employer_eps_percent, employer_eps_enabled, " +
  "employer_esi_percent, employer_esi_enabled, " +
  "ot_hours, ot_rate, weekly_off_days"

/** Resolve a YYYY-MM string into [startLocalDate, endLocalDate, label]. */
function resolveMonth(monthArg?: string): { month: string; label: string; start: string; end: string; daysInMonth: number } {
  const now = new Date()
  let year = now.getFullYear()
  let monthIdx = now.getMonth() // 0-based
  if (monthArg && /^\d{4}-\d{2}$/.test(monthArg)) {
    const [y, m] = monthArg.split("-").map(Number)
    if (Number.isFinite(y) && Number.isFinite(m) && m >= 1 && m <= 12) {
      year = y
      monthIdx = m - 1
    }
  }
  const start = new Date(year, monthIdx, 1)
  const end = new Date(year, monthIdx + 1, 0)
  const daysInMonth = end.getDate()
  const month = `${year}-${String(monthIdx + 1).padStart(2, "0")}`
  const label = start.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
  
  // Use local date format to avoid timezone issues
  const startStr = `${year}-${String(monthIdx + 1).padStart(2, "0")}-01`
  const endStr = `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`
  
  return {
    month,
    label,
    start: startStr,
    end: endStr,
    daysInMonth,
  }
}

export async function markSalaryPaid(guardId: string, month: string) {
  await requireRole("admin")
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  const monthStart = `${month}-01`
  const { error } = await supabase.from("salary_payments").upsert(
    { guard_id: guardId, month_start: monthStart, paid_by: userData.user?.id ?? null },
    { onConflict: "guard_id,month_start" },
  )
  if (error) return { ok: false as const, error: error.message }
  return { ok: true as const }
}

export async function getGuardDetail(guardId: string, monthArg?: string): Promise<GuardDetail | null> {
  await requireRole("admin")
  const supabase = await createClient()

  const { data: guard } = await supabase
    .from("guards")
    .select(
      "id, full_name, email, phone, upi_id, base_salary, shift_start, shift_end, " +
        "employee_id_number, designation, aadhaar_number, pan_number, " +
        "epf_uan, esi_number, bank_account_number, bank_ifsc, bank_name, leave_encashment_enabled, " +
        PAYROLL_COLUMNS +
        ", sites:site_id ( site_name, address )",
    )
    .eq("id", guardId)
    .single()

  if (!guard) return null
  // The live Supabase schema includes payroll columns added outside generated types.
  const guardRecord = guard as Record<string, any>

  const { month, label, start, end, daysInMonth } = resolveMonth(monthArg)

  const { data: payment } = await supabase
    .from("salary_payments")
    .select("id")
    .eq("guard_id", guardId)
    .eq("month_start", start)
    .maybeSingle()

  const { data: rows } = await supabase
    .from("attendance")
    .select("id, date, marked_at, status, latitude, longitude, accuracy_m, sites:site_id ( site_name )")
    .eq("guard_id", guardId)
    .gte("date", start)
    .lte("date", end)
    .order("marked_at", { ascending: false })

  // Create a map of existing attendance records
  const attendanceMap = new Map<string, any>()
  ;(rows ?? []).forEach((r) => {
    attendanceMap.set(r.date as string, r)
  })

  // Generate all days in the month and fill in missing days as "absent"
  const monthAttendance: AttendanceRow[] = []
  
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${start.split("-")[0]}-${start.split("-")[1]}-${String(d).padStart(2, "0")}`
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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        site_name: ((record as any).sites?.site_name as string | undefined) ?? null,
      })
    } else {
      // Create absent entry for days with no attendance record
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

  const presentDaysThisMonth = monthAttendance.filter((r) => r.status === "present" || r.status === "wo").length
  const baseSalary = Number(guardRecord.base_salary) || 0

  let salary = calculateSalary(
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
    monthAttendance.filter((r) => r.status === "wo").length,
    daysInMonth
  )

  const leaveEncashmentEnabled = guardRecord.leave_encashment_enabled === true
  const leaveEncashment = leaveEncashmentEnabled && presentDaysThisMonth >= daysInMonth ? salary.perDaySalary : 0
  salary = {
    ...salary,
    leaveEncashment,
    totalEarnings: salary.totalEarnings + leaveEncashment,
    finalSalary: salary.finalSalary + leaveEncashment,
  }

  return {
    id: guardRecord.id as string,
    full_name: guardRecord.full_name as string,
    email: (guardRecord.email as string | null) ?? null,
    phone: (guardRecord.phone as string | null) ?? null,
    upi_id: (guardRecord.upi_id as string | null) ?? null,
    base_salary: baseSalary,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    site_name: ((guard as any).sites?.site_name as string | undefined) ?? null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    site_address: ((guard as any).sites?.address as string | undefined) ?? null,
    shift_start: normalizeTime(guardRecord.shift_start as string | null),
    shift_end: normalizeTime(guardRecord.shift_end as string | null),
    employee_id: (guardRecord.employee_id_number as string | null) ?? (guardRecord.employee_id as string | null) ?? null,
    designation: (guardRecord.designation as string | null) ?? null,
    aadhaar_number: (guardRecord.aadhaar_number as string | null) ?? null,
    pan_number: (guardRecord.pan_number as string | null) ?? null,
    epf_uan: (guardRecord.epf_uan as string | null) ?? null,
    esi_number: (guardRecord.esi_number as string | null) ?? null,
    bank_account_number: (guardRecord.bank_account_number as string | null) ?? null,
    bank_ifsc: (guardRecord.bank_ifsc as string | null) ?? null,
    bank_name: (guardRecord.bank_name as string | null) ?? null,
    leave_encashment_enabled: leaveEncashmentEnabled,
    basic_percent: numOr(guardRecord.basic_percent, DEFAULT_PAYROLL.basicPercent),
    da_percent: numOr(guardRecord.da_percent, DEFAULT_PAYROLL.daPercent),
    da_enabled: boolOr(guardRecord.da_enabled, DEFAULT_PAYROLL.daEnabled),
    hra_percent: numOr(guardRecord.hra_percent, DEFAULT_PAYROLL.hraPercent),
    hra_enabled: boolOr(guardRecord.hra_enabled, DEFAULT_PAYROLL.hraEnabled),
    lta_percent: numOr(guardRecord.lta_percent, DEFAULT_PAYROLL.ltaPercent),
    lta_enabled: boolOr(guardRecord.lta_enabled, DEFAULT_PAYROLL.ltaEnabled),
    special_allowance_percent: numOr(guardRecord.special_allowance_percent, DEFAULT_PAYROLL.specialAllowancePercent),
    special_allowance_enabled: boolOr(guardRecord.special_allowance_enabled, DEFAULT_PAYROLL.specialAllowanceEnabled),
    bonus_percent: numOr(guardRecord.bonus_percent, DEFAULT_PAYROLL.bonusPercent),
    bonus_enabled: boolOr(guardRecord.bonus_enabled, DEFAULT_PAYROLL.bonusEnabled),
    epf_percent: numOr(guardRecord.epf_percent, DEFAULT_PAYROLL.epfPercent),
    epf_enabled: boolOr(guardRecord.epf_enabled, DEFAULT_PAYROLL.epfEnabled),
    esi_percent: numOr(guardRecord.esi_percent, DEFAULT_PAYROLL.esiPercent),
    esi_enabled: boolOr(guardRecord.esi_enabled, DEFAULT_PAYROLL.esiEnabled),
    edli_percent: numOr(guardRecord.edli_percent, DEFAULT_PAYROLL.edliPercent),
    edli_enabled: boolOr(guardRecord.edli_enabled, DEFAULT_PAYROLL.edliEnabled),
    pt_amount: numOr(guardRecord.pt_amount, DEFAULT_PAYROLL.ptAmount),
    pt_enabled: boolOr(guardRecord.pt_enabled, DEFAULT_PAYROLL.ptEnabled),
    other_deduction: numOr(guardRecord.other_deduction, DEFAULT_PAYROLL.otherDeduction),
    other_deduction_enabled: boolOr(guardRecord.other_deduction_enabled, DEFAULT_PAYROLL.otherDeductionEnabled),
    employer_epf_percent: numOr(guardRecord.employer_epf_percent, DEFAULT_PAYROLL.employerEpfPercent),
    employer_epf_enabled: boolOr(guardRecord.employer_epf_enabled, DEFAULT_PAYROLL.employerEpfEnabled),
    employer_eps_percent: numOr(guardRecord.employer_eps_percent, DEFAULT_PAYROLL.employerEpsPercent),
    employer_eps_enabled: boolOr(guardRecord.employer_eps_enabled, DEFAULT_PAYROLL.employerEpsEnabled),
    employer_esi_percent: numOr(guardRecord.employer_esi_percent, DEFAULT_PAYROLL.employerEsiPercent),
    employer_esi_enabled: boolOr(guardRecord.employer_esi_enabled, DEFAULT_PAYROLL.employerEsiEnabled),
    ot_hours: numOr(guardRecord.ot_hours, 0),
    ot_rate: numOr(guardRecord.ot_rate, 120),
    weekly_off_days: numOr(guardRecord.weekly_off_days, 0),
    month,
    monthLabel: label,
    monthAttendance,
    presentDaysThisMonth,
    daysInMonth,
    salary,
    isPaid: Boolean(payment),
  }
}

function numOr(v: unknown, fallback: number): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

function boolOr(v: unknown, fallback: boolean): boolean {
  if (v === null || v === undefined) return fallback
  return !!v
}

function normalizeTime(value: string | null): string | null {
  if (!value) return null
  return value.length >= 5 ? value.slice(0, 5) : value
}

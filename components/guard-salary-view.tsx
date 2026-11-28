"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { calculateSalary, DEFAULT_PAYROLL, formatINR, WORKING_DAYS } from "@/lib/salary"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"

interface GuardSalaryViewProps {
  guardData: {
    base_salary: number
    full_name: string
    basic_percent: number | null
    da_percent: number | null
    da_enabled: boolean | null
    hra_percent: number | null
    hra_enabled: boolean | null
    lta_percent: number | null
    lta_enabled: boolean | null
    special_allowance_percent: number | null
    special_allowance_enabled: boolean | null
    bonus_percent: number | null
    bonus_enabled: boolean | null
    epf_percent: number | null
    epf_enabled: boolean | null
    esi_percent: number | null
    esi_enabled: boolean | null
    pt_amount: number | null
    pt_enabled: boolean | null
    other_deduction: number | null
    other_deduction_enabled: boolean | null
    employer_epf_percent: number | null
    employer_epf_enabled: boolean | null
    employer_eps_percent: number | null
    employer_eps_enabled: boolean | null
    employer_esi_percent: number | null
    employer_esi_enabled: boolean | null
  }
  attendanceByMonth: { [key: string]: number }
}

export function GuardSalaryView({ guardData, attendanceByMonth }: GuardSalaryViewProps) {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date())
  const [daysInMonth, setDaysInMonth] = useState(26)

  useEffect(() => {
    // Calculate days in selected month
    const days = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0).getDate()
    setDaysInMonth(days)
  }, [selectedDate])

  // Use local date format to avoid timezone shifts
  const monthKey = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}`
  const presentDays = attendanceByMonth[monthKey] ?? 0

  const baseSalary = Number(guardData.base_salary ?? 0)
  const s = calculateSalary(baseSalary, presentDays, {
    basicPercent: numOr(guardData.basic_percent, DEFAULT_PAYROLL.basicPercent),
    daPercent: numOr(guardData.da_percent, DEFAULT_PAYROLL.daPercent),
    daEnabled: boolOr(guardData.da_enabled, DEFAULT_PAYROLL.daEnabled),
    hraPercent: numOr(guardData.hra_percent, DEFAULT_PAYROLL.hraPercent),
    hraEnabled: boolOr(guardData.hra_enabled, DEFAULT_PAYROLL.hraEnabled),
    ltaPercent: numOr(guardData.lta_percent, DEFAULT_PAYROLL.ltaPercent),
    ltaEnabled: boolOr(guardData.lta_enabled, DEFAULT_PAYROLL.ltaEnabled),
    specialAllowancePercent: numOr(guardData.special_allowance_percent, DEFAULT_PAYROLL.specialAllowancePercent),
    specialAllowanceEnabled: boolOr(guardData.special_allowance_enabled, DEFAULT_PAYROLL.specialAllowanceEnabled),
    bonusPercent: numOr(guardData.bonus_percent, DEFAULT_PAYROLL.bonusPercent),
    bonusEnabled: boolOr(guardData.bonus_enabled, DEFAULT_PAYROLL.bonusEnabled),
    epfPercent: numOr(guardData.epf_percent, DEFAULT_PAYROLL.epfPercent),
    epfEnabled: boolOr(guardData.epf_enabled, DEFAULT_PAYROLL.epfEnabled),
    esiPercent: numOr(guardData.esi_percent, DEFAULT_PAYROLL.esiPercent),
    esiEnabled: boolOr(guardData.esi_enabled, DEFAULT_PAYROLL.esiEnabled),
    ptAmount: numOr(guardData.pt_amount, DEFAULT_PAYROLL.ptAmount),
    ptEnabled: boolOr(guardData.pt_enabled, DEFAULT_PAYROLL.ptEnabled),
    otherDeduction: numOr(guardData.other_deduction, DEFAULT_PAYROLL.otherDeduction),
    otherDeductionEnabled: boolOr(guardData.other_deduction_enabled, DEFAULT_PAYROLL.otherDeductionEnabled),
    employerEpfPercent: numOr(guardData.employer_epf_percent, DEFAULT_PAYROLL.employerEpfPercent),
    employerEpfEnabled: boolOr(guardData.employer_epf_enabled, DEFAULT_PAYROLL.employerEpfEnabled),
    employerEpsPercent: numOr(guardData.employer_eps_percent, DEFAULT_PAYROLL.employerEpsPercent),
    employerEpsEnabled: boolOr(guardData.employer_eps_enabled, DEFAULT_PAYROLL.employerEpsEnabled),
    employerEsiPercent: numOr(guardData.employer_esi_percent, DEFAULT_PAYROLL.employerEsiPercent),
    employerEsiEnabled: boolOr(guardData.employer_esi_enabled, DEFAULT_PAYROLL.employerEsiEnabled),
  }, 0, 120, 0, daysInMonth)

  const monthLabel = selectedDate.toLocaleDateString("en-IN", { month: "long", year: "numeric" })

  const handlePrevMonth = () => {
    setSelectedDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth() - 1))
  }

  const handleNextMonth = () => {
    setSelectedDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1))
  }

  const generateMonthOptions = () => {
    const options = []
    const today = new Date()
    // Show last 12 months
    for (let i = 11; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i)
      options.push(d)
    }
    return options
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Salary breakdown</h1>
          <p className="text-sm text-muted-foreground">{monthLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrevMonth}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Select value={monthKey} onValueChange={(val) => {
            const [year, month] = val.split('-')
            setSelectedDate(new Date(parseInt(year), parseInt(month) - 1))
          }}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {generateMonthOptions().map((d) => {
                const key = d.toISOString().slice(0, 7)
                const label = d.toLocaleDateString("en-IN", { month: "short", year: "numeric" })
                return (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={handleNextMonth}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {baseSalary === 0 && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="p-4 text-sm">
            Your base salary has not been set yet. Please contact your admin.
          </CardContent>
        </Card>
      )}

      <Card className="bg-gradient-to-br from-primary to-primary/85 text-primary-foreground">
        <CardContent className="flex flex-col gap-2 p-6">
          <p className="text-xs uppercase tracking-wider opacity-80">Take-home this month</p>
          <p className="text-4xl font-semibold tracking-tight">{formatINR(s.finalSalary)}</p>
          <p className="text-sm opacity-90">
            Based on {s.presentDays} present / {daysInMonth} working days
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Earnings</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          <Row label="Base salary" value={formatINR(s.baseSalary)} />
          <Row label="Per day" value={formatINR(s.perDaySalary)} hint={`Base ÷ ${daysInMonth}`} />
          <Row label="Present days" value={String(s.presentDays)} />
          <Row label="Weekly Off (WO)" value={String(s.presentDays > 0 ? Math.floor(s.presentDays * 0.2) : 0)} hint="counted as present" />
          <Row label="Absent days" value={String(s.absentDays)} />
          <Row
            label="Absent deduction"
            value={`- ${formatINR(s.absentDeduction)}`}
            negative
            hint={`${s.absentDays} × per-day`}
          />
          <Divider />
          <Row label="Basic" value={formatINR(s.basic)} hint={`${s.basicPercent}% of gross`} />
          {s.daEnabled && <Row label="DA" value={formatINR(s.da)} hint={`${s.daPercent}% of Basic`} />}
          {s.hraEnabled && <Row label="HRA" value={formatINR(s.hra)} hint={`${s.hraPercent}% of Basic`} />}
          {s.ltaEnabled && <Row label="LTA" value={formatINR(s.lta)} hint={`${s.ltaPercent}% of Basic`} />}
          {s.specialAllowanceEnabled && (
            <Row
              label="Special Allowance"
              value={formatINR(s.specialAllowance)}
              hint={`${s.specialAllowancePercent}% of Basic`}
            />
          )}
          {s.bonusEnabled && <Row label="Bonus" value={formatINR(s.bonus)} hint={`${s.bonusPercent}% of Basic`} />}
          {s.otherAllowance > 0 && (
            <Row label="Other Allowance" value={formatINR(s.otherAllowance)} hint="auto-balanced" />
          )}
          <Divider />
          <Row label="Total earnings" value={formatINR(s.totalEarnings)} bold />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Deductions</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          {s.epfEnabled && (
            <Row label={`EPF (${s.epfPercent}%)`} value={`- ${formatINR(s.epf)}`} hint="of Basic + DA" negative />
          )}
          {s.esiEnabled && (
            <Row label={`ESI (${s.esiPercent}%)`} value={`- ${formatINR(s.esi)}`} hint="of Gross" negative />
          )}
          {s.ptEnabled && <Row label="Professional Tax" value={`- ${formatINR(s.pt)}`} hint="flat" negative />}
          {s.otherDeductionEnabled && s.otherDeduction > 0 && (
            <Row label="Other deduction" value={`- ${formatINR(s.otherDeduction)}`} hint="flat" negative />
          )}
          <Divider />
          <Row label="Total deductions" value={`- ${formatINR(s.totalDeductions)}`} negative bold />
          <div className="mt-2 flex items-center justify-between border-t border-border pt-3">
            <span className="text-sm font-medium">Net payable</span>
            <span className="text-xl font-semibold text-primary">{formatINR(s.finalSalary)}</span>
          </div>
        </CardContent>
      </Card>

      {(s.employerEpfEnabled || s.employerEpsEnabled || s.employerEsiEnabled) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Employer contribution</CardTitle>
            <p className="text-xs text-muted-foreground">
              For your reference. These are paid by your employer on top of your salary.
            </p>
          </CardHeader>
          <CardContent className="grid gap-2">
            {s.employerEpfEnabled && (
              <Row label={`EPF @ ${s.employerEpfPercent}%`} value={formatINR(s.employerEpf)} hint="of Basic + DA" />
            )}
            {s.employerEpsEnabled && (
              <Row label={`EPS @ ${s.employerEpsPercent}%`} value={formatINR(s.employerEps)} hint="of Basic + DA" />
            )}
            {s.employerEsiEnabled && (
              <Row label={`ESI @ ${s.employerEsiPercent}%`} value={formatINR(s.employerEsi)} hint="of Gross" />
            )}
            <Divider />
            <Row label="Total employer contribution" value={formatINR(s.totalEmployerContribution)} bold />
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function Row({
  label,
  value,
  hint,
  negative,
  bold,
}: {
  label: string
  value: string
  hint?: string
  negative?: boolean
  bold?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 rounded-md bg-muted/50 px-3 py-2">
      <div className="flex flex-col">
        <span className={`text-sm ${bold ? "font-semibold" : ""}`}>{label}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      <span className={`text-sm ${bold ? "font-semibold" : "font-medium"} ${negative ? "text-destructive" : ""}`}>
        {value}
      </span>
    </div>
  )
}

function Divider() {
  return <div className="h-px bg-border" />
}

function numOr(v: unknown, fallback: number): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

function boolOr(v: unknown, fallback: boolean): boolean {
  if (v === null || v === undefined) return fallback
  return !!v
}

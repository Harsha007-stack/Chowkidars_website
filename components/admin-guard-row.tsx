"use client"

import { useMemo, useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { deleteGuard, updateGuard } from "@/app/admin/actions"
import { Check, ChevronDown, Loader2, Trash2 } from "lucide-react"
import { INDIAN_BANKS_SORTED } from "@/lib/banks"
import { GenerateIdCardDialog } from "@/components/generate-id-card-dialog"
import { GuardApplicationDownloadButton } from "@/components/guard-application-download-button"
import type { GuardApplicationPdfData } from "@/lib/generate-guard-application-pdf"

type Site = { id: string; site_name: string }

export type AdminGuardRowData = {
  id: string
  full_name: string | null
  employee_id_number: string | null
  aadhaar_number: string | null
  pan_number: string | null
  gender: "Male" | "Female" | null
  blood_group: string | null
  phone: string | null
  communication_address: string | null
  permanent_address: string | null
  email: string | null
  upi_id: string | null
  site_id: string | null
  site_address?: string | null
  base_salary: number
  shift_start: string | null
  date_of_joining: string | null
  date_of_birth: string | null
  leave_encashment_enabled: boolean
  shift_end: string | null

  // Employee details
  epf_uan: string | null
  esi_number: string | null
  bank_account_number: string | null
  bank_ifsc: string | null
  bank_name: string | null

  // Earnings structure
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

  // Employee deductions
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

  // Employer contributions
  employer_epf_percent: number
  employer_epf_enabled: boolean
  employer_eps_percent: number
  employer_eps_enabled: boolean
  employer_esi_percent: number
  employer_esi_enabled: boolean

  // OT and Weekly Off
  ot_hours: number
  ot_rate: number
  weekly_off_days: number
}

type FormState = {
  full_name: string
  employee_id_number: string
  aadhaar_number: string
  pan_number: string
  gender: string
  blood_group: string
  phone: string
  communication_address: string
  permanent_address: string
  upi_id: string
  site_id: string
  base_salary: string
  shift_start: string
  shift_end: string
  date_of_joining: string
  date_of_birth: string
  leave_encashment_enabled: boolean

  epf_uan: string
  esi_number: string
  bank_account_number: string
  bank_ifsc: string
  bank_name: string

  basic_percent: string
  da_percent: string
  da_enabled: boolean
  hra_percent: string
  hra_enabled: boolean
  lta_percent: string
  lta_enabled: boolean
  special_allowance_percent: string
  special_allowance_enabled: boolean
  bonus_percent: string
  bonus_enabled: boolean

  epf_percent: string
  epf_enabled: boolean
  esi_percent: string
  esi_enabled: boolean
  edli_percent: string
  edli_enabled: boolean
  pt_amount: string
  pt_enabled: boolean
  other_deduction: string
  other_deduction_enabled: boolean

  employer_epf_percent: string
  employer_epf_enabled: boolean
  employer_eps_percent: string
  employer_eps_enabled: boolean
  employer_esi_percent: string
  employer_esi_enabled: boolean

  ot_hours: string
  ot_rate: string
  weekly_off_days: string
}

function initialState(g: AdminGuardRowData): FormState {
  return {
    full_name: g.full_name ?? "",
    employee_id_number: g.employee_id_number ?? "",
    aadhaar_number: g.aadhaar_number ?? "",
    pan_number: g.pan_number ?? "",
    gender: g.gender ?? "Male",
    blood_group: g.blood_group ?? "",
    phone: g.phone ?? "",
    communication_address: g.communication_address ?? "",
    permanent_address: g.permanent_address ?? "",
    upi_id: g.upi_id ?? "",
    site_id: g.site_id ?? "",
    base_salary: String(g.base_salary ?? 0),
    shift_start: g.shift_start ?? "",
    shift_end: g.shift_end ?? "",
    date_of_joining: g.date_of_joining ?? "",
    date_of_birth: g.date_of_birth ?? "",
    leave_encashment_enabled: g.leave_encashment_enabled ?? false,

    epf_uan: g.epf_uan ?? "",
    esi_number: g.esi_number ?? "",
    bank_account_number: g.bank_account_number ?? "",
    bank_ifsc: g.bank_ifsc ?? "",
    bank_name: g.bank_name ?? "",

    basic_percent: String(g.basic_percent ?? 30),
    da_percent: String(g.da_percent ?? 10),
    da_enabled: !!g.da_enabled,
    hra_percent: String(g.hra_percent ?? 20),
    hra_enabled: !!g.hra_enabled,
    lta_percent: String(g.lta_percent ?? 10),
    lta_enabled: !!g.lta_enabled,
    special_allowance_percent: String(g.special_allowance_percent ?? 20),
    special_allowance_enabled: !!g.special_allowance_enabled,
    bonus_percent: String(g.bonus_percent ?? 10),
    bonus_enabled: !!g.bonus_enabled,

    epf_percent: String(g.epf_percent ?? 12),
    epf_enabled: !!g.epf_enabled,
    esi_percent: String(g.esi_percent ?? 0.75),
    esi_enabled: !!g.esi_enabled,
    edli_percent: String(g.edli_percent ?? 1),
    edli_enabled: !!g.edli_enabled,
    pt_amount: String(g.pt_amount ?? 200),
    pt_enabled: !!g.pt_enabled,
    other_deduction: String(g.other_deduction ?? 0),
    other_deduction_enabled: !!g.other_deduction_enabled,

    employer_epf_percent: String(g.employer_epf_percent ?? 3.67),
    employer_epf_enabled: g.employer_epf_enabled ?? true,
    employer_eps_percent: String(g.employer_eps_percent ?? 8.33),
    employer_eps_enabled: g.employer_eps_enabled ?? true,
    employer_esi_percent: String(g.employer_esi_percent ?? 3.25),
    employer_esi_enabled: g.employer_esi_enabled ?? true,

    ot_hours: String(g.ot_hours ?? 0),
    ot_rate: String(g.ot_rate ?? 120),
    weekly_off_days: String(g.weekly_off_days ?? 0),
  }
}

const num = (s: string) => {
  const n = Number(s)
  return Number.isFinite(n) ? n : 0
}

const formatINR = (n: number) =>
  `₹${Math.round(n).toLocaleString("en-IN")}`

export function AdminGuardRow({
  guard,
  sites,
}: {
  guard: AdminGuardRowData
  sites: Site[]
}) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [isDeleting, startDelete] = useTransition()
  const [saved, setSaved] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(() => initialState(guard))

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  // Live computed amounts so admin sees ₹ next to every percentage as they type.
  const computed = useMemo(() => {
    const base = num(form.base_salary)
    const basic = base * (num(form.basic_percent) / 100)
    const da = form.da_enabled ? basic * (num(form.da_percent) / 100) : 0
    const hra = form.hra_enabled ? basic * (num(form.hra_percent) / 100) : 0
    const lta = form.lta_enabled ? basic * (num(form.lta_percent) / 100) : 0
    const special = form.special_allowance_enabled
      ? basic * (num(form.special_allowance_percent) / 100)
      : 0
    const bonus = form.bonus_enabled ? basic * (num(form.bonus_percent) / 100) : 0
    const epf = form.epf_enabled ? (basic + da) * (num(form.epf_percent) / 100) : 0
    const esi = form.esi_enabled ? base * (num(form.esi_percent) / 100) : 0
    const edli = form.edli_enabled ? (basic + da) * (num(form.edli_percent) / 100) : 0
    const empEpf = form.employer_epf_enabled ? (basic + da) * (num(form.employer_epf_percent) / 100) : 0
    const empEps = form.employer_eps_enabled ? (basic + da) * (num(form.employer_eps_percent) / 100) : 0
    const empEsi = form.employer_esi_enabled ? base * (num(form.employer_esi_percent) / 100) : 0
    return { base, basic, da, hra, lta, special, bonus, epf, esi, edli, empEpf, empEps, empEsi }
  }, [form])

  const currentSite = sites.find((s) => s.id === form.site_id)?.site_name ?? "Unassigned"
  const residualAllowance = Math.max(
    0,
    computed.base - computed.basic - computed.da - computed.hra - computed.lta - computed.special - computed.bonus,
  )
  const otherEmployeeDeductions =
    computed.edli +
    (form.pt_enabled ? num(form.pt_amount) : 0) +
    (form.other_deduction_enabled ? num(form.other_deduction) : 0)
  const applicationData: GuardApplicationPdfData = {
    applicationNumber: form.employee_id_number.trim() || guard.id.slice(0, 12),
    fullName: form.full_name,
    dateOfBirth: form.date_of_birth,
    gender: form.gender,
    phone: form.phone,
    communicationAddress: form.communication_address,
    permanentAddress: form.permanent_address,
    aadhaarNumber: form.aadhaar_number,
    panNumber: form.pan_number,
    basicAndDa: computed.basic + computed.da,
    specialOtherAllowance: computed.lta + computed.special + computed.bonus + residualAllowance,
    employeePf: computed.epf,
    otherDeductions: otherEmployeeDeductions,
    overtimeRate: num(form.ot_rate),
    hra: computed.hra,
    grossMonthlySalary: computed.base,
    employeeEsi: computed.esi,
    netTakeHome: Math.max(0, computed.base - computed.epf - computed.esi - otherEmployeeDeductions),
    paymentMode: form.upi_id.trim() ? "UPI" : guard.bank_account_number ? "BANK TRANSFER" : "",
  }

  const handleDelete = () => {
    setDeleteError(null)
    startDelete(async () => {
      const res = await deleteGuard(guard.id)
      if (!res.ok) setDeleteError(res.error)
    })
  }

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData()
    fd.set("id", guard.id)
  fd.set("full_name", form.full_name)
  fd.set("employee_id_number", form.employee_id_number)
  fd.set("aadhaar_number", form.aadhaar_number)
  fd.set("pan_number", form.pan_number)
  fd.set("gender", form.gender)
  fd.set("blood_group", form.blood_group)
    fd.set("phone", form.phone)
    fd.set("communication_address", form.communication_address)
    fd.set("permanent_address", form.permanent_address)
    fd.set("upi_id", form.upi_id)
    fd.set("site_id", form.site_id)
    fd.set("base_salary", form.base_salary)
    fd.set("shift_start", form.shift_start)
    fd.set("shift_end", form.shift_end)
    fd.set("date_of_joining", form.date_of_joining)
    fd.set("date_of_birth", form.date_of_birth)
    fd.set("leave_encashment_enabled", form.leave_encashment_enabled ? "on" : "off")
    fd.set("epf_uan", form.epf_uan)
    fd.set("esi_number", form.esi_number)
    fd.set("bank_account_number", form.bank_account_number)
    fd.set("bank_ifsc", form.bank_ifsc)
    fd.set("bank_name", form.bank_name)
    fd.set("basic_percent", form.basic_percent)
    fd.set("da_percent", form.da_percent)
    if (form.da_enabled) fd.set("da_enabled", "on")
    fd.set("hra_percent", form.hra_percent)
    if (form.hra_enabled) fd.set("hra_enabled", "on")
    fd.set("lta_percent", form.lta_percent)
    if (form.lta_enabled) fd.set("lta_enabled", "on")
    fd.set("special_allowance_percent", form.special_allowance_percent)
    if (form.special_allowance_enabled) fd.set("special_allowance_enabled", "on")
    fd.set("bonus_percent", form.bonus_percent)
    if (form.bonus_enabled) fd.set("bonus_enabled", "on")
    fd.set("epf_percent", form.epf_percent)
    if (form.epf_enabled) fd.set("epf_enabled", "on")
    fd.set("esi_percent", form.esi_percent)
    if (form.esi_enabled) fd.set("esi_enabled", "on")
    fd.set("edli_percent", form.edli_percent)
    if (form.edli_enabled) fd.set("edli_enabled", "on")
    fd.set("pt_amount", form.pt_amount)
    if (form.pt_enabled) fd.set("pt_enabled", "on")
    fd.set("other_deduction", form.other_deduction)
    if (form.other_deduction_enabled) fd.set("other_deduction_enabled", "on")
    fd.set("employer_epf_percent", form.employer_epf_percent)
    if (form.employer_epf_enabled) fd.set("employer_epf_enabled", "on")
    fd.set("employer_eps_percent", form.employer_eps_percent)
    if (form.employer_eps_enabled) fd.set("employer_eps_enabled", "on")
    fd.set("employer_esi_percent", form.employer_esi_percent)
    if (form.employer_esi_enabled) fd.set("employer_esi_enabled", "on")
    fd.set("ot_hours", form.ot_hours)
    fd.set("ot_rate", form.ot_rate)
    fd.set("weekly_off_days", form.weekly_off_days)

    startTransition(async () => {
      const res = await updateGuard(fd)
      if (res.ok) {
        setSaved(true)
        setTimeout(() => setSaved(false), 1500)
        setOpen(false)
      }
    })
  }

  const shiftLabel =
    form.shift_start && form.shift_end
      ? `${formatTime(form.shift_start)} – ${formatTime(form.shift_end)}`
      : null

  return (
    <li className="px-4 py-3 md:px-6">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{form.full_name || "Unnamed"}</p>
          <p className="truncate text-xs text-muted-foreground">
            {form.employee_id_number || "No ID"} · {form.gender || "—"} · {guard.email ?? "—"} · {currentSite} · ₹{Number(form.base_salary || 0).toLocaleString("en-IN")}
            {shiftLabel ? ` · ${shiftLabel}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <GenerateIdCardDialog guard={guard} />
          <Button
          variant="outline"
          size="sm"
          className="gap-1.5 bg-transparent"
          onClick={() => setOpen((v) => !v)}
        >
          {saved ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
          )}
          {saved ? "Saved" : open ? "Close" : "Edit"}
          </Button>
        </div>
      </div>

      {open && (
        <form
          onSubmit={onSubmit}
          className="mt-4 grid gap-4 rounded-md border border-border bg-muted/40 p-3 md:p-4"
        >
          {/* Identity / posting */}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id={`employee-id-${guard.id}`} label="Employee ID">
              <Input id={`employee-id-${guard.id}`} value={form.employee_id_number} onChange={(e) => set("employee_id_number", e.target.value)} placeholder="EMP-001" />
            </Field>
            <Field id={`aadhaar-${guard.id}`} label="Aadhaar number">
  <Input id={`aadhaar-${guard.id}`} value={form.aadhaar_number} onChange={(e) => set("aadhaar_number", e.target.value)} placeholder="12-digit Aadhaar number" />
  </Field>
  <Field id={`pan-${guard.id}`} label="PAN card number">
  <Input id={`pan-${guard.id}`} value={form.pan_number} onChange={(e) => set("pan_number", e.target.value.toUpperCase())} placeholder="ABCDE1234F" />
  </Field>
  <Field id={`gender-${guard.id}`} label="Gender">
              <select id={`gender-${guard.id}`} value={form.gender} onChange={(e) => set("gender", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </Field>
            <Field id={`name-${guard.id}`} label="Full name">
              <Input
                id={`name-${guard.id}`}
                value={form.full_name}
                onChange={(e) => set("full_name", e.target.value)}
              />
            </Field>
            <Field id={`blood-group-${guard.id}`} label="Blood group">
              <select
                id={`blood-group-${guard.id}`}
                value={form.blood_group}
                onChange={(e) => set("blood_group", e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">— Select blood group —</option>
                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((group) => (
                  <option key={group} value={group}>{group}</option>
                ))}
              </select>
            </Field>
            <Field id={`phone-${guard.id}`} label="Phone">
              <Input
                id={`phone-${guard.id}`}
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
            </Field>
            <Field id={`upi-${guard.id}`} label="UPI ID">
              <Input
                id={`upi-${guard.id}`}
                name="upi_id"
                placeholder="e.g., yourname@upi"
                value={form.upi_id}
                onChange={(e) => set("upi_id", e.target.value)}
              />
            </Field>
            <Field id={`site-${guard.id}`} label="Assigned site">
              <select
                id={`site-${guard.id}`}
                value={form.site_id}
                onChange={(e) => set("site_id", e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">— Unassigned —</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.site_name}
                  </option>
                ))}
              </select>
            </Field>
            <Field id={`salary-${guard.id}`} label="Base salary (₹)">
              <Input
                id={`salary-${guard.id}`}
                type="number"
                min={0}
                step={100}
                value={form.base_salary}
                onChange={(e) => set("base_salary", e.target.value)}
              />
            </Field>
            <Field id={`shift-start-${guard.id}`} label="Shift start">
              <Input
                id={`shift-start-${guard.id}`}
                type="time"
                value={form.shift_start}
                onChange={(e) => set("shift_start", e.target.value)}
              />
            </Field>
            <Field id={`shift-end-${guard.id}`} label="Shift end">
              <Input
                id={`shift-end-${guard.id}`}
                type="time"
                value={form.shift_end}
                onChange={(e) => set("shift_end", e.target.value)}
              />
            </Field>
            <Field id={`date-of-joining-${guard.id}`} label="Date of joining">
              <Input
                id={`date-of-joining-${guard.id}`}
                type="date"
                value={form.date_of_joining}
                onChange={(e) => set("date_of_joining", e.target.value)}
              />
            </Field>
            <Field id={`date-of-birth-${guard.id}`} label="Date of birth">
              <Input
                id={`date-of-birth-${guard.id}`}
                type="date"
                value={form.date_of_birth}
                onChange={(e) => set("date_of_birth", e.target.value)}
              />
            </Field>
            <Field id={`leave-encashment-${guard.id}`} label="Leave encashment on payslip">
              <select
                id={`leave-encashment-${guard.id}`}
                value={form.leave_encashment_enabled ? "yes" : "no"}
                onChange={(e) => set("leave_encashment_enabled", e.target.value === "yes")}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </Field>
            <Field id={`ot-hours-${guard.id}`} label="OT Hours">
              <Input
                id={`ot-hours-${guard.id}`}
                type="number"
                min={0}
                step={0.5}
                value={form.ot_hours}
                onChange={(e) => set("ot_hours", e.target.value)}
                placeholder="e.g., 2"
              />
            </Field>
            <Field id={`ot-rate-${guard.id}`} label="OT Rate (₹/hour)">
              <Input
                id={`ot-rate-${guard.id}`}
                type="number"
                min={0}
                step={10}
                value={form.ot_rate}
                onChange={(e) => set("ot_rate", e.target.value)}
                placeholder="e.g., 120"
              />
            </Field>
            <Field id={`weekly-off-${guard.id}`} label="Weekly Off Days">
              <Input
                id={`weekly-off-${guard.id}`}
                type="number"
                min={0}
                max={7}
                step={0.5}
                value={form.weekly_off_days}
                onChange={(e) => set("weekly_off_days", e.target.value)}
                placeholder="e.g., 2"
              />
            </Field>
          </div>

          <Section title="Addresses" subtitle="Store the guard’s current communication and permanent addresses.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id={`communication-address-${guard.id}`} label="Communication address">
                <textarea
                  id={`communication-address-${guard.id}`}
                  value={form.communication_address}
                  onChange={(e) => set("communication_address", e.target.value)}
                  rows={3}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Current address for communication"
                />
              </Field>
              <Field id={`permanent-address-${guard.id}`} label="Permanent address">
                <textarea
                  id={`permanent-address-${guard.id}`}
                  value={form.permanent_address}
                  onChange={(e) => set("permanent_address", e.target.value)}
                  rows={3}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Permanent residential address"
                />
              </Field>
            </div>
          </Section>

          {/* Employee details */}
          <Section title="Employee details" subtitle="Statutory information for payroll.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id={`epf-uan-${guard.id}`} label="EPF UAN number">
                <Input
                  id={`epf-uan-${guard.id}`}
                  value={form.epf_uan}
                  onChange={(e) => set("epf_uan", e.target.value)}
                  placeholder="e.g., 101ABC12345"
                />
              </Field>
              <Field id={`esi-${guard.id}`} label="ESI number">
                <Input
                  id={`esi-${guard.id}`}
                  value={form.esi_number}
                  onChange={(e) => set("esi_number", e.target.value)}
                  placeholder="e.g., 35ABC1234567"
                />
              </Field>
              <Field id={`bank-name-${guard.id}`} label="Bank name">
                <select
                  id={`bank-name-${guard.id}`}
                  value={form.bank_name}
                  onChange={(e) => set("bank_name", e.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">— Select Bank —</option>
                  {INDIAN_BANKS_SORTED.map((bank: string) => (
                    <option key={bank} value={bank}>
                      {bank}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id={`bank-ifsc-${guard.id}`} label="Bank IFSC code">
                <Input
                  id={`bank-ifsc-${guard.id}`}
                  value={form.bank_ifsc}
                  onChange={(e) => set("bank_ifsc", e.target.value)}
                  placeholder="e.g., HDFC0001234"
                />
              </Field>
              <Field id={`bank-acc-${guard.id}`} label="Bank account number">
                <Input
                  id={`bank-acc-${guard.id}`}
                  value={form.bank_account_number}
                  onChange={(e) => set("bank_account_number", e.target.value)}
                  placeholder="e.g., 12345678901234"
                />
              </Field>
            </div>
          </Section>

          {/* Earnings structure */}
          <Section title="Earnings structure" subtitle="Basic is a % of gross. Other components are % of Basic.">
            <PercentRow
              id={`basic-${guard.id}`}
              label="Basic"
              hint="% of gross"
              value={form.basic_percent}
              onChange={(v) => set("basic_percent", v)}
              amount={computed.basic}
              alwaysOn
            />
            <PercentRow
              id={`da-${guard.id}`}
              label="DA (Dearness Allowance)"
              hint="% of Basic"
              value={form.da_percent}
              onChange={(v) => set("da_percent", v)}
              amount={computed.da}
              enabled={form.da_enabled}
              onToggle={(c) => set("da_enabled", c)}
            />
            <PercentRow
              id={`hra-${guard.id}`}
              label="HRA"
              hint="% of Basic"
              value={form.hra_percent}
              onChange={(v) => set("hra_percent", v)}
              amount={computed.hra}
              enabled={form.hra_enabled}
              onToggle={(c) => set("hra_enabled", c)}
            />
            <PercentRow
              id={`lta-${guard.id}`}
              label="LTA"
              hint="% of Basic"
              value={form.lta_percent}
              onChange={(v) => set("lta_percent", v)}
              amount={computed.lta}
              enabled={form.lta_enabled}
              onToggle={(c) => set("lta_enabled", c)}
            />
            <PercentRow
              id={`special-${guard.id}`}
              label="Special Allowance"
              hint="% of Basic"
              value={form.special_allowance_percent}
              onChange={(v) => set("special_allowance_percent", v)}
              amount={computed.special}
              enabled={form.special_allowance_enabled}
              onToggle={(c) => set("special_allowance_enabled", c)}
            />
            <PercentRow
              id={`bonus-${guard.id}`}
              label="Bonus"
              hint="% of Basic"
              value={form.bonus_percent}
              onChange={(v) => set("bonus_percent", v)}
              amount={computed.bonus}
              enabled={form.bonus_enabled}
              onToggle={(c) => set("bonus_enabled", c)}
            />
            <p className="text-xs text-muted-foreground">
              Anything left after the components above is paid out as <span className="font-medium">Other
              Allowance</span> so the earnings always sum to gross.
            </p>
          </Section>

          {/* Employee deductions */}
          <Section title="Employee deductions" subtitle="Subtracted from the guard&apos;s earned amount.">
            <PercentRow
              id={`epf-${guard.id}`}
              label="EPF"
              hint="% of Basic + DA"
              value={form.epf_percent}
              onChange={(v) => set("epf_percent", v)}
              amount={computed.epf}
              enabled={form.epf_enabled}
              onToggle={(c) => set("epf_enabled", c)}
            />
            <PercentRow
              id={`esi-${guard.id}`}
              label="ESI"
              hint="% of Gross"
              value={form.esi_percent}
              onChange={(v) => set("esi_percent", v)}
              amount={computed.esi}
              enabled={form.esi_enabled}
              onToggle={(c) => set("esi_enabled", c)}
            />
            <PercentRow
              id={`edli-${guard.id}`}
              label="EDLI (Deposit Linked Insurance)"
              hint="% of Basic + DA"
              value={form.edli_percent}
              onChange={(v) => set("edli_percent", v)}
              amount={computed.edli}
              enabled={form.edli_enabled}
              onToggle={(c) => set("edli_enabled", c)}
            />
            <AmountRow
              id={`pt-${guard.id}`}
              label="Professional Tax"
              hint="Flat amount in ₹"
              value={form.pt_amount}
              onChange={(v) => set("pt_amount", v)}
              enabled={form.pt_enabled}
              onToggle={(c) => set("pt_enabled", c)}
            />
            <AmountRow
              id={`other-${guard.id}`}
              label="Other deduction"
              hint="Flat amount in ₹"
              value={form.other_deduction}
              onChange={(v) => set("other_deduction", v)}
              enabled={form.other_deduction_enabled}
              onToggle={(c) => set("other_deduction_enabled", c)}
            />
          </Section>

          {/* Employer contributions */}
          <Section
            title="Employer contributions"
            subtitle="Shown on payslip for transparency. Not deducted from take-home."
          >
            <PercentRow
              id={`emp-epf-${guard.id}`}
              label="Employer EPF"
              hint="% of Basic + DA"
              value={form.employer_epf_percent}
              onChange={(v) => set("employer_epf_percent", v)}
              amount={computed.empEpf}
              enabled={form.employer_epf_enabled}
              onToggle={(c) => set("employer_epf_enabled", c)}
            />
            <PercentRow
              id={`emp-eps-${guard.id}`}
              label="Employer EPS"
              hint="% of Basic + DA"
              value={form.employer_eps_percent}
              onChange={(v) => set("employer_eps_percent", v)}
              amount={computed.empEps}
              enabled={form.employer_eps_enabled}
              onToggle={(c) => set("employer_eps_enabled", c)}
            />
            <PercentRow
              id={`emp-esi-${guard.id}`}
              label="Employer ESI"
              hint="% of Gross"
              value={form.employer_esi_percent}
              onChange={(v) => set("employer_esi_percent", v)}
              amount={computed.empEsi}
              enabled={form.employer_esi_enabled}
              onToggle={(c) => set("employer_esi_enabled", c)}
            />
          </Section>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="gap-2 border-red-200 bg-transparent text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/50 dark:hover:bg-red-950/30"
                  disabled={isDeleting}
                >
                  {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  Remove guard
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remove {form.full_name || "this guard"}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently deletes their account, attendance history, and salary data. This action cannot be
                    undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                {deleteError && (
                  <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-400">
                    {deleteError}
                  </p>
                )}
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={(e) => {
                      e.preventDefault()
                      handleDelete()
                    }}
                    disabled={isDeleting}
                    className="bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500"
                  >
                    {isDeleting ? "Removing..." : "Yes, remove"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <div className="flex flex-col gap-2 sm:flex-row">
              <GuardApplicationDownloadButton data={applicationData} />
              <Button type="submit" disabled={isPending} className="gap-2">
                {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save changes
              </Button>
            </div>
          </div>
        </form>
      )}
    </li>
  )
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  )
}

function Section({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
}) {
  return (
    <div className="grid gap-2 rounded-md border border-dashed border-border bg-background/40 p-3">
      <div>
        <p className="text-sm font-semibold">{title}</p>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="grid gap-2">{children}</div>
    </div>
  )
}

function PercentRow({
  id,
  label,
  hint,
  value,
  onChange,
  amount,
  enabled,
  onToggle,
  alwaysOn,
}: {
  id: string
  label: string
  hint: string
  value: string
  onChange: (v: string) => void
  amount: number
  enabled?: boolean
  onToggle?: (checked: boolean) => void
  alwaysOn?: boolean
}) {
  const dim = !alwaysOn && enabled === false
  return (
    <div
      className={`flex flex-col gap-2 border-b border-dashed border-border/60 pb-3 last:border-b-0 last:pb-0 sm:grid sm:grid-cols-[1fr_auto_auto_auto] sm:items-center sm:gap-3 sm:border-b-0 sm:pb-0 ${
        dim ? "opacity-50" : ""
      }`}
    >
      <div className="min-w-0 pr-2">
        <Label htmlFor={id} className="text-sm font-medium">
          {label}
        </Label>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="flex items-center gap-2 sm:contents">
        <div className="flex flex-1 items-center gap-2 sm:flex-none sm:contents">
          <Input
            id={id}
            type="number"
            min={0}
            max={100}
            step={0.01}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="h-9 w-16 flex-1 text-right tabular-nums sm:w-20"
            aria-label={`${label} percent`}
          />
          <span className="whitespace-nowrap text-right text-xs font-medium tabular-nums text-foreground sm:w-24 sm:text-sm">
            {formatINR(dim ? 0 : amount)}
          </span>
        </div>
        {alwaysOn ? (
          <span className="whitespace-nowrap text-right text-xs text-muted-foreground">always</span>
        ) : (
          <label className="inline-flex cursor-pointer items-center justify-end gap-1.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={!!enabled}
              onChange={(e) => onToggle?.(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-emerald-600"
            />
            <span className="whitespace-nowrap">On</span>
          </label>
        )}
      </div>
    </div>
  )
}

function AmountRow({
  id,
  label,
  hint,
  value,
  onChange,
  enabled,
  onToggle,
}: {
  id: string
  label: string
  hint: string
  value: string
  onChange: (v: string) => void
  enabled: boolean
  onToggle: (checked: boolean) => void
}) {
  const dim = !enabled
  return (
    <div
      className={`flex flex-col gap-2 border-b border-dashed border-border/60 pb-3 last:border-b-0 last:pb-0 sm:grid sm:grid-cols-[1fr_auto_auto_auto] sm:items-center sm:gap-3 sm:border-b-0 sm:pb-0 ${
        dim ? "opacity-50" : ""
      }`}
    >
      <div className="min-w-0 pr-2">
        <Label htmlFor={id} className="text-sm font-medium">
          {label}
        </Label>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="flex items-center gap-2 sm:contents">
        <div className="flex flex-1 items-center gap-2 sm:flex-none sm:contents">
          <Input
            id={id}
            type="number"
            min={0}
            step={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="h-9 w-16 flex-1 text-right tabular-nums sm:w-20"
            aria-label={`${label} amount`}
          />
          <span className="whitespace-nowrap text-right text-xs font-medium tabular-nums text-foreground sm:w-24 sm:text-sm">
            {formatINR(dim ? 0 : num(value))}
          </span>
        </div>
        <label className="inline-flex cursor-pointer items-center justify-end gap-1.5 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => onToggle(e.target.checked)}
            className="h-4 w-4 rounded border-input accent-emerald-600"
          />
          <span>On</span>
        </label>
      </div>
    </div>
  )
}

function formatTime(t: string) {
  const [hh, mm] = t.split(":")
  const d = new Date()
  d.setHours(Number(hh) || 0, Number(mm) || 0, 0, 0)
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
}

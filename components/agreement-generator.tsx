"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { createClient } from "@/lib/supabase/client"
import { Plus, Trash2 } from "lucide-react"
import { generateAgreementPdf, type AgreementPersonnel } from "@/lib/generate-agreement-pdf"

export type AgreementDraft = {
  refNo: string
  date: string
  companyClientName: string
  companyClientAddress: string
  companyRepresentative: string
  placeOfExecution: string
  companyGstin: string
  companyPsaNumber: string
  personnel: Personnel[]
  epfPercent: number
  epfEnabled: boolean
  esiPercent: number
  esiEnabled: boolean
  bonusPercent: number
  bonusEnabled: boolean
  leaveEncashmentPercent: number
  leaveEncashmentEnabled: boolean
  relieverPercent: number
  relieverEnabled: boolean
  ptAmount: number
  ptEnabled: boolean
  klwfAmount: number
  klwfEnabled: boolean
  agencyChargePercent: number
  agencyChargeEnabled: boolean
  gstPercent: number
  gstEnabled: boolean
  durationValue: number
  durationUnit: "Months" | "Years"
  commencementDate: string
  noticePeriod: string
  paymentDays: number
}

interface Personnel extends AgreementPersonnel {
  id: string
}

/** Compute the contract end date (inclusive) from a start date + duration. */
function computeEndDate(start: string, value: number, unit: "Months" | "Years"): string {
  if (!start || !value) return ""
  const d = new Date(start)
  if (unit === "Years") d.setFullYear(d.getFullYear() + value)
  else d.setMonth(d.getMonth() + value)
  d.setDate(d.getDate() - 1)
  return d.toISOString().split("T")[0]
}

function durationToText(value: number, unit: "Months" | "Years"): string {
  const numberWords = ["ZERO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "ELEVEN", "TWELVE"]
  const word = value <= 12 ? numberWords[value] : String(value)
  const unitLabel = value === 1 ? unit.replace(/s$/, "") : unit
  return `${word} (${value}) ${unitLabel.toUpperCase()}`
}

export function AgreementGenerator({ initialDraft = {} }: { initialDraft?: Partial<AgreementDraft> }) {
  const [loading, setLoading] = useState(false)

  // Agreement Details
  const [refNo, setRefNo] = useState(initialDraft.refNo ?? "CSS/AGR/2026/")
  const [date, setDate] = useState(initialDraft.date ?? new Date().toISOString().split("T")[0])
  const [companyClientName, setCompanyClientName] = useState(initialDraft.companyClientName ?? "")
  const [companyClientAddress, setCompanyClientAddress] = useState(initialDraft.companyClientAddress ?? "")
  const [companyRepresentative, setCompanyRepresentative] = useState(initialDraft.companyRepresentative ?? "its Authorised Signatory")
  const [placeOfExecution, setPlaceOfExecution] = useState(initialDraft.placeOfExecution ?? "Bangalore")

  // Company (Agency) Details
  const [companyName] = useState("Chowkidar Security Services")
  const [companyGstin, setCompanyGstin] = useState(initialDraft.companyGstin ?? "29AYXPK8208K2ZH")
  const [companyPsaNumber, setCompanyPsaNumber] = useState(initialDraft.companyPsaNumber ?? "PSA/L/179/KA/2026/JUL/3/1660")

  // Personnel
  const [personnel, setPersonnel] = useState<Personnel[]>(initialDraft.personnel ?? [
    {
      id: "1",
      label: "Security Guard",
      qty: 1,
      basic: 15743,
      vda: 3254,
      hra: 0,
      washingAllowance: 300,
    },
  ])

  // Statutory Contributions & Charges
  const [epfPercent, setEpfPercent] = useState(initialDraft.epfPercent ?? 13)
  const [epfEnabled, setEpfEnabled] = useState(initialDraft.epfEnabled ?? true)
  const [esiPercent, setEsiPercent] = useState(initialDraft.esiPercent ?? 3.25)
  const [esiEnabled, setEsiEnabled] = useState(initialDraft.esiEnabled ?? true)
  const [bonusPercent, setBonusPercent] = useState(initialDraft.bonusPercent ?? 8.33)
  const [bonusEnabled, setBonusEnabled] = useState(initialDraft.bonusEnabled ?? true)
  const [leaveEncashmentPercent, setLeaveEncashmentPercent] = useState(initialDraft.leaveEncashmentPercent ?? 4.81)
  const [leaveEncashmentEnabled, setLeaveEncashmentEnabled] = useState(initialDraft.leaveEncashmentEnabled ?? true)
  const [relieverPercent, setRelieverPercent] = useState(initialDraft.relieverPercent ?? 16.67)
  const [relieverEnabled, setRelieverEnabled] = useState(initialDraft.relieverEnabled ?? true)
  const [ptAmount, setPtAmount] = useState(initialDraft.ptAmount ?? 200)
  const [ptEnabled, setPtEnabled] = useState(initialDraft.ptEnabled ?? true)
  const [klwfAmount, setKlwfAmount] = useState(initialDraft.klwfAmount ?? 100)
  const [klwfEnabled, setKlwfEnabled] = useState(initialDraft.klwfEnabled ?? true)
  const [agencyChargePercent, setAgencyChargePercent] = useState(initialDraft.agencyChargePercent ?? 10)
  const [agencyChargeEnabled, setAgencyChargeEnabled] = useState(initialDraft.agencyChargeEnabled ?? true)
  const [gstPercent, setGstPercent] = useState(initialDraft.gstPercent ?? 18)
  const [gstEnabled, setGstEnabled] = useState(initialDraft.gstEnabled ?? true)

  // Contract Term
  const [durationValue, setDurationValue] = useState(initialDraft.durationValue ?? 1)
  const [durationUnit, setDurationUnit] = useState<"Months" | "Years">(initialDraft.durationUnit ?? "Years")
  const [commencementDate, setCommencementDate] = useState(initialDraft.commencementDate ?? new Date().toISOString().split("T")[0])
  const [noticePeriod, setNoticePeriod] = useState(initialDraft.noticePeriod ?? "One (1) Calendar Month's")
  const [paymentDays, setPaymentDays] = useState(initialDraft.paymentDays ?? 7)

  useEffect(() => {
    const draft: AgreementDraft = {
      refNo, date, companyClientName, companyClientAddress, companyRepresentative, placeOfExecution,
      companyGstin, companyPsaNumber, personnel,
      epfPercent, epfEnabled, esiPercent, esiEnabled,
      bonusPercent, bonusEnabled, leaveEncashmentPercent, leaveEncashmentEnabled,
      relieverPercent, relieverEnabled, ptAmount, ptEnabled,
      klwfAmount, klwfEnabled, agencyChargePercent, agencyChargeEnabled, gstPercent, gstEnabled,
      durationValue, durationUnit, commencementDate, noticePeriod, paymentDays,
    }
    const timer = window.setTimeout(async () => {
      const supabase = createClient()
      const { data: auth } = await supabase.auth.getUser()
      if (!auth.user) return
      const { error } = await supabase.from("admin_settings").upsert({
        id: auth.user.id,
        agreement_draft: draft,
      })
      if (error) console.error("[v0] Failed to save agreement draft:", error.message)
    }, 500)
    return () => window.clearTimeout(timer)
  }, [refNo, date, companyClientName, companyClientAddress, companyRepresentative, placeOfExecution, companyGstin, companyPsaNumber, personnel, epfPercent, epfEnabled, esiPercent, esiEnabled, bonusPercent, bonusEnabled, leaveEncashmentPercent, leaveEncashmentEnabled, relieverPercent, relieverEnabled, ptAmount, ptEnabled, klwfAmount, klwfEnabled, agencyChargePercent, agencyChargeEnabled, gstPercent, gstEnabled, durationValue, durationUnit, commencementDate, noticePeriod, paymentDays])

  const handleAddPersonnel = () => {
    const newId = Math.max(...personnel.map((p) => parseInt(p.id)), 0) + 1
    setPersonnel([
      ...personnel,
      {
        id: String(newId),
        label: "New Personnel",
        qty: 1,
        basic: 15000,
        vda: 3000,
        hra: 0,
        washingAllowance: 300,
      },
    ])
  }

  const handleRemovePersonnel = (id: string) => {
    setPersonnel(personnel.filter((p) => p.id !== id))
  }

  const handlePersonnelChange = (id: string, field: keyof Personnel, value: any) => {
    setPersonnel(
      personnel.map((p) =>
        p.id === id
          ? {
              ...p,
              [field]: field === "label" || field === "dutyType" ? value : Number(value),
            }
          : p
      )
    )
  }

  const handleGenerateAgreement = async () => {
    if (!companyClientName.trim()) {
      alert("Please enter the client company name")
      return
    }
    if (!companyClientAddress.trim()) {
      alert("Please enter the client address")
      return
    }
    if (personnel.length === 0) {
      alert("Please add at least one personnel")
      return
    }

    setLoading(true)
    try {
      const addressLines = companyClientAddress.split("\n").filter((line) => line.trim())
      const endDate = computeEndDate(commencementDate, durationValue, durationUnit)

      const data = {
        refNo,
        date: new Date(date),
        companyClientName,
        companyClientAddressLines: addressLines,
        companyRepresentative,
        placeOfExecution,
        companyName,
        companyGstin,
        companyPsaNumber,
        personnel: personnel.map(({ id, ...rest }) => ({
          ...rest,
          epfPercent: epfEnabled ? epfPercent : 0,
          esiPercent: esiEnabled ? esiPercent : 0,
          statutoryBonusPercent: bonusEnabled ? bonusPercent : 0,
          leaveEncashmentPercent: leaveEncashmentEnabled ? leaveEncashmentPercent : 0,
          relieverChargePercent: relieverEnabled ? relieverPercent : 0,
          professionalTax: ptEnabled ? ptAmount : 0,
          klwf: klwfEnabled ? klwfAmount : 0,
          agencyServiceChargePercent: agencyChargeEnabled ? agencyChargePercent : 0,
        })),
        gstPercent: gstEnabled ? gstPercent : 0,
        durationText: durationToText(durationValue, durationUnit),
        commencementDate: new Date(commencementDate),
        endDate: new Date(endDate),
        noticePeriod,
        paymentDays,
        signatoryName: "Santosh Kale",
        signatoryDesignation: "Proprietor",
      }

      await generateAgreementPdf(data)
    } catch (error) {
      console.error("Error generating agreement:", error)
      alert("Error generating agreement: " + (error as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Agreement Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Ref. No</Label>
              <Input value={refNo} onChange={(e) => setRefNo(e.target.value)} />
            </div>
            <div>
              <Label>Date (of Agreement)</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>To Whom / Client Company</Label>
              <Input value={companyClientName} onChange={(e) => setCompanyClientName(e.target.value)} placeholder="e.g., Chowhan Ventures Pvt Ltd" />
            </div>
            <div>
              <Label>Represented By</Label>
              <Input value={companyRepresentative} onChange={(e) => setCompanyRepresentative(e.target.value)} placeholder="e.g., Director Contracts" />
            </div>
          </div>

          <div>
            <Label>Client Address (one line per row)</Label>
            <textarea
              value={companyClientAddress}
              onChange={(e) => setCompanyClientAddress(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              rows={3}
              placeholder={"1995, New 912, 7th Main Rd, behind the Bangalore Hospital,\n2nd Block, Jayanagar,\nBengaluru, Karnataka 560011"}
            />
          </div>

          <div>
            <Label>Place of Execution</Label>
            <Input value={placeOfExecution} onChange={(e) => setPlaceOfExecution(e.target.value)} placeholder="Bangalore" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Personnel & Salary Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-4">
            {personnel.map((p) => (
              <div key={p.id} className="border rounded-lg p-4 space-y-3">
                <div className="flex justify-between items-start">
                  <h3 className="font-semibold">{p.label}</h3>
                  {personnel.length > 1 && (
                    <button
                      onClick={() => handleRemovePersonnel(p.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <Label>Designation</Label>
                    <Input
                      value={p.label}
                      onChange={(e) => handlePersonnelChange(p.id, "label", e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Duty Type</Label>
                    <select
                      value={p.dutyType ?? "12 Hours"}
                      onChange={(e) => handlePersonnelChange(p.id, "dutyType", e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="12 Hours">12 Hours</option>
                      <option value="8 Hours">8 Hours</option>
                      <option value="General Duty">General Duty</option>
                    </select>
                  </div>
                  <div>
                    <Label>Qty (No. of Guards)</Label>
                    <Input
                      type="number"
                      value={p.qty}
                      onChange={(e) => handlePersonnelChange(p.id, "qty", e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-3">
                  <div>
                    <Label>Basic</Label>
                    <Input
                      type="number"
                      value={p.basic}
                      onChange={(e) => handlePersonnelChange(p.id, "basic", e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>VDA</Label>
                    <Input
                      type="number"
                      value={p.vda}
                      onChange={(e) => handlePersonnelChange(p.id, "vda", e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>HRA</Label>
                    <Input
                      type="number"
                      value={p.hra || 0}
                      onChange={(e) => handlePersonnelChange(p.id, "hra", e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Washing Allowance</Label>
                    <Input
                      type="number"
                      value={p.washingAllowance}
                      onChange={(e) => handlePersonnelChange(p.id, "washingAllowance", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Button onClick={handleAddPersonnel} variant="outline" className="w-full">
            <Plus className="w-4 h-4 mr-2" />
            Add Personnel Type
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Company Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>GSTIN</Label>
              <Input value={companyGstin} onChange={(e) => setCompanyGstin(e.target.value)} />
            </div>
            <div>
              <Label>PSA/L Number</Label>
              <Input value={companyPsaNumber} onChange={(e) => setCompanyPsaNumber(e.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Statutory Contributions & Charges</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input type="checkbox" id="agr-epf" checked={epfEnabled} onChange={(e) => setEpfEnabled(e.target.checked)} className="h-4 w-4" />
                <Label htmlFor="agr-epf" className="font-semibold cursor-pointer">Employee Provident Fund (EPF)</Label>
              </div>
              {epfEnabled && (
                <div className="flex gap-2">
                  <Input type="number" step="0.01" value={epfPercent} onChange={(e) => setEpfPercent(Number(e.target.value))} placeholder="13" />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input type="checkbox" id="agr-esi" checked={esiEnabled} onChange={(e) => setEsiEnabled(e.target.checked)} className="h-4 w-4" />
                <Label htmlFor="agr-esi" className="font-semibold cursor-pointer">Employee State Insurance (ESI)</Label>
              </div>
              {esiEnabled && (
                <div className="flex gap-2">
                  <Input type="number" step="0.01" value={esiPercent} onChange={(e) => setEsiPercent(Number(e.target.value))} placeholder="3.25" />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input type="checkbox" id="agr-bonus" checked={bonusEnabled} onChange={(e) => setBonusEnabled(e.target.checked)} className="h-4 w-4" />
                <Label htmlFor="agr-bonus" className="font-semibold cursor-pointer">Statutory Bonus (on Basic + VDA)</Label>
              </div>
              {bonusEnabled && (
                <div className="flex gap-2">
                  <Input type="number" step="0.01" value={bonusPercent} onChange={(e) => setBonusPercent(Number(e.target.value))} placeholder="8.33" />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input type="checkbox" id="agr-leave" checked={leaveEncashmentEnabled} onChange={(e) => setLeaveEncashmentEnabled(e.target.checked)} className="h-4 w-4" />
                <Label htmlFor="agr-leave" className="font-semibold cursor-pointer">Leave Encashment (on Basic + VDA)</Label>
              </div>
              {leaveEncashmentEnabled && (
                <div className="flex gap-2">
                  <Input type="number" step="0.01" value={leaveEncashmentPercent} onChange={(e) => setLeaveEncashmentPercent(Number(e.target.value))} placeholder="4.81" />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input type="checkbox" id="agr-reliever" checked={relieverEnabled} onChange={(e) => setRelieverEnabled(e.target.checked)} className="h-4 w-4" />
                <Label htmlFor="agr-reliever" className="font-semibold cursor-pointer">Reliever / Weekly-Off Charges (on Basic + VDA)</Label>
              </div>
              {relieverEnabled && (
                <div className="flex gap-2">
                  <Input type="number" step="0.01" value={relieverPercent} onChange={(e) => setRelieverPercent(Number(e.target.value))} placeholder="16.67" />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input type="checkbox" id="agr-pt" checked={ptEnabled} onChange={(e) => setPtEnabled(e.target.checked)} className="h-4 w-4" />
                <Label htmlFor="agr-pt" className="font-semibold cursor-pointer">Professional Tax</Label>
              </div>
              {ptEnabled && (
                <div className="flex gap-2">
                  <span className="text-sm text-muted-foreground pt-2">₹</span>
                  <Input type="number" value={ptAmount} onChange={(e) => setPtAmount(Number(e.target.value))} placeholder="200" />
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input type="checkbox" id="agr-klwf" checked={klwfEnabled} onChange={(e) => setKlwfEnabled(e.target.checked)} className="h-4 w-4" />
                <Label htmlFor="agr-klwf" className="font-semibold cursor-pointer">Karnataka Labour Welfare Fund (KLWF)</Label>
              </div>
              {klwfEnabled && (
                <div className="flex gap-2">
                  <span className="text-sm text-muted-foreground pt-2">₹</span>
                  <Input type="number" value={klwfAmount} onChange={(e) => setKlwfAmount(Number(e.target.value))} placeholder="100" />
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input type="checkbox" id="agr-agency" checked={agencyChargeEnabled} onChange={(e) => setAgencyChargeEnabled(e.target.checked)} className="h-4 w-4" />
                <Label htmlFor="agr-agency" className="font-semibold cursor-pointer">Agency Service Charge</Label>
              </div>
              {agencyChargeEnabled && (
                <div className="flex gap-2">
                  <Input type="number" step="0.01" value={agencyChargePercent} onChange={(e) => setAgencyChargePercent(Number(e.target.value))} placeholder="10" />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input type="checkbox" id="agr-gst" checked={gstEnabled} onChange={(e) => setGstEnabled(e.target.checked)} className="h-4 w-4" />
                <Label htmlFor="agr-gst" className="font-semibold cursor-pointer">GST</Label>
              </div>
              {gstEnabled && (
                <div className="flex gap-2">
                  <Input type="number" step="0.01" value={gstPercent} onChange={(e) => setGstPercent(Number(e.target.value))} placeholder="18" />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contract Term & Payment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label>Contract Duration</Label>
              <Input type="number" min={1} value={durationValue} onChange={(e) => setDurationValue(Number(e.target.value))} />
            </div>
            <div>
              <Label>Unit</Label>
              <select
                value={durationUnit}
                onChange={(e) => setDurationUnit(e.target.value as "Months" | "Years")}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="Months">Months</option>
                <option value="Years">Years</option>
              </select>
            </div>
            <div>
              <Label>Commencement Date</Label>
              <Input type="date" value={commencementDate} onChange={(e) => setCommencementDate(e.target.value)} />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            Contract runs {durationToText(durationValue, durationUnit)} — from{" "}
            {commencementDate ? new Date(commencementDate).toLocaleDateString("en-GB") : "—"} to{" "}
            {commencementDate
              ? new Date(computeEndDate(commencementDate, durationValue, durationUnit)).toLocaleDateString("en-GB")
              : "—"}
            .
          </p>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Termination Notice Period</Label>
              <Input value={noticePeriod} onChange={(e) => setNoticePeriod(e.target.value)} placeholder="One (1) Calendar Month's" />
            </div>
            <div>
              <Label>Payment Terms (working days from invoice)</Label>
              <Input type="number" min={1} value={paymentDays} onChange={(e) => setPaymentDays(Number(e.target.value))} placeholder="7" />
            </div>
          </div>
        </CardContent>
      </Card>

      <Button onClick={handleGenerateAgreement} disabled={loading} size="lg" className="w-full">
        {loading ? "Generating..." : "Generate & Download Agreement PDF"}
      </Button>
    </div>
  )
}

"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { createClient } from "@/lib/supabase/client"
import { Plus, Trash2 } from "lucide-react"
import { generateQuotationPdf, type QuotationPersonnel } from "@/lib/generate-quotation-pdf"

export type QuotationDraft = {
  refNo: string
  date: string
  toName: string
  toCompany: string
  toAddress: string
  subject: string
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
}

interface Personnel extends QuotationPersonnel {
  id: string
}

export function QuotationGenerator({ initialDraft = {} }: { initialDraft?: Partial<QuotationDraft> }) {
  const [loading, setLoading] = useState(false)

  // Letter Details
  const [refNo, setRefNo] = useState(initialDraft.refNo ?? "CSS/2026/")
  const [date, setDate] = useState(initialDraft.date ?? new Date().toISOString().split("T")[0])
  const [toName, setToName] = useState(initialDraft.toName ?? "The Manager")
  const [toCompany, setToCompany] = useState(initialDraft.toCompany ?? "")
  const [toAddress, setToAddress] = useState(initialDraft.toAddress ?? "")
  const [subject, setSubject] = useState(initialDraft.subject ?? "Proposal for Providing Manpower & Security Services.")

  // Company Details
  const [companyName] = useState("Chowkidar Security Services")
  const [companyGstin, setCompanyGstin] = useState(initialDraft.companyGstin ?? "29AYXPK8208K2ZH")
  const [companyPsaNumber, setCompanyPsaNumber] = useState(initialDraft.companyPsaNumber ?? "PSA/L/179/KA/2026/JUL/3/1660")

  // Personnel
  const [personnel, setPersonnel] = useState<Personnel[]>(initialDraft.personnel ?? [
    {
      id: "1",
      label: "Security Supervisor",
      qty: 1,
      basic: 16058,
      vda: 3254,
      hra: 0,
      washingAllowance: 500,
    },
    {
      id: "2",
      label: "Security Guard",
      qty: 1,
      basic: 15743,
      vda: 3254,
      hra: 0,
      washingAllowance: 300,
    },
  ])

  // Statutory Contributions & Charges Configuration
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

  useEffect(() => {
    const draft: QuotationDraft = {
      refNo, date, toName, toCompany, toAddress, subject, companyGstin, companyPsaNumber,
      personnel, epfPercent, epfEnabled, esiPercent, esiEnabled,
      bonusPercent, bonusEnabled, leaveEncashmentPercent, leaveEncashmentEnabled,
      relieverPercent, relieverEnabled, ptAmount, ptEnabled,
      klwfAmount, klwfEnabled, agencyChargePercent, agencyChargeEnabled, gstPercent, gstEnabled,
    }
    const timer = window.setTimeout(async () => {
      const supabase = createClient()
      const { data: auth } = await supabase.auth.getUser()
      if (!auth.user) return
      const { error } = await supabase.from("admin_settings").upsert({
        id: auth.user.id,
        quotation_draft: draft,
      })
      if (error) console.error("[v0] Failed to save quotation draft:", error.message)
    }, 500)
    return () => window.clearTimeout(timer)
  }, [refNo, date, toName, toCompany, toAddress, subject, companyGstin, companyPsaNumber, personnel, epfPercent, epfEnabled, esiPercent, esiEnabled, bonusPercent, bonusEnabled, leaveEncashmentPercent, leaveEncashmentEnabled, relieverPercent, relieverEnabled, ptAmount, ptEnabled, klwfAmount, klwfEnabled, agencyChargePercent, agencyChargeEnabled, gstPercent, gstEnabled])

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

  const handleGenerateQuotation = async () => {
    if (!toCompany.trim()) {
      alert("Please enter client company name")
      return
    }

    if (!toAddress.trim()) {
      alert("Please enter client address")
      return
    }

    if (personnel.length === 0) {
      alert("Please add at least one personnel")
      return
    }

    setLoading(true)
    try {
      const addressLines = toAddress.split("\n").filter((line) => line.trim())

      const data = {
        refNo,
        date: new Date(date),
        toName,
        toCompany,
        toAddressLines: addressLines,
        subject,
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
        signatoryName: "Santosh Kale",
        signatoryDesignation: "Proprietor",
      }

      await generateQuotationPdf(data)
    } catch (error) {
      console.error("Error generating quotation:", error)
      alert("Error generating quotation: " + (error as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Quotation Letter Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Ref. No</Label>
              <Input value={refNo} onChange={(e) => setRefNo(e.target.value)} />
            </div>
            <div>
              <Label>Date</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>To Name</Label>
              <Input value={toName} onChange={(e) => setToName(e.target.value)} />
            </div>
            <div>
              <Label>To Company</Label>
              <Input value={toCompany} onChange={(e) => setToCompany(e.target.value)} placeholder="e.g., Sri Isha Cafe" />
            </div>
          </div>

          <div>
            <Label>To Address (one line per row)</Label>
            <textarea
              value={toAddress}
              onChange={(e) => setToAddress(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              rows={3}
              placeholder={"Sy.No 170/2, Sri Isha Café\nVarthur Rd, Opposite T.C.I.S, Gunjur,\nBengaluru, Karnataka 560087"}
            />
          </div>

          <div>
            <Label>Subject</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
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
                    <Label>Qty</Label>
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
                <input
                  type="checkbox"
                  id="epf"
                  checked={epfEnabled}
                  onChange={(e) => setEpfEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <Label htmlFor="epf" className="font-semibold cursor-pointer">
                  Employee Provident Fund (EPF)
                </Label>
              </div>
              {epfEnabled && (
                <div className="flex gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={epfPercent}
                    onChange={(e) => setEpfPercent(Number(e.target.value))}
                    placeholder="13"
                  />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  id="esi"
                  checked={esiEnabled}
                  onChange={(e) => setEsiEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <Label htmlFor="esi" className="font-semibold cursor-pointer">
                  Employee State Insurance (ESI)
                </Label>
              </div>
              {esiEnabled && (
                <div className="flex gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={esiPercent}
                    onChange={(e) => setEsiPercent(Number(e.target.value))}
                    placeholder="3.25"
                  />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  id="bonus"
                  checked={bonusEnabled}
                  onChange={(e) => setBonusEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <Label htmlFor="bonus" className="font-semibold cursor-pointer">
                  Statutory Bonus (on Basic + VDA)
                </Label>
              </div>
              {bonusEnabled && (
                <div className="flex gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={bonusPercent}
                    onChange={(e) => setBonusPercent(Number(e.target.value))}
                    placeholder="8.33"
                  />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  id="leave"
                  checked={leaveEncashmentEnabled}
                  onChange={(e) => setLeaveEncashmentEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <Label htmlFor="leave" className="font-semibold cursor-pointer">
                  Leave Encashment (on Basic + VDA)
                </Label>
              </div>
              {leaveEncashmentEnabled && (
                <div className="flex gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={leaveEncashmentPercent}
                    onChange={(e) => setLeaveEncashmentPercent(Number(e.target.value))}
                    placeholder="4.81"
                  />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  id="reliever"
                  checked={relieverEnabled}
                  onChange={(e) => setRelieverEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <Label htmlFor="reliever" className="font-semibold cursor-pointer">
                  Reliever / Weekly-Off Charges (on Basic + VDA)
                </Label>
              </div>
              {relieverEnabled && (
                <div className="flex gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={relieverPercent}
                    onChange={(e) => setRelieverPercent(Number(e.target.value))}
                    placeholder="16.67"
                  />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  id="pt"
                  checked={ptEnabled}
                  onChange={(e) => setPtEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <Label htmlFor="pt" className="font-semibold cursor-pointer">
                  Professional Tax
                </Label>
              </div>
              {ptEnabled && (
                <div className="flex gap-2">
                  <span className="text-sm text-muted-foreground pt-2">₹</span>
                  <Input
                    type="number"
                    value={ptAmount}
                    onChange={(e) => setPtAmount(Number(e.target.value))}
                    placeholder="200"
                  />
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  id="klwf"
                  checked={klwfEnabled}
                  onChange={(e) => setKlwfEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <Label htmlFor="klwf" className="font-semibold cursor-pointer">
                  Karnataka Labour Welfare Fund (KLWF)
                </Label>
              </div>
              {klwfEnabled && (
                <div className="flex gap-2">
                  <span className="text-sm text-muted-foreground pt-2">₹</span>
                  <Input
                    type="number"
                    value={klwfAmount}
                    onChange={(e) => setKlwfAmount(Number(e.target.value))}
                    placeholder="100"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  id="agency"
                  checked={agencyChargeEnabled}
                  onChange={(e) => setAgencyChargeEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <Label htmlFor="agency" className="font-semibold cursor-pointer">
                  Agency Service Charge
                </Label>
              </div>
              {agencyChargeEnabled && (
                <div className="flex gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={agencyChargePercent}
                    onChange={(e) => setAgencyChargePercent(Number(e.target.value))}
                    placeholder="10"
                  />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  id="gst"
                  checked={gstEnabled}
                  onChange={(e) => setGstEnabled(e.target.checked)}
                  className="h-4 w-4"
                />
                <Label htmlFor="gst" className="font-semibold cursor-pointer">
                  GST
                </Label>
              </div>
              {gstEnabled && (
                <div className="flex gap-2">
                  <Input
                    type="number"
                    step="0.01"
                    value={gstPercent}
                    onChange={(e) => setGstPercent(Number(e.target.value))}
                    placeholder="18"
                  />
                  <span className="text-sm text-muted-foreground pt-2">%</span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Button onClick={handleGenerateQuotation} disabled={loading} size="lg" className="w-full">
        {loading ? "Generating..." : "Generate & Download Quotation PDF"}
      </Button>
    </div>
  )
}

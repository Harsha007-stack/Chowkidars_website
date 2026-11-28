"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { createClient } from "@/lib/supabase/client"
import { Edit2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { SiteEmployeesManager } from "@/components/site-employees-manager"

interface SiteEditDialogProps {
  siteId: string
  siteName: string
  clientName?: string
  clientGstin?: string
  address?: string
  ratePerGuard?: number
  otRate?: number
  cgstPercent?: number
  sgstPercent?: number
  igstPercent?: number
  applyGst?: boolean
  weeklyOffChoice?: string
  weeklyOffDays?: number
  companyId?: number
  reverseCharges?: boolean
  isOutOfState?: boolean
  addHeader?: boolean
  accountType?: string
}

export function SiteEditDialog({ 
  siteId, 
  siteName, 
  clientName = "", 
  clientGstin = "", 
  address = "",
  ratePerGuard = 0,
  otRate = 0,
  cgstPercent = 9,
  sgstPercent = 9,
  igstPercent = 18,
  applyGst = true,
  weeklyOffChoice = "sundays",
  weeklyOffDays = 8,
  companyId = 0,
  reverseCharges = false,
  isOutOfState = false,
  addHeader = true,
  accountType = "company"
}: SiteEditDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState("details")
  const [hasCustomWeeklyOff, setHasCustomWeeklyOff] = useState(weeklyOffChoice === "custom")
  const [useIgst, setUseIgst] = useState(isOutOfState)
  const router = useRouter()

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)

    try {
      const formData = new FormData(e.currentTarget)
      const supabase = createClient()

      const { error } = await supabase
        .from("sites")
        .update({
          client_name: formData.get("client_name") || null,
          client_gstin: formData.get("client_gstin") || null,
          address: formData.get("address") || null,
          rate_per_guard: parseFloat(formData.get("rate_per_guard") as string) || 0,
          ot_rate: Math.max(0, parseFloat(formData.get("ot_rate") as string) || 0),
          cgst_percent: !useIgst ? (parseFloat(formData.get("cgst_percent") as string) || 9) : null,
          sgst_percent: !useIgst ? (parseFloat(formData.get("sgst_percent") as string) || 9) : null,
          igst_percent: useIgst ? (parseFloat(formData.get("igst_percent") as string) || 18) : null,
          apply_gst: formData.get("apply_gst") === "on",
          weekly_off_choice: formData.get("weekly_off_choice") === "custom",
          weekly_off_days: hasCustomWeeklyOff ? (parseFloat(formData.get("weekly_off_days") as string) || 8) : null,
          company_id: parseInt(formData.get("company_id") as string) || 0,
          reverse_charges: formData.get("reverse_charges") === "on",
          is_out_of_state: useIgst,
          add_header: formData.get("add_header") === "on",
          account_type: formData.get("account_type") || "company",
        })
        .eq("id", siteId)

      if (error) throw error

      setOpen(false)
      router.refresh()
    } catch (err: any) {
      console.error("[v0] Update failed:", err)
      alert("Failed to update site: " + err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2">
          <Edit2 className="h-4 w-4" />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Site Management - {siteName}</DialogTitle>
        </DialogHeader>
        
        <div className="flex gap-2 border-b mb-4">
          <button
            onClick={() => setActiveTab("details")}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              activeTab === "details"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Site Details
          </button>
          <button
            onClick={() => setActiveTab("employees")}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              activeTab === "employees"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Employees
          </button>
        </div>

        {activeTab === "details" && (
          <form onSubmit={handleSave} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="company_id">Company ID (for invoice numbering)</Label>
              <Input 
                id="company_id" 
                name="company_id" 
                type="number"
                defaultValue={companyId || ""} 
                placeholder="e.g., 11 for Adithya Greens"
                min="1"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="address">Address</Label>
              <Input id="address" name="address" defaultValue={address || ""} placeholder="Street, city" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="client_name">Client Name</Label>
              <Input id="client_name" name="client_name" defaultValue={clientName || ""} placeholder="Client company name" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="client_gstin">Client GSTIN</Label>
              <Input
                id="client_gstin"
                name="client_gstin"
                defaultValue={clientGstin || ""}
                placeholder="e.g. 29ABCDE1234F1Z5"
                maxLength={15}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="rate_per_guard">Rate Per Guard (₹/day)</Label>
              <Input
                id="rate_per_guard"
                name="rate_per_guard"
                type="number"
                defaultValue={ratePerGuard || 0}
                placeholder="500"
                min="0"
                step="0.01"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ot_rate">OT Rate (₹/hour)</Label>
              <Input
                id="ot_rate"
                name="ot_rate"
                type="number"
                defaultValue={otRate}
                min="0"
                step="0.01"
                placeholder="Rate per hour"
              />
            </div>
            <div className="grid gap-2">
              <Label>Weekly Off Days</Label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="weekly_off_choice"
                    value="sundays"
                    defaultChecked={!hasCustomWeeklyOff}
                    onChange={() => setHasCustomWeeklyOff(false)}
                  />
                  <span>Sundays Only</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="weekly_off_choice"
                    value="custom"
                    defaultChecked={hasCustomWeeklyOff}
                    onChange={() => setHasCustomWeeklyOff(true)}
                  />
                  <span>Custom</span>
                </label>
              </div>
              {hasCustomWeeklyOff && (
                <Input
                  id="weekly_off_days"
                  name="weekly_off_days"
                  type="number"
                  defaultValue={weeklyOffDays || 8}
                  placeholder="8"
                  min="0"
                  max="30"
                  step="1"
                />
              )}
            </div>
            <div className="grid gap-2">
              <Label className="flex items-center gap-2">
                <input type="checkbox" name="add_header" defaultChecked={addHeader} />
                Add Header (Company Logo & Details) on Invoice
              </Label>
            </div>
            <div className="grid gap-2">
              <Label>Invoice Account Details</Label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2">
                  <input 
                    type="radio" 
                    name="account_type" 
                    value="company" 
                    defaultChecked={accountType === "company"}
                  />
                  Company Account
                </label>
                <label className="flex items-center gap-2">
                  <input 
                    type="radio" 
                    name="account_type" 
                    value="personal" 
                    defaultChecked={accountType === "personal"}
                  />
                  Personal Account (Union Bank)
                </label>
              </div>
            </div>
            <div className="grid gap-2">
              <Label className="flex items-center gap-2">
                <input type="checkbox" name="apply_gst" defaultChecked={applyGst} />
                Apply GST on Invoice
              </Label>
            </div>
            <div className="grid gap-2">
              <Label className="flex items-center gap-2">
                <input type="checkbox" name="reverse_charges" defaultChecked={reverseCharges} />
                Reverse Charges (RCM)
              </Label>
            </div>
            <div className="grid gap-2">
              <Label className="flex items-center gap-2">
                <input 
                  type="checkbox" 
                  checked={useIgst}
                  onChange={(e) => setUseIgst(e.target.checked)}
                />
                Out of State (Use IGST instead of CGST + SGST)
              </Label>
            </div>
            {useIgst ? (
              <div className="grid gap-2">
                <Label htmlFor="igst_percent">IGST %</Label>
                <Input
                  id="igst_percent"
                  name="igst_percent"
                  type="number"
                  defaultValue={igstPercent || 18}
                  placeholder="18"
                  min="0"
                  max="100"
                  step="0.01"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-2">
                  <Label htmlFor="cgst_percent">CGST %</Label>
                  <Input
                    id="cgst_percent"
                    name="cgst_percent"
                    type="number"
                    defaultValue={cgstPercent || 9}
                    placeholder="9"
                    min="0"
                    max="100"
                    step="0.01"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="sgst_percent">SGST %</Label>
                  <Input
                    id="sgst_percent"
                    name="sgst_percent"
                    type="number"
                    defaultValue={sgstPercent || 9}
                    placeholder="9"
                    min="0"
                    max="100"
                    step="0.01"
                  />
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        )}

        {activeTab === "employees" && (
          <div className="mt-4">
            <SiteEmployeesManager siteId={siteId} siteName={siteName} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

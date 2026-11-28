"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { saveSiteEmployeeData } from "@/app/admin/site-employees-actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog"
import { Plus, Trash2, Edit2 } from "lucide-react"
import { useRouter } from "next/navigation"

interface SiteEmployee {
  id: string
  full_name: string
  phone: string
  email: string
  base_salary: number
  monthly_rate: number
  designation: string
  shift_start?: string
  shift_end?: string
  site_id?: string
  weekly_off_days?: number
  ot_hours?: number
  ot_rate?: number
}

const DESIGNATIONS = [
  "Security Guard (Day)",
  "Security Guard (Night)",
  "Housekeeping",
  "Office",
  "Office Boy/Girl",
  "IT",
  "Supervisor",
  "Security Officer",
  "Field Officer",
  "Housekeeping Supervisor",
  "Receptionist",
  "Driver",
  "Helper",
  "SO",
  "FO",
  "Director",
  "Directer IT",
  "Director Women Welfare",
  "Marketing Officer",
  "Admin"
]

export function SiteEmployeesManager({ siteId, siteName }: { siteId: string; siteName: string }) {
  const [allEmployees, setAllEmployees] = useState<SiteEmployee[]>([])
  const [siteEmployees, setSiteEmployees] = useState<SiteEmployee[]>([])
  const [loading, setLoading] = useState(true)
  const [openAdd, setOpenAdd] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingShiftType, setEditingShiftType] = useState<"day" | "night" | null>(null)
  const [saving, setSaving] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    loadEmployees()
  }, [])

  async function loadEmployees() {
    // Load all guards from database - try with new columns first, fallback if they don't exist
    try {
      // Load guards (OT fields will default to 0 and 120 if columns don't exist)
      const { data: newData, error: newError } = await supabase
        .from("guards")
        .select("id, full_name, phone, email, base_salary, monthly_rate, designation, shift_start, shift_end, site_id, weekly_off_days, ot_hours, ot_rate")
        .order("full_name")
      
      if (newError) {
        console.error("[v0] Error loading employees:", newError)
        setAllEmployees([])
        setSiteEmployees([])
      } else {
        // Add default values for fields that may not exist in database yet
        const allGuards = (newData || []).map((g: any) => ({
          ...g,
          monthly_rate: g.monthly_rate || 0,
          designation: g.designation || "Security Guard (Day)",
          weekly_off_days: g.weekly_off_days || 0,
          ot_hours: g.ot_hours || 0,
          ot_rate: g.ot_rate ?? 120,
        }))
        setAllEmployees(allGuards)
        const filtered = allGuards.filter((g) => g.site_id === siteId)
        setSiteEmployees(filtered)
      }
    } catch (err) {
      console.error("[v0] Exception loading employees:", err)
      setAllEmployees([])
      setSiteEmployees([])
    } finally {
      setLoading(false)
    }
  }

  async function handleAddEmployee(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    
    const shift = formData.get("shift") || "day"
    const [shift_start, shift_end] = shift === "day" ? ["08:00", "16:00"] : ["21:00", "06:00"]

    // Try to insert with new columns first
    const insertData: any = {
      site_id: siteId,
      full_name: formData.get("full_name"),
      phone: formData.get("phone") || null,
      email: formData.get("email") || null,
      base_salary: parseFloat(formData.get("base_salary") as string) || 0,
      shift_start,
      shift_end,
    }

    // Only add new columns if they exist
    const monthlyRate = parseFloat(formData.get("monthly_rate") as string)
    const designation = formData.get("designation")
    const weeklyOffDays = parseFloat(formData.get("weekly_off_days") as string)
    
    if (!isNaN(monthlyRate)) {
      insertData.monthly_rate = monthlyRate
    }
    if (designation) {
      insertData.designation = designation
    }
    
    if (!isNaN(weeklyOffDays)) {
      insertData.weekly_off_days = weeklyOffDays
    }
    
    // OT fields will be saved once database columns are created
    // const otHours = parseFloat(formData.get("ot_hours") as string)
    // const otRate = parseFloat(formData.get("ot_rate") as string)

    const { error } = await supabase.from("guards").insert(insertData)

    if (error) {
      alert("Failed to add employee: " + error.message)
      return
    }

    setOpenAdd(false)
    await loadEmployees()
    router.refresh()
  }

  async function handleUpdateEmployee(id: string, e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    const formData = new FormData(e.currentTarget)

    try {
      const fullName = formData.get("full_name") as string
      const phone = formData.get("phone") as string
      const email = formData.get("email") as string
      const salary = parseFloat(formData.get("base_salary") as string) || 0
      const monthlyRate = parseFloat(formData.get("monthly_rate") as string)
      const designation = formData.get("designation") as string

      // Guard against values too large for the database columns (max ~9,99,99,999.99)
      const MAX_AMOUNT = 99_999_999
      const tooLarge = [
        ["Base salary", salary],
        ["Monthly rate", monthlyRate],
        ["OT rate", parseFloat(formData.get("ot_rate") as string)],
        ["OT hours", parseFloat(formData.get("ot_hours") as string)],
      ].find(([, value]) => Number.isFinite(value as number) && Math.abs(value as number) > MAX_AMOUNT)
      if (tooLarge) {
        alert(`${tooLarge[0]} is too large. Please enter a value below ${MAX_AMOUNT.toLocaleString("en-IN")}.`)
        setSaving(false)
        return
      }
      
      // Get shift times - if shift type was selected via buttons, use those, otherwise use form inputs
      let shiftStart = formData.get("shift_start") as string
      let shiftEnd = formData.get("shift_end") as string
      
      if (editingShiftType === "day") {
        shiftStart = "08:00"
        shiftEnd = "16:00"
      } else if (editingShiftType === "night") {
        shiftStart = "21:00"
        shiftEnd = "06:00"
      }

      const updateData: any = {
        full_name: fullName,
        phone: phone || null,
        email: email || null,
        base_salary: salary,
        shift_start: shiftStart || "08:00",
        shift_end: shiftEnd || "16:00",
      }

      // Only add new columns if they might exist
      if (!isNaN(monthlyRate)) {
        updateData.monthly_rate = monthlyRate
      }
      if (designation) {
        updateData.designation = designation
      }
      
      const weeklyOffDays = parseFloat(formData.get("weekly_off_days") as string)
      if (!isNaN(weeklyOffDays)) {
        updateData.weekly_off_days = weeklyOffDays
      }
      
      const otHours = Math.max(0, parseFloat(formData.get("ot_hours") as string) || 0)
      const otRateValue = parseFloat(formData.get("ot_rate") as string)
      const otRate = Number.isFinite(otRateValue) ? Math.max(0, otRateValue) : 0
      updateData.ot_hours = otHours
      updateData.ot_rate = otRate

      const { data, error } = await supabase
        .from("guards")
        .update(updateData)
        .eq("id", id)
        .select()

      if (error) {
        alert("Failed to update employee: " + error.message)
        setSaving(false)
        return
      }

      // Also save to site_employees table for invoice tracking
      if (siteId) {
        try {
          const otAmount = Math.round(otHours * otRate)
          await saveSiteEmployeeData(siteId, {
            guard_id: id,
            employee_name: fullName || "Unknown",
            designation: designation || "Security Guard",
            actual_days: 30,
            weekly_off: weeklyOffDays || 0,
            number_of_days_worked: 0,
            actual_days_worked: 0,
            ot_hours: otHours,
            ot_rate: otRate,
            amount: otAmount,
            description: "Employee data update",
          })

          const { error: siteError } = await supabase
            .from("sites")
            .update({ ot_rate: otRate })
            .eq("id", siteId)
          if (siteError) {
            console.error("[v0] Error saving site OT rate:", siteError.message)
          }
        } catch (siteEmpErr) {
          console.error("[v0] Error saving site employee data:", siteEmpErr)
          // Don't fail the entire operation if site_employees save fails
        }
      }

      // Refresh employee list and close dialog
      alert("Employee updated successfully")
      setEditingId(null)
      setEditingShiftType(null)
      await loadEmployees()
      router.refresh()
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Unknown error"
      console.error("[v0] Error in handleUpdateEmployee:", err)
      alert("Error updating employee: " + errorMsg)
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteEmployee(id: string) {
    if (!confirm("Are you sure you want to remove this employee from the site?")) return

    const { error } = await supabase.from("guards").delete().eq("id", id)

    if (error) {
      alert("Failed to delete employee: " + error.message)
      return
    }

    await loadEmployees()
    router.refresh()
  }

  if (loading) {
    return <div className="p-4 text-sm text-muted-foreground">Loading employees...</div>
  }

  async function handleAssignEmployee(empId: string) {
    const { error } = await supabase.from("guards").update({ site_id: siteId }).eq("id", empId)

    if (error) {
      alert("Failed to assign employee: " + error.message)
      return
    }

    await loadEmployees()
    router.refresh()
  }

  async function handleUnassignEmployee(empId: string) {
    const { error } = await supabase.from("guards").update({ site_id: null }).eq("id", empId)

    if (error) {
      alert("Failed to unassign employee: " + error.message)
      return
    }

    await loadEmployees()
    router.refresh()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Site Employees ({siteEmployees.length})</h3>
        <Dialog open={openAdd} onOpenChange={setOpenAdd}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-2">
              <Plus className="h-4 w-4" />
              Add New Employee
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Employee for {siteName}</DialogTitle>
              <DialogDescription>Add a new employee to the site</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddEmployee} className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="full_name">Name *</Label>
                <Input id="full_name" name="full_name" placeholder="Guard name" required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" name="phone" placeholder="Phone number" type="tel" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" placeholder="Email address" type="email" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="designation">Designation</Label>
                <select
                  id="designation"
                  name="designation"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  defaultValue="Security Guard (Day)"
                >
                  {DESIGNATIONS.map((des) => (
                    <option key={des} value={des}>
                      {des}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="base_salary">Employee Salary (₹)</Label>
                <Input
                  id="base_salary"
                  name="base_salary"
                  type="number"
                  placeholder="We pay them..."
                  min="0"
                  step="0.01"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="monthly_rate">Rate per Month (₹)</Label>
                <Input
                  id="monthly_rate"
                  name="monthly_rate"
                  type="number"
                  placeholder="Company pays us..."
                  min="0"
                  step="0.01"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="shift">Shift</Label>
                <select
                  id="shift"
                  name="shift"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  defaultValue="day"
                >
                  <option value="day">Day (08:00 - 16:00)</option>
                  <option value="night">Night (21:00 - 06:00)</option>
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="weekly_off_days">Weekly Off Days</Label>
                <Input
                  id="weekly_off_days"
                  name="weekly_off_days"
                  type="number"
                  placeholder="Number of days off per week (e.g., 4 for Sundays)"
                  min="0"
                  max="7"
                  step="1"
                  defaultValue="0"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="grid gap-2">
                  <Label htmlFor="ot_hours">OT Hours</Label>
                  <Input
                    id="ot_hours"
                    name="ot_hours"
                    type="number"
                    placeholder="Number of OT hours"
                    min="0"
                    step="0.5"
                    defaultValue="0"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="ot_rate">OT Rate (₹/hour)</Label>
                  <Input
                    id="ot_rate"
                    name="ot_rate"
                    type="number"
                    placeholder="Rate per hour"
                    min="0"
                    step="0.01"
                    defaultValue="120"
                  />
                </div>
              </div>
              <Button type="submit" className="w-full">
                Create Employee
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">Assigned to this site:</p>
        {siteEmployees.length === 0 ? (
          <p className="p-4 text-center text-sm text-muted-foreground">No employees assigned to this site yet</p>
        ) : (
          siteEmployees.map((emp) => (
            <div key={emp.id} className="flex items-start justify-between gap-3 rounded-lg border p-3">
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{emp.full_name}</p>
                <p className="text-sm text-muted-foreground break-words">
                  ₹{emp.base_salary?.toLocaleString("en-IN") || 0}/mo • {(emp.shift_start?.startsWith("21") || emp.shift_start?.startsWith("20")) ? "🌙 Night" : "☀️ Day"} {emp.shift_start?.substring(0, 5)}-
                  {emp.shift_end?.substring(0, 5)}
                </p>
                {emp.phone && <p className="text-xs text-muted-foreground break-all">{emp.phone}</p>}
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="ghost" size="sm" onClick={() => setEditingId(emp.id)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-h-[90vh] flex flex-col">
                    <DialogHeader>
                      <DialogTitle>Edit Employee - {emp.full_name}</DialogTitle>
                      <DialogDescription>Update employee details</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={(e) => handleUpdateEmployee(emp.id, e)} className="grid gap-4 overflow-y-auto flex-1 pr-4">
                      <div className="grid gap-2">
                        <Label htmlFor={`name_${emp.id}`}>Name</Label>
                        <Input
                          id={`name_${emp.id}`}
                          name="full_name"
                          defaultValue={emp.full_name}
                          required
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor={`phone_${emp.id}`}>Phone</Label>
                        <Input id={`phone_${emp.id}`} name="phone" defaultValue={emp.phone || ""} type="tel" />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor={`email_${emp.id}`}>Email</Label>
                        <Input
                          id={`email_${emp.id}`}
                          name="email"
                          defaultValue={emp.email || ""}
                          type="email"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor={`designation_${emp.id}`}>Designation</Label>
                        <select
                          id={`designation_${emp.id}`}
                          name="designation"
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                          defaultValue={emp.designation || "Security Guard (Day)"}
                        >
                          {DESIGNATIONS.map((des) => (
                            <option key={des} value={des}>
                              {des}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor={`salary_${emp.id}`}>Employee Salary (₹)</Label>
                        <Input
                          id={`salary_${emp.id}`}
                          name="base_salary"
                          type="number"
                          defaultValue={emp.base_salary || 0}
                          min="0"
                          step="0.01"
                          placeholder="What we pay them"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor={`rate_${emp.id}`}>Rate per Month (₹)</Label>
                        <Input
                          id={`rate_${emp.id}`}
                          name="monthly_rate"
                          type="number"
                          defaultValue={emp.monthly_rate || 0}
                          min="0"
                          step="0.01"
                          placeholder="What company pays us"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Shift Type</Label>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant={editingShiftType === "day" || (!editingShiftType && emp.shift_start?.substring(0, 5) === "08:00") ? "default" : "outline"}
                            onClick={() => setEditingShiftType("day")}
                            className="flex-1"
                          >
                            ☀️ Day (08:00 - 16:00)
                          </Button>
                          <Button
                            type="button"
                            variant={editingShiftType === "night" || (!editingShiftType && emp.shift_start?.substring(0, 5) === "21:00") ? "default" : "outline"}
                            onClick={() => setEditingShiftType("night")}
                            className="flex-1"
                          >
                            🌙 Night (21:00 - 06:00)
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="grid gap-2">
                          <Label htmlFor={`shift_start_${emp.id}`}>Shift Start</Label>
                          <Input
                            id={`shift_start_${emp.id}`}
                            name="shift_start"
                            type="time"
                            defaultValue={editingShiftType === "day" ? "08:00" : editingShiftType === "night" ? "21:00" : emp.shift_start || "08:00"}
                            readOnly={editingShiftType !== null}
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor={`shift_end_${emp.id}`}>Shift End</Label>
                          <Input
                            id={`shift_end_${emp.id}`}
                            name="shift_end"
                            type="time"
                            defaultValue={editingShiftType === "day" ? "16:00" : editingShiftType === "night" ? "06:00" : emp.shift_end || "16:00"}
                            readOnly={editingShiftType !== null}
                          />
                        </div>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor={`weekly_off_days_${emp.id}`}>Weekly Off Days</Label>
                        <Input
                          id={`weekly_off_days_${emp.id}`}
                          name="weekly_off_days"
                          type="number"
                          defaultValue={emp.weekly_off_days || 0}
                          min="0"
                          max="7"
                          step="1"
                          placeholder="Number of days off per week"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="grid gap-2">
                          <Label htmlFor={`ot_hours_${emp.id}`}>OT Hours</Label>
                          <Input
                            id={`ot_hours_${emp.id}`}
                            name="ot_hours"
                            type="number"
                            defaultValue={emp.ot_hours || 0}
                            min="0"
                            step="0.5"
                            placeholder="Number of OT hours"
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor={`ot_rate_${emp.id}`}>OT Rate (₹/hour)</Label>
                          <Input
                            id={`ot_rate_${emp.id}`}
                            name="ot_rate"
                            type="number"
                            defaultValue={emp.ot_rate ?? 120}
                            min="0"
                            step="0.01"
                            placeholder="Rate per hour"
                          />
                        </div>
                      </div>
                      <Button type="submit" className="w-full" disabled={saving}>
                        {saving ? "Saving..." : "Save Changes"}
                      </Button>
                    </form>
                  </DialogContent>
                </Dialog>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleUnassignEmployee(emp.id)}
                >
                  Remove
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="space-y-2 border-t pt-4">
        <p className="text-sm font-medium text-muted-foreground">All available employees:</p>
        {allEmployees.length === 0 ? (
          <p className="p-4 text-center text-sm text-muted-foreground">No employees in the database</p>
        ) : (
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {allEmployees.map((emp) => (
              <div key={emp.id} className="flex items-start justify-between gap-3 rounded-lg border p-3">
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{emp.full_name}</p>
                  <p className="text-sm text-muted-foreground break-words">
                    ₹{emp.base_salary?.toLocaleString("en-IN") || 0}/mo • {(emp.shift_start?.startsWith("21") || emp.shift_start?.startsWith("20")) ? "🌙 Night" : "☀️ Day"} {emp.shift_start?.substring(0, 5)}-
                    {emp.shift_end?.substring(0, 5)}
                  </p>
                  {emp.phone && <p className="text-xs text-muted-foreground break-all">{emp.phone}</p>}
                  {emp.site_id && emp.site_id !== siteId && (
                    <p className="text-xs text-amber-600">Assigned to another site</p>
                  )}
                </div>
                {emp.site_id !== siteId && (
                  <Button
                    size="sm"
                    onClick={() => handleAssignEmployee(emp.id)}
                    disabled={emp.site_id != null}
                    className="flex-shrink-0"
                  >
                    Assign
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

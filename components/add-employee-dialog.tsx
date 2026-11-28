"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Plus } from "lucide-react"
import { createEmployeeAccount } from "@/app/admin/add-employee-action"

const NO_SITE = "__none__"

interface Site {
  id: string
  site_name: string
  address: string | null
}

export function AddEmployeeDialog({ sites, onSuccess }: { sites: Site[]; onSuccess?: () => void }) {
  const [open, setOpen] = useState(false)
  const [fullName, setFullName] = useState("")
  const [employeeIdNumber, setEmployeeIdNumber] = useState("")
  const [gender, setGender] = useState("Male")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [communicationAddress, setCommunicationAddress] = useState("")
  const [permanentAddress, setPermanentAddress] = useState("")
  const [siteId, setSiteId] = useState<string>(NO_SITE)
  const [shiftStart, setShiftStart] = useState("09:00")
  const [shiftEnd, setShiftEnd] = useState("17:00")
  const [password, setPassword] = useState("")
  const [repeatPassword, setRepeatPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    if (password !== repeatPassword) {
      setError("Passwords do not match")
      setIsLoading(false)
      return
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters")
      setIsLoading(false)
      return
    }

    try {
      const result = await createEmployeeAccount(
        email,
        password,
        fullName,
        employeeIdNumber,
        gender,
        phone,
        communicationAddress,
        permanentAddress,
        siteId !== NO_SITE ? siteId : null,
        shiftStart,
        shiftEnd
      )

      if (!result.success) {
        setError(result.error || "Failed to create employee")
        setIsLoading(false)
        return
      }

      // Reset form
      setFullName("")
      setEmployeeIdNumber("")
      setGender("Male")
      setEmail("")
      setPhone("")
      setCommunicationAddress("")
      setPermanentAddress("")
      setSiteId(NO_SITE)
      setShiftStart("09:00")
      setShiftEnd("17:00")
      setPassword("")
      setRepeatPassword("")
      setOpen(false)

      onSuccess?.()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          Add New Employee
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add New Employee</DialogTitle>
          <DialogDescription>
            Create a new employee account. They can log in with the provided email and password.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleAddEmployee} className="flex flex-col gap-4">
          <div className="grid gap-2">
            <Label htmlFor="full_name">Full Name *</Label>
            <Input
              id="full_name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter full name"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="employee-id">Employee ID *</Label>
              <Input id="employee-id" required value={employeeIdNumber} onChange={(e) => setEmployeeIdNumber(e.target.value)} placeholder="EMP-001" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="gender">Gender *</Label>
              <Select value={gender} onValueChange={setGender}>
                <SelectTrigger id="gender"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Male">Male</SelectItem>
                  <SelectItem value="Female">Female</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@email.com"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10 digit phone number"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="communication-address">Communication address</Label>
              <textarea
                id="communication-address"
                value={communicationAddress}
                onChange={(e) => setCommunicationAddress(e.target.value)}
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="Current address for communication"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="permanent-address">Permanent address</Label>
              <textarea
                id="permanent-address"
                value={permanentAddress}
                onChange={(e) => setPermanentAddress(e.target.value)}
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="Permanent residential address"
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="site">Assigned Site (optional)</Label>
            <Select value={siteId} onValueChange={setSiteId}>
              <SelectTrigger id="site">
                <SelectValue placeholder="Select a site" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_SITE}>No site yet (admin will assign)</SelectItem>
                {sites.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.site_name}
                    {s.address ? ` — ${s.address}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="shift_start">Duty Start *</Label>
              <Input
                id="shift_start"
                type="time"
                required
                value={shiftStart}
                onChange={(e) => setShiftStart(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="shift_end">Duty End *</Label>
              <Input
                id="shift_end"
                type="time"
                required
                value={shiftEnd}
                onChange={(e) => setShiftEnd(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="password">Password *</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 6 characters"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="repeat-password">Repeat Password *</Label>
            <Input
              id="repeat-password"
              type="password"
              required
              minLength={6}
              value={repeatPassword}
              onChange={(e) => setRepeatPassword(e.target.value)}
              placeholder="Confirm password"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex gap-3 pt-2">
            <Button type="submit" disabled={isLoading} className="flex-1">
              {isLoading ? "Creating..." : "Add Employee"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

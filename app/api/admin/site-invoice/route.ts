import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { requireAdminApi } from "@/lib/api-auth"

export async function POST(req: Request) {
  const denied = await requireAdminApi(req, { reports: true })
  if (denied) return denied

  try {
    const { siteId, month, year } = await req.json()

    if (!siteId || !month || !year) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    const supabase = await createClient()

    // Fetch site details with all needed fields
    const { data: site, error: siteError } = await supabase
      .from("sites")
      .select("id, site_name, address, client_name, client_gstin, rate_per_guard, cgst_percent, sgst_percent, igst_percent, apply_gst, weekly_off_choice, weekly_off_days, company_id, reverse_charges, is_out_of_state, add_header, account_type")
      .eq("id", siteId)
      .single()

    if (siteError || !site) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 })
    }

    // Fetch company details
    const { data: company } = await supabase.from("company_info").select("*").single()

    // Fetch guards assigned to this site with salary details
    const { data: guards, error: guardsError } = await supabase
      .from("guards")
      .select("id, full_name, base_salary, monthly_rate, designation, shift_start, weekly_off_days")
      .eq("site_id", siteId)

    if (guardsError) {
      console.error("[v0] Guards query error:", guardsError)
      return NextResponse.json({ error: "Failed to fetch guards: " + guardsError.message }, { status: 500 })
    }

    if (!guards || guards.length === 0) {
      console.error("[v0] No guards found for site:", siteId)
      return NextResponse.json({ error: "No guards assigned to this site. Site ID: " + siteId }, { status: 400 })
    }

    // Calculate days in month
    const daysInMonth = new Date(parseInt(year), parseInt(month), 0).getDate()

    // Get attendance data for all guards in the month
    const startDate = `${year}-${String(month).padStart(2, "0")}-01`
    const endDate = `${year}-${String(month).padStart(2, "0")}-${daysInMonth}`

    const { data: attendance } = await supabase
      .from("attendance")
      .select("guard_id, status, date")
      .in("guard_id", guards.map((g) => g.id))
      .gte("date", startDate)
      .lte("date", endDate)

    // Fetch previously saved site_employees data (OT hours, OT rate, weekly off)
    const { data: savedEmployeeData } = await supabase
      .from("site_employees")
      .select("guard_id, ot_hours, ot_rate, weekly_off")
      .eq("site_id", siteId)

    // Calculate actual Sundays in the month for employees who don't work Sundays
    let sundayCount = 0
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(parseInt(year), parseInt(month) - 1, day)
      if (date.getDay() === 0) sundayCount++
    }

    // Process each guard
    const guardDetails = guards.map((guard) => {
      const guardAttendance = (attendance || []).filter((a) => a.guard_id === guard.id)
      const presentDays = guardAttendance.filter((a) => a.status === "present").length
      const absentDays = guardAttendance.filter((a) => a.status === "absent").length
      const leaveDays = guardAttendance.filter((a) => a.status === "leave").length
      const halfDays = guardAttendance.filter((a) => a.status === "half_day").length

      const monthlyRate = guard.monthly_rate || site.rate_per_guard || guard.base_salary || 0
      const monthlySalary = guard.base_salary || monthlyRate
      const dailySalary = monthlySalary / daysInMonth
      const payableSalary = Math.round(dailySalary * presentDays + (dailySalary * 0.5 * halfDays))

      // Determine shift from shift_start time
      const isNightShift = guard.shift_start && guard.shift_start >= "16:00"
      
      // Get saved OT/weekly off data from site_employees table
      const savedData = (savedEmployeeData || []).find((s) => s.guard_id === guard.id)
      const otHours = savedData?.ot_hours ? Number(savedData.ot_hours) : 0
      const otRate = savedData?.ot_rate ? Number(savedData.ot_rate) : 120
      const otAmount = Math.round(otHours * otRate)

      // Get weekly off days - prefer saved site_employees value, fall back to guard record
      const weeklyOffDaysPerEmployee = savedData?.weekly_off != null
        ? Number(savedData.weekly_off)
        : (guard.weekly_off_days || 0)
      const totalDaysWorked = weeklyOffDaysPerEmployee + presentDays
      const amountForEmployee = Math.round((monthlyRate / daysInMonth) * totalDaysWorked)

      return {
        id: guard.id,
        name: guard.full_name,
        monthlySalary,
        monthlyRate,
        designation: guard.designation || (isNightShift ? "Security Guard (Night)" : "Security Guard (Day)"),
        presentDays,
        absentDays,
        leaveDays,
        halfDays,
        dailySalary: Math.round(dailySalary),
        payableSalary,
        shift: isNightShift ? "night" : "day",
        shift_start: guard.shift_start,
        weeklyOffDays: weeklyOffDaysPerEmployee,
        totalDaysWorked,
        amountForEmployee,
        otHours,
        otRate,
        otAmount,
      }
    })

    // Save employee data to site_employees table
    for (const guard of guardDetails) {
      await supabase.from("site_employees").upsert({
        site_id: siteId,
        guard_id: guard.id,
        employee_name: guard.name,
        designation: guard.designation,
        actual_days: daysInMonth,
        weekly_off: guard.weeklyOffDays,
        number_of_days_worked: guard.totalDaysWorked,
        actual_days_worked: guard.presentDays,
        ot_hours: guard.otHours,
        ot_rate: guard.otRate,
        amount: guard.amountForEmployee,
        description: `Invoice for ${month}/${year}`,
      }, { onConflict: "site_id,guard_id" })
    }

    // Group guards by shift for invoice line items
    const dayShiftGuards = guardDetails.filter((g) => g.shift === "day")
    const nightShiftGuards = guardDetails.filter((g) => g.shift === "night")

    const dayShiftTotal = dayShiftGuards.reduce((sum, g) => sum + g.amountForEmployee, 0)
    const nightShiftTotal = nightShiftGuards.reduce((sum, g) => sum + g.amountForEmployee, 0)

    // Create service line items for invoice
    const serviceLineItems = [
      ...(dayShiftGuards.length > 0 ? [{
        description: "Security Guard (Day)",
        count: dayShiftGuards.length,
        total: dayShiftTotal,
        guards: dayShiftGuards
      }] : []),
      ...(nightShiftGuards.length > 0 ? [{
        description: "Security Guard (Night)",
        count: nightShiftGuards.length,
        total: nightShiftTotal,
        guards: nightShiftGuards
      }] : [])
    ]

    // Calculate totals
    const totalPresentDays = guardDetails.reduce((sum, g) => sum + g.presentDays, 0)
    const totalAbsentDays = guardDetails.reduce((sum, g) => sum + g.absentDays, 0)
    const totalWorkingDays = totalPresentDays
    
    // Sum individual employee weekly off days
    const weeklyOffDays = guardDetails.reduce((sum, g) => sum + (g.weeklyOffDays || 0), 0)

    // Generate invoice number using first 3 letters of site name + month
    // Format: {First3Letters}{Month} (e.g., ADI6 for Adithya Greens in June)
    const siteNamePrefix = site.site_name
      .substring(0, 3)
      .toUpperCase()
      .replace(/[^A-Z]/g, "")
    
    let invoiceNumber = `${siteNamePrefix}${month}`
    
    // Fallback if site name doesn't have 3+ letters
    if (!siteNamePrefix || siteNamePrefix.length === 0) {
      invoiceNumber = `INV${month}`
      console.warn("[v0] Warning: Site name too short. Using fallback invoice prefix.")
    }

    // Calculate totals
    const subtotal = Math.round(dayShiftTotal + nightShiftTotal)
    const applyGst = site.apply_gst !== false
    const isOutOfState = site.is_out_of_state ?? false
    const igstPercent = site.igst_percent ?? 18
    const cgstPercent = site.cgst_percent ?? 9
    const sgstPercent = site.sgst_percent ?? 9
    
    let cgst = 0
    let sgst = 0
    let igst = 0
    let grandTotal = subtotal
    
    if (applyGst) {
      if (isOutOfState) {
        igst = Math.round(subtotal * (igstPercent / 100))
        grandTotal = subtotal + igst
      } else {
        cgst = Math.round(subtotal * (cgstPercent / 100))
        sgst = Math.round(subtotal * (sgstPercent / 100))
        grandTotal = subtotal + cgst + sgst
      }
    }
    
    const ratePerGuard = site.rate_per_guard || 0

    // Parse address into lines
    const clientAddressLines = site.address ? site.address.split(",").map((line: string) => line.trim()) : []

    // Save invoice to database for tracking and incrementing invoice numbers
    try {
      await supabase.from("site_invoices").insert({
        site_id: siteId,
        invoice_number: invoiceNumber,
        invoice_date: new Date().toISOString(),
        month: parseInt(month),
        year: parseInt(year),
        subtotal,
        cgst: isOutOfState ? null : cgst,
        sgst: isOutOfState ? null : sgst,
        igst: isOutOfState ? igst : null,
        total: grandTotal,
      })
    } catch (invoiceErr) {
      console.warn("[v0] Warning: Failed to save invoice record (non-fatal):", invoiceErr)
    }

    return NextResponse.json({
      success: true,
      invoiceData: {
        siteName: site.site_name,
        clientName: site.client_name || "Client Name",
        clientAddressLines,
        clientGstin: site.client_gstin || "",
        
        invoiceNumber,
        invoiceDate: new Date().toISOString(),
        refNo: `CSS-${year}-${String(month).padStart(2, "0")}`,
        reverseCharges: site.reverse_charges === true,
        month: String(month).padStart(2, "0"),
        year: String(year),
        totalDaysInMonth: daysInMonth,

        paymentMode: "Bank Transfer",
        
        companyName: company?.company_name || "Chowkidar Security Services & Chowkidar Manpower Services",
        companyShortName: "(ChowMpS)",
        companyAddress: company?.address || "No. 42 D, Kariyappanahalli, Jigani Rd, Bannerghatta, Bengaluru 560083",
        companyPhone: company?.phone || "8310066007",
        companyEmail: company?.email || "chowkidarbengaluru@gmail.com",
        companyGstin: "29AYXPK8208K2ZH",
        companyPsaNumber: company?.psa_number || "PSA/L/79/KA/2026/JUL/3/1660",
        companyWebsite: company?.website || "www.chowkidarservices.com",
        logoStripUrl: company?.logo_url || "/chowmps-logo-strip.png",
        addHeader: site.add_header !== false,

        guards: guardDetails,
        dayShiftTotal,
        nightShiftTotal,
        subtotal,
        cgst,
        sgst,
        igst,
        total: grandTotal,
        applyGst,
        cgstPercent,
        sgstPercent,
        igstPercent,
        isOutOfState,

        paymentDueDate: new Date(new Date().getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),

        // Account details based on account_type
        ...(site.account_type === "personal" ? {
          bankAccountHolder: "Santosh Kale",
          bankAccountNumber: "297412010000611",
          bankName: "Union Bank",
          bankAccountType: "Saving Account",
          bankIfsc: "UBIN0829749",
          qrCodeUrl: "/personal-account-qr.jpeg",
        } : {
          bankAccountHolder: company?.company_name || "Chowkidar Security Services",
          bankAccountNumber: company?.bank_account_number || "4051213198",
          bankName: company?.bank_name || "Kotak Mahindra Bank",
          bankAccountType: company?.bank_account_type || "Current Account",
          bankIfsc: company?.bank_ifsc || "KKBK0000433",
          qrCodeUrl: company?.qr_code_url || "/payment-qr-code.jpeg",
        }),
        signatoryLine: `For ${company?.company_name || "Chowkidar Security Services"}`,
      },
    })
  } catch (error: any) {
    console.error("[v0] Site invoice error:", error)
    return NextResponse.json({ error: error.message || "Failed to generate invoice" }, { status: 500 })
  }
}

"use server"

import { createAdminClient } from "@/lib/supabase/admin"

export async function createEmployeeAccount(
  email: string,
  password: string,
  fullName: string,
  employeeIdNumber: string,
  gender: string,
  phone: string,
  communicationAddress: string,
  permanentAddress: string,
  siteId: string | null,
  shiftStart: string,
  shiftEnd: string
) {
  try {
    const admin = createAdminClient()
    const normalizedEmployeeId = employeeIdNumber.trim()
    if (!normalizedEmployeeId) return { success: false, error: "Employee ID is required." }
    if (!["Male", "Female"].includes(gender)) return { success: false, error: "Select Male or Female." }

    const { data: duplicate } = await admin
      .from("guards")
      .select("id")
      .ilike("employee_id_number", normalizedEmployeeId)
      .maybeSingle()
    if (duplicate) return { success: false, error: "This employee ID is already in use." }

    // Create auth user
    const { data, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, phone, role: "guard" },
    })

    if (createError || !data?.user) {
      const msg = createError?.message || "Could not create account."
      if (/already.*registered|exists/i.test(msg)) {
        return {
          success: false,
          error: "An account with this email already exists.",
        }
      }
      return {
        success: false,
        error: msg,
      }
    }

    // Update guard profile
    const update: Record<string, unknown> = {}
    update.employee_id_number = normalizedEmployeeId
    update.gender = gender
    update.communication_address = communicationAddress.trim() || null
    update.permanent_address = permanentAddress.trim() || null
    if (siteId) update.site_id = siteId
    if (shiftStart) update.shift_start = shiftStart
    if (shiftEnd) update.shift_end = shiftEnd

    if (Object.keys(update).length > 0) {
      const { error: updateError } = await admin
        .from("guards")
        .update(update)
        .eq("id", data.user.id)

      if (updateError) {
        console.error("Error updating guard profile:", updateError)
      }
    }

    return {
      success: true,
      userId: data.user.id,
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "An error occurred"
    return {
      success: false,
      error: errorMsg,
    }
  }
}

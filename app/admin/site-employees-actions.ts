"use server"

import { createClient } from "@/lib/supabase/server"

export async function saveSiteEmployeeData(
  siteId: string,
  employeeData: {
    guard_id: string
    employee_name: string
    designation: string
    actual_days: number
    weekly_off: number
    number_of_days_worked: number
    actual_days_worked: number
    ot_hours: number
    ot_rate: number
    amount: number
    description?: string
  }
) {
  const supabase = await createClient()

  try {
    // Check if record exists for this site and guard
    const { data: existing } = await supabase
      .from("site_employees")
      .select("id")
      .eq("site_id", siteId)
      .eq("guard_id", employeeData.guard_id)
      .single()

    if (existing) {
      // Update existing record
      const { error } = await supabase
        .from("site_employees")
        .update({
          employee_name: employeeData.employee_name,
          designation: employeeData.designation,
          actual_days: employeeData.actual_days,
          weekly_off: employeeData.weekly_off,
          number_of_days_worked: employeeData.number_of_days_worked,
          actual_days_worked: employeeData.actual_days_worked,
          ot_hours: employeeData.ot_hours,
          ot_rate: employeeData.ot_rate,
          amount: employeeData.amount,
          description: employeeData.description,
          updated_at: new Date().toISOString(),
        })
        .eq("site_id", siteId)
        .eq("guard_id", employeeData.guard_id)

      if (error) {
        return { ok: false, error: error.message }
      }
    } else {
      // Create new record
      const { error } = await supabase.from("site_employees").insert({
        site_id: siteId,
        guard_id: employeeData.guard_id,
        employee_name: employeeData.employee_name,
        designation: employeeData.designation,
        actual_days: employeeData.actual_days,
        weekly_off: employeeData.weekly_off,
        number_of_days_worked: employeeData.number_of_days_worked,
        actual_days_worked: employeeData.actual_days_worked,
        ot_hours: employeeData.ot_hours,
        ot_rate: employeeData.ot_rate,
        amount: employeeData.amount,
        description: employeeData.description,
      })

      if (error) {
        return { ok: false, error: error.message }
      }
    }

    return { ok: true }
  } catch (error) {
    return { ok: false, error: String(error) }
  }
}

export async function getSiteEmployeesData(siteId: string) {
  const supabase = await createClient()

  try {
    const { data, error } = await supabase
      .from("site_employees")
      .select("*")
      .eq("site_id", siteId)
      .order("created_at", { ascending: false })

    if (error) {
      return { ok: false, error: error.message, data: [] }
    }

    return { ok: true, data: data || [] }
  } catch (error) {
    return { ok: false, error: String(error), data: [] }
  }
}

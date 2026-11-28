import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export type UserRole = "guard" | "admin" | "field_officer"

export async function requireUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/auth/login")
  return { supabase, user }
}

export async function getProfile() {
  const { supabase, user } = await requireUser()
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, phone, role, can_download_reports")
    .eq("id", user.id)
    .single()
  return { supabase, user, profile }
}

export async function requireRole(role: UserRole | UserRole[]) {
  const ctx = await getProfile()
  const roles = Array.isArray(role) ? role : [role]
  if (!ctx.profile?.role || !roles.includes(ctx.profile.role)) {
    redirect(ctx.profile?.role === "admin" ? "/admin" : "/guard")
  }
  return ctx
}

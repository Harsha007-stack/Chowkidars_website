import "server-only"
import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

/**
 * Auth guard for admin API routes. The proxy lets /api/* through without a
 * session check, so every route must call this itself.
 *
 * On a successful authorized request it also writes an entry to public.audit_log
 * (who, what, when) so sensitive downloads are recorded permanently in the
 * database, independent of the hosting plan's log retention.
 *
 * Returns an error response to send back, or null if the caller is allowed.
 */
export async function requireAdminApi(
  req: Request,
  { reports = false }: { reports?: boolean } = {},
) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 })
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, can_download_reports")
    .eq("id", user.id)
    .single()

  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 })
  }
  // Matches the UI, which hides report downloads when can_download_reports is false
  if (reports && profile.can_download_reports === false) {
    return NextResponse.json({ error: "Report download not permitted" }, { status: 403 })
  }

  // Record the authorized access. Never let a logging failure block the download.
  try {
    const url = new URL(req.url)
    await createAdminClient()
      .from("audit_log")
      .insert({
        user_id: user.id,
        user_email: user.email ?? null,
        action: req.method,
        resource: url.pathname,
      })
  } catch {
    // ignore
  }

  return null
}

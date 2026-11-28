import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient } from "@/lib/supabase/server"
import { requireRole } from "@/lib/auth"
import { createSite } from "@/app/admin/actions"
import { SiteQrDialog } from "@/components/site-qr"
import { SiteEditDialog } from "@/components/site-edit-dialog"
import { SiteInvoiceButton } from "@/components/site-invoice-button"
import { DeleteSiteButton } from "@/components/delete-site-button"

export default async function SitesPage() {
  const { profile } = await requireRole("admin")
  const supabase = await createClient()
  const canDownload = profile?.can_download_reports !== false
  
  const { data: sites } = await supabase
    .from("sites")
    .select("id, site_name, address, qr_code_value, created_at, client_name, client_gstin, rate_per_guard, ot_rate, cgst_percent, sgst_percent, igst_percent, apply_gst, weekly_off_choice, weekly_off_days, company_id, reverse_charges, is_out_of_state, add_header, account_type")
    .order("created_at", { ascending: false })

  async function handleCreateSite(formData: FormData): Promise<void> {
    "use server"
    await createSite(formData)
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Sites</h1>
        <p className="text-sm text-muted-foreground">
          Each site has a unique QR code. Guards scan it at the site to mark attendance.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add a new site</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={handleCreateSite} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="grid gap-2">
              <Label htmlFor="site_name">Site name</Label>
              <Input id="site_name" name="site_name" placeholder="e.g. Tower A — Main Gate" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="address">Address (optional)</Label>
              <Input id="address" name="address" placeholder="Street, city" />
            </div>
            <Button type="submit" className="h-10">
              Add site
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All sites</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {sites && sites.length > 0 ? (
            <ul className="divide-y divide-border">
              {sites.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-6"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.site_name}</p>
                    {s.address && <p className="truncate text-xs text-muted-foreground">{s.address}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <SiteQrDialog siteId={s.id} siteName={s.site_name} qrValue={s.qr_code_value} />
                    <SiteEditDialog 
                      siteId={s.id} 
                      siteName={s.site_name} 
                      address={s.address}
                      clientName={s.client_name}
                      clientGstin={s.client_gstin}
                      ratePerGuard={s.rate_per_guard}
                      otRate={s.ot_rate}
                      cgstPercent={s.cgst_percent}
                      sgstPercent={s.sgst_percent}
                      igstPercent={s.igst_percent}
                      applyGst={s.apply_gst}
                      weeklyOffChoice={s.weekly_off_choice}
                      weeklyOffDays={s.weekly_off_days}
                      companyId={s.company_id}
                      reverseCharges={s.reverse_charges}
                      isOutOfState={s.is_out_of_state}
                      addHeader={s.add_header}
                      accountType={s.account_type}
                    />
                    {canDownload && <SiteInvoiceButton siteId={s.id} siteName={s.site_name} />}
                    <DeleteSiteButton siteId={s.id} siteName={s.site_name} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-6 py-10 text-center text-sm text-muted-foreground">No sites yet. Add your first one above.</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

import { QuotationGenerator, type QuotationDraft } from "@/components/quotation-generator"
import { AgreementGenerator, type AgreementDraft } from "@/components/agreement-generator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { requireRole } from "@/lib/auth"

export const metadata = {
  title: "Quotation & Agreement Generator",
  description: "Generate quotations and service agreements for clients",
}

export default async function QuotationGeneratorPage() {
  const { supabase, user } = await requireRole("admin")
  const { data } = await supabase
    .from("admin_settings")
    .select("quotation_draft, agreement_draft")
    .eq("id", user.id)
    .maybeSingle()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Quotation & Agreement Generator</h1>
        <p className="text-muted-foreground mt-2">
          Generate professional quotations and service agreements with salary breakdown for clients
        </p>
      </div>

      <Tabs defaultValue="quotation" className="space-y-6">
        <TabsList>
          <TabsTrigger value="quotation">Quotation</TabsTrigger>
          <TabsTrigger value="agreement">Agreement</TabsTrigger>
        </TabsList>

        <TabsContent value="quotation">
          <QuotationGenerator initialDraft={(data?.quotation_draft ?? {}) as Partial<QuotationDraft>} />
        </TabsContent>

        <TabsContent value="agreement">
          <AgreementGenerator initialDraft={(data?.agreement_draft ?? {}) as Partial<AgreementDraft>} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

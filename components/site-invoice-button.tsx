"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { FileDown, Loader2 } from "lucide-react"
import { generateSiteInvoicePdf, type SiteInvoiceData } from "@/lib/generate-site-invoice"

interface SiteInvoiceButtonProps {
  siteId: string
  siteName: string
}

export function SiteInvoiceButton({ siteId, siteName }: SiteInvoiceButtonProps) {
  const [loading, setLoading] = useState(false)
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [year, setYear] = useState(new Date().getFullYear())
  const [showDatePicker, setShowDatePicker] = useState(false)

  async function handleDownload() {
    setLoading(true)
    try {
      const response = await fetch("/api/admin/site-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId, month, year }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to generate invoice")
      }

      const { invoiceData } = await response.json()

      // Convert ISO date string to Date object
      const invoiceDataWithDate: SiteInvoiceData = {
        ...invoiceData,
        invoiceDate: new Date(invoiceData.invoiceDate),
      }

      generateSiteInvoicePdf(invoiceDataWithDate)
      setShowDatePicker(false)
    } catch (err: any) {
      console.error("[v0] Invoice download failed:", err)
      alert("Failed to generate invoice: " + err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" className="gap-2" onClick={() => setShowDatePicker(!showDatePicker)}>
        <FileDown className="h-4 w-4" />
        Invoice
      </Button>

      {showDatePicker && (
        <div className="flex gap-2 items-center">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="text-sm border border-border rounded px-2 py-1"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {new Date(2024, m - 1).toLocaleString("en-US", { month: "short" })}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="text-sm border border-border rounded px-2 py-1"
          >
            {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <Button size="sm" disabled={loading} onClick={handleDownload}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Download"}
          </Button>
        </div>
      )}
    </div>
  )
}

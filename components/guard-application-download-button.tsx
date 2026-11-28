"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Download, Loader2 } from "lucide-react"
import type { GuardApplicationPdfData } from "@/lib/generate-guard-application-pdf"

export function GuardApplicationDownloadButton({ data }: { data: GuardApplicationPdfData }) {
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function downloadApplication() {
    setDownloading(true)
    setError(null)
    try {
      const { generateGuardApplicationPdf } = await import("@/lib/generate-guard-application-pdf")
      const bytes = await generateGuardApplicationPdf(data)
      const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `${safeFilename(data.fullName || "guard")}-application.pdf`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (cause) {
      console.error("[v0] Guard application PDF download failed:", cause)
      setError("Could not create the application PDF. Try again.")
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant="outline"
        disabled={downloading}
        onClick={downloadApplication}
        aria-label={`Download application PDF for ${data.fullName || "guard"}`}
        className="gap-2"
      >
        {downloading ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Download data-icon="inline-start" />}
        {downloading ? "Preparing PDF…" : "Download application PDF"}
      </Button>
      {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
    </div>
  )
}

function safeFilename(value: string): string {
  return value.trim().replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "") || "guard"
}

"use client"

import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"

type RGB = [number, number, number]

const COLORS = {
  ink: [17, 24, 39] as RGB,
  muted: [40, 40, 40] as RGB,
  border: [0, 0, 0] as RGB,
}

/** One personnel type (e.g. "Security Supervisor", "Security Guard").
 *  You supply Basic / VDA / HRA / Washing Allowance + quantity.
 *  Everything else (EPF, ESI, PT, KLWF, agency charge, etc.) is calculated
 *  from percentages, with sensible defaults matching your sample quotation.
 */
export interface QuotationPersonnel {
  label: string
  dutyType?: "12 Hours" | "8 Hours" | "General Duty"
  qty: number

  basic: number
  vda: number
  hra?: number
  washingAllowance: number

  epfPercent?: number
  epfWageCeiling?: number
  esiPercent?: number
  statutoryBonusPercent?: number
  leaveEncashmentPercent?: number
  professionalTax?: number
  klwf?: number
  uniformWashingAllowance?: number
  relieverChargePercent?: number
  agencyServiceChargePercent?: number
}

export interface QuotationLetterData {
  refNo: string
  date: Date | string

  toName: string
  toCompany: string
  toAddressLines: string[]

  subject: string
}

export interface QuotationData extends QuotationLetterData {
  companyName: string
  companyGstin: string
  companyPsaNumber?: string

  /** Path to your full letterhead image (icons + name + address + contact +
   *  PASRA/GSTIN all baked in — the wide clean header). Save the header
   *  image to your /public folder and point this at it, e.g.
   *  "/chowmps-header-wide.png". Defaults to that path. */
  logoStripUrl?: string

  personnel: QuotationPersonnel[]
  gstPercent?: number

  signatoryName?: string
  signatoryDesignation?: string
}

async function urlToDataUrl(url: string): Promise<{ dataUrl: string; width: number; height: number }> {
  const res = await fetch(url)
  const blob = await res.blob()
  const dataUrl: string = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
  const dims: { width: number; height: number } = await new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve({ width: img.width, height: img.height })
    img.onerror = reject
    img.src = dataUrl
  })
  return { dataUrl, width: dims.width, height: dims.height }
}

function formatDate(d: Date | string): string {
  const dateObj = typeof d === "string" ? new Date(d) : d
  return dateObj.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" })
}

/** Draws the letterhead. The header image (icons + company name + address +
 *  contact + PASRA/GSTIN) is a single wide, clean asset — nothing extra is
 *  drawn on top of it, so there's no risk of duplicate/overlapping text.
 *  Sized to the full content width; height follows the image's own aspect
 *  ratio so it never gets squeezed or stretched. */
async function drawHeader(doc: jsPDF, data: QuotationData, pageW: number, margin: number, contentW: number): Promise<number> {
  let y = margin

  const logoStripUrl = data.logoStripUrl || "/chowmps-header-wide.png"
  const MAX_LOGO_H = 46 // generous cap; the image's own aspect ratio drives actual height

  try {
    const { dataUrl, width, height } = await urlToDataUrl(logoStripUrl)
    const aspect = height / width
    let imgW = contentW
    let imgH = aspect * imgW
    if (imgH > MAX_LOGO_H) {
      imgH = MAX_LOGO_H
      imgW = imgH / aspect
    }
    const imgX = margin + (contentW - imgW) / 2
    doc.addImage(dataUrl, "PNG", imgX, y, imgW, imgH)
    y += imgH + 3
  } catch (e) {
    console.error("Could not load header image:", e)
  }

  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.4)
  doc.line(margin - 2, y, pageW - margin + 2, y)
  y += 7 // clear gap before content — this is what stops content overlapping the header

  return y
}

function calcPersonnel(p: QuotationPersonnel) {
  const epfPercent = p.epfPercent ?? 13
  const epfCeiling = p.epfWageCeiling ?? 15000
  const esiPercent = p.esiPercent ?? 3.25
  const bonusPercent = p.statutoryBonusPercent ?? 0
  const leaveEncashmentPercent = p.leaveEncashmentPercent ?? 0
  const professionalTax = p.professionalTax ?? 200
  const klwf = p.klwf ?? 100
  const uniformWashingAllowance = p.uniformWashingAllowance ?? 600
  const relieverChargePercent = p.relieverChargePercent ?? 0
  const agencyServiceChargePercent = p.agencyServiceChargePercent ?? 10

  const hra = p.hra ?? 0
  const minimumWages = p.basic + p.vda
  const totalWages = minimumWages + hra + p.washingAllowance

  const epfBase = Math.min(minimumWages, epfCeiling)
  const epf = Math.round(epfBase * (epfPercent / 100))
  const esi = Math.round(totalWages * (esiPercent / 100))
  // Reliever / Weekly-Off, Leave Encashment and Statutory Bonus are all
  // computed on Minimum Wages (Basic + VDA) per the client's requirement.
  const statutoryBonus = bonusPercent > 0 ? Math.round(minimumWages * (bonusPercent / 100)) : 0
  const leaveEncashment = leaveEncashmentPercent > 0 ? Math.round(minimumWages * (leaveEncashmentPercent / 100)) : 0
  const relieverCharge = relieverChargePercent > 0 ? Math.round(minimumWages * (relieverChargePercent / 100)) : 0

  const subtotalGrossCost =
    totalWages + epf + esi + statutoryBonus + leaveEncashment + professionalTax + klwf + uniformWashingAllowance

  const total = subtotalGrossCost + relieverCharge
  const agencyServiceCharge = Math.round(total * (agencyServiceChargePercent / 100))
  const ratePerMonth = total + agencyServiceCharge

  return {
    label: p.label,
    dutyType: p.dutyType ?? "12 Hours",
    qty: p.qty,
    basic: p.basic,
    vda: p.vda,
    minimumWages,
    hra,
    washingAllowance: p.washingAllowance,
    totalWages,
    epf,
    esi,
    statutoryBonus,
    leaveEncashment,
    professionalTax,
    klwf,
    uniformWashingAllowance,
    subtotalGrossCost,
    relieverCharge,
    total,
    agencyServiceCharge,
    ratePerMonth,
  }
}

const fmt = (n: number) => Math.round(n).toLocaleString("en-IN")

// ============================================================
// JUSTIFIED TEXT — left AND right edges line up, like the rest of the
// document. Every line except a paragraph's last line gets its word gaps
// stretched evenly to reach the full content width.
// ============================================================
type Word = { text: string; bold: boolean }

function segsToWords(segs: { text: string; bold?: boolean }[]): Word[] {
  const words: Word[] = []
  segs.forEach((seg) => {
    seg.text.split(" ").forEach((w) => {
      if (w === "") return
      words.push({ text: w, bold: !!seg.bold })
    })
  })
  return words
}

function drawJustifiedParagraph(
  doc: jsPDF,
  words: Word[],
  x: number,
  y: number,
  maxWidth: number,
  lineH: number,
  fontSize: number,
  firstLineIndent = 0
): number {
  doc.setFontSize(fontSize)

  const measured = words.map((w) => {
    doc.setFont("helvetica", w.bold ? "bold" : "normal")
    return { ...w, width: doc.getTextWidth(w.text) }
  })
  doc.setFont("helvetica", "normal")
  const spaceWidth = doc.getTextWidth(" ")

  // Break into lines
  const lines: (typeof measured)[] = []
  let current: typeof measured = []
  let currentWidth = 0
  let widthLimit = maxWidth - firstLineIndent

  measured.forEach((w) => {
    const testWidth = currentWidth + (current.length > 0 ? spaceWidth : 0) + w.width
    if (testWidth > widthLimit && current.length > 0) {
      lines.push(current)
      current = [w]
      currentWidth = w.width
      widthLimit = maxWidth
    } else {
      current.push(w)
      currentWidth = testWidth
    }
  })
  if (current.length) lines.push(current)

  let cursorY = y
  lines.forEach((line, lineIdx) => {
    const isLastLine = lineIdx === lines.length - 1
    const indent = lineIdx === 0 ? firstLineIndent : 0
    const availableWidth = maxWidth - indent
    const wordsWidth = line.reduce((s, w) => s + w.width, 0)
    const gaps = line.length - 1

    let gapWidth = spaceWidth
    if (!isLastLine && gaps > 0) {
      gapWidth = (availableWidth - wordsWidth) / gaps
    }

    let cursorX = x + indent
    line.forEach((w, i) => {
      doc.setFont("helvetica", w.bold ? "bold" : "normal")
      doc.text(w.text, cursorX, cursorY)
      cursorX += w.width + (i < line.length - 1 ? gapWidth : 0)
    })
    cursorY += lineH
  })

  return cursorY
}

// ============================================================
// PAGE 1: PROPOSAL LETTER
// ============================================================

function drawLetterPage(doc: jsPDF, data: QuotationData, startY: number, pageW: number, margin: number, contentW: number) {
  let y = startY

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.setTextColor(...COLORS.ink)
  doc.text(`Ref. No: ${data.refNo}`, margin, y)
  doc.text(`Date: ${formatDate(data.date)}`, pageW - margin, y, { align: "right" })
  y += 8

  doc.setFont("helvetica", "normal")
  doc.text("To,", margin, y)
  y += 6

  doc.setFont("helvetica", "bold")
  doc.text(data.toName, margin, y)
  y += 5
  doc.text(data.toCompany, margin, y)
  y += 5

  doc.setFont("helvetica", "normal")
  data.toAddressLines.forEach((line) => {
    doc.text(line, margin, y)
    y += 5
  })
  y += 4

  doc.setFont("helvetica", "bold")
  doc.text(`Subject: ${data.subject}`, margin, y)
  y += 9

  doc.setFont("helvetica", "normal")
  doc.setFontSize(10.5)
  doc.text("Dear Sir/Madam,", margin, y)
  y += 8

  type Seg = { text: string; bold?: boolean }
  const paragraphs: Seg[][] = [
    [
      { text: "We are pleased to introduce " },
      { text: "Chowkidar Security Services", bold: true },
      { text: " as a professionally managed organization providing reliable " },
      { text: "Security and Manpower Services", bold: true },
      { text: " across Karnataka." },
    ],
    [
      { text: "We are an " },
      { text: "authorized PASARA Licence", bold: true },
      { text: " holder for the entire State of Karnataka, an " },
      { text: "ISO-certified organization", bold: true },
      { text: ", and hold a valid " },
      { text: "Labour Licence", bold: true },
      { text: ". We strictly comply with all applicable Government labour laws and statutory requirements, including " },
      { text: "EPF, ESI, GST, the Code on Wages, the Karnataka Labour Welfare Fund (KLWF), and other mandatory compliances", bold: true },
      { text: "." },
    ],
    [
      { text: "Our services include the deployment of " },
      { text: "Security Guards, Security Supervisors, Housekeeping Staff, Office Boys, Helpers, and other skilled and unskilled manpower", bold: true },
      { text: ". All personnel are professionally trained, document-verified, properly uniformed, and supervised to ensure safety, discipline, and efficient operations." },
    ],
    [
      { text: "We are committed to delivering dependable services, timely manpower deployment, statutory compliance, and responsive customer support at competitive rates. We would be grateful for an opportunity to serve your esteemed organization and build a long-term professional association." },
    ],
    [
      { text: "Kindly consider our proposal. We look forward to your positive response and the opportunity to work with your organization." },
    ],
  ]

  const lineH = 5.2
  const indent = 8

  paragraphs.forEach((segs) => {
    const words = segsToWords(segs)
    y = drawJustifiedParagraph(doc, words, margin, y, contentW, lineH, 10.5, indent)
    y += 3
  })

  y += 2
  doc.setFont("helvetica", "normal")
  doc.setFontSize(10.5)
  doc.text("Thank you.", margin, y)
  y += 8

  doc.setFont("helvetica", "bold")
  doc.text("Yours faithfully,", margin, y)
  y += 10

  doc.text(data.signatoryName ?? "Santosh Kale", margin, y)
  y += 5
  doc.setFont("helvetica", "normal")
  doc.text(data.signatoryDesignation ?? "Proprietor", margin, y)
  y += 5
  doc.setFont("helvetica", "bold")
  doc.text(data.companyName, margin, y)
}

// ============================================================
// PAGE 2: SALARY QUOTATION
// ============================================================

function drawQuotationPage(doc: jsPDF, data: QuotationData, startY: number, pageW: number, margin: number, contentW: number) {
  let y = startY

  doc.setFont("helvetica", "bold")
  doc.setFontSize(15)
  doc.setTextColor(...COLORS.ink)
  doc.text("Salary Quotation", pageW / 2, y, { align: "center" })
  y += 3
  doc.setLineWidth(0.4)
  doc.line(margin - 2, y + 2, pageW - margin + 2, y + 2)
  y += 8

  const rows = data.personnel.map(calcPersonnel)
  const gstPercent = data.gstPercent ?? 18

  const head = [["Sl. No.", "Component", ...rows.map((r) => `${r.label} (${r.dutyType})`)]]

  const body: (string | { content: string; styles?: any })[][] = [
    ["1", "Basic", ...rows.map((r) => fmt(r.basic))],
    ["2", "VDA", ...rows.map((r) => fmt(r.vda))],
    [
      { content: "A", styles: { fontStyle: "bold" } },
      { content: "Minimum Wages (Basic + VDA)", styles: { fontStyle: "bold" } },
      ...rows.map((r) => ({ content: fmt(r.minimumWages), styles: { fontStyle: "bold" } })),
    ],
    ["3", "HRA", ...rows.map((r) => fmt(r.hra))],
    ["4", "Washing Allowances", ...rows.map((r) => fmt(r.washingAllowance))],
    [
      { content: "B", styles: { fontStyle: "bold" } },
      { content: "Total Wages", styles: { fontStyle: "bold" } },
      ...rows.map((r) => ({ content: fmt(r.totalWages), styles: { fontStyle: "bold" } })),
    ],
    [
      { content: "C", styles: { fontStyle: "bold" } },
      { content: "Statutory Contributions", styles: { fontStyle: "bold" } },
      ...rows.map(() => ""),
    ],
    ["1", `Employee Provident Fund (EPF) @ ${data.personnel[0]?.epfPercent ?? 13}%`, ...rows.map((r) => fmt(r.epf))],
    ["2", `Employee State Insurance (ESI) @ ${data.personnel[0]?.esiPercent ?? 3.25}%`, ...rows.map((r) => fmt(r.esi))],
    ["3", `Statutory Bonus @ ${data.personnel[0]?.statutoryBonusPercent ?? 0}%`, ...rows.map((r) => fmt(r.statutoryBonus))],
    ["4", `Leave Encashment @ ${data.personnel[0]?.leaveEncashmentPercent ?? 0}%`, ...rows.map((r) => fmt(r.leaveEncashment))],
    ["5", "Professional Tax", ...rows.map((r) => fmt(r.professionalTax))],
    ["6", "The Karnataka Labour Welfare Fund (KLWF)", ...rows.map((r) => fmt(r.klwf))],
    ["7", "Uniform & Washing Allowance", ...rows.map((r) => fmt(r.uniformWashingAllowance))],
    [
      { content: "D", styles: { fontStyle: "bold" } },
      { content: "Subtotal Gross Cost", styles: { fontStyle: "bold" } },
      ...rows.map((r) => ({ content: fmt(r.subtotalGrossCost), styles: { fontStyle: "bold" } })),
    ],
    [
      "1",
      `Reliever / Weekly-Off Charges @ ${data.personnel[0]?.relieverChargePercent ?? 0}%`,
      ...rows.map((r) => fmt(r.relieverCharge)),
    ],
    [
      { content: "E", styles: { fontStyle: "bold" } },
      { content: "Total", styles: { fontStyle: "bold" } },
      ...rows.map((r) => ({ content: fmt(r.total), styles: { fontStyle: "bold" } })),
    ],
    [
      "1",
      `Agency Service Charge @ ${data.personnel[0]?.agencyServiceChargePercent ?? 10}%`,
      ...rows.map((r) => fmt(r.agencyServiceCharge)),
    ],
    [
      { content: "F", styles: { fontStyle: "bold" } },
      { content: "Total Rate Per Month (Per Unit)", styles: { fontStyle: "bold" } },
      ...rows.map((r) => ({ content: fmt(r.ratePerMonth), styles: { fontStyle: "bold" } })),
    ],
  ]

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [
      [
        {
          content: "Monthly Cost Breakdown Per Personnel (12-Hour Shift)",
          colSpan: 2 + rows.length,
          styles: { halign: "center", fontStyle: "bold", fillColor: [255, 255, 255], textColor: COLORS.ink },
        },
      ],
      ...head,
    ],
    body,
    theme: "grid",
    headStyles: { fillColor: [255, 255, 255], textColor: COLORS.ink, fontStyle: "bold", fontSize: 9, halign: "center", lineWidth: 0.3 },
    bodyStyles: { fontSize: 8.5, halign: "center", lineWidth: 0.3 },
    columnStyles: { 0: { halign: "center", cellWidth: 12 }, 1: { halign: "left" } },
    styles: { lineColor: COLORS.border, lineWidth: 0.3, cellPadding: 1.8 },
  })
  // @ts-ignore
  y = (doc as any).lastAutoTable.finalY + 6

  const grossMonthlyBilling = rows.reduce((sum, r) => sum + r.ratePerMonth * r.qty, 0)
  const gstAmount = Math.round(grossMonthlyBilling * (gstPercent / 100))
  const grandTotal = grossMonthlyBilling + gstAmount

  doc.setFont("helvetica", "bold")
  doc.setFontSize(12)
  doc.text("2. Total Monthly Financial Summary", pageW / 2, y, { align: "center" })
  y += 3

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Personnel Deployment", "Qty", "Rate Per Personnel (Monthly)", "Total Amount (Excl. GST)"]],
    body: [
      ...rows.map((r) => [r.label, String(r.qty), fmt(r.ratePerMonth), fmt(r.ratePerMonth * r.qty)]),
      [
        { content: "Gross Monthly Billing", colSpan: 3, styles: { fontStyle: "bold", halign: "right" } },
        { content: fmt(grossMonthlyBilling), styles: { fontStyle: "bold" } },
      ],
      [
        { content: `Add: GST @ ${gstPercent}%`, colSpan: 3, styles: { fontStyle: "bold", halign: "right" } },
        { content: fmt(gstAmount), styles: { fontStyle: "bold" } },
      ],
      [
        { content: "Grand Total Invoice Value", colSpan: 3, styles: { fontStyle: "bold", halign: "right" } },
        { content: fmt(grandTotal), styles: { fontStyle: "bold" } },
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [235, 235, 235], textColor: COLORS.ink, fontStyle: "bold", fontSize: 9, halign: "center", lineWidth: 0.3 },
    bodyStyles: { fontSize: 9, halign: "center", lineWidth: 0.3 },
    columnStyles: { 0: { halign: "left" } },
    styles: { lineColor: COLORS.border, lineWidth: 0.3, cellPadding: 2 },
  })
}

// ============================================================
// PAGE 3+: TERMS & CONDITIONS (now comes AFTER the salary quotation)
// ============================================================

const TERMS_AND_CONDITIONS = [
  { number: "1", title: "Duty Hours:", content: "One shift consists of 8 working hours. Overtime, if any, will be charged as per applicable labour laws." },
  { number: "2", title: "Weekly Off:", content: "One paid weekly off is included. Reliever charges have been considered in the quoted rates." },
  { number: "3", title: "Statutory Compliance:", content: "The agency shall comply with all applicable Government regulations, including PASARA, Minimum Wages, Code on Wages, EPF, ESI, KLWF, Professional Tax, GST, and other statutory requirements." },
  { number: "4", title: "Payment Terms:", content: "Payment shall be released within 7 days from the date of invoice." },
  { number: "5", title: "Rate Revision:", content: "Any revision in Government-notified minimum wages, VDA, statutory contributions, taxes, or other legal liabilities shall be recoverable from the client with immediate effect." },
  { number: "6", title: "Uniform & Replacement:", content: "Uniformed, trained, and police-verified personnel will be deployed. Any unsuitable personnel will be replaced within 24–48 hours, subject to availability." },
  { number: "7", title: "Attendance & Billing:", content: "Monthly invoices shall be raised based on the attendance records maintained at the client site." },
  { number: "8", title: "Client Support:", content: "The client shall provide basic facilities such as a duty post, drinking water, washroom, and other essential amenities." },
  { number: "9", title: "Termination:", content: "Either party may terminate the contract by giving 30 days' written notice." },
  { number: "10", title: "Validity:", content: "This quotation is valid for 30 days from the date of issue." },
  { number: "11", title: "Jurisdiction:", content: "All disputes, if any, shall be subject to the jurisdiction of the competent courts in Bengaluru, Karnataka." },
]

/** Async because it may need to add a page mid-list and redraw the header
 *  on it (drawHeader loads the header image, which is async). */
async function drawTermsAndConditionsPage(
  doc: jsPDF,
  data: QuotationData,
  startY: number,
  pageW: number,
  margin: number,
  contentW: number
) {
  let y = startY
  const pageBottom = 280

  doc.setFont("helvetica", "bold")
  doc.setFontSize(13)
  doc.setTextColor(...COLORS.ink)
  doc.text("Terms & Conditions", pageW / 2, y, { align: "center" })
  y += 4
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.4)
  doc.line(margin - 2, y + 2, pageW - margin + 2, y + 2)
  y += 9

  const lineH = 4.6

  for (const term of TERMS_AND_CONDITIONS) {
    doc.setFont("helvetica", "bold")
    doc.setFontSize(9.5)
    doc.text(`${term.number}.  ${term.title}`, margin, y)
    y += lineH

    const words = segsToWords([{ text: term.content }])
    y = drawJustifiedParagraph(doc, words, margin, y, contentW, lineH, 9.5, 4)
    y += 3

    if (y > pageBottom) {
      doc.addPage()
      y = await drawHeader(doc, data, pageW, margin, contentW)
    }
  }
}

// ============================================================
// MAIN EXPORT
// ============================================================

export async function generateQuotationPdf(data: QuotationData): Promise<void> {
  const doc = new jsPDF({ unit: "mm", format: "a4" })
  const pageW = 210
  const margin = 12
  const contentW = pageW - margin * 2

  // ---- Page 1: Proposal letter ----
  let y = await drawHeader(doc, data, pageW, margin, contentW)
  drawLetterPage(doc, data, y, pageW, margin, contentW)

  // ---- Page 2: Salary quotation ----
  doc.addPage()
  y = await drawHeader(doc, data, pageW, margin, contentW)
  drawQuotationPage(doc, data, y, pageW, margin, contentW)

  // ---- Page 3+: Terms & Conditions (after the quotation, not before) ----
  doc.addPage()
  y = await drawHeader(doc, data, pageW, margin, contentW)
  await drawTermsAndConditionsPage(doc, data, y, pageW, margin, contentW)

  // Page numbers on every page
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8)
    doc.setTextColor(...COLORS.muted)
    doc.text(`Page ${i} of ${pageCount}`, pageW - margin, 292, { align: "right" })
  }

  const filename = `${data.toCompany ? data.toCompany.replace(/\s+/g, "-") + "-" : ""}Quotation.pdf`
  doc.save(filename)
}

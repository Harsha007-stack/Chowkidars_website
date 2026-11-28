"use client"

import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"

type RGB = [number, number, number]

const COLORS = {
  ink: [17, 24, 39] as RGB,
  muted: [40, 40, 40] as RGB,
  border: [0, 0, 0] as RGB,
}

/** One personnel type for the agreement — identical shape to the quotation so
 *  the Service Charges table matches the quotation salary breakdown exactly. */
export interface AgreementPersonnel {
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

export interface AgreementData {
  refNo: string
  date: Date | string

  /** The client ("COMPANY") */
  companyClientName: string
  companyClientAddressLines: string[]
  companyRepresentative: string

  /** Where the agreement is executed, e.g. "Bangalore" */
  placeOfExecution: string

  companyName: string
  companyGstin: string
  companyPsaNumber?: string
  logoStripUrl?: string

  personnel: AgreementPersonnel[]
  gstPercent?: number

  /** Contract term */
  durationText: string
  commencementDate: Date | string
  endDate: Date | string
  noticePeriod: string
  paymentDays: number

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

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"]
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

function longDateParts(d: Date | string): { day: string; month: string; year: string } {
  const dateObj = typeof d === "string" ? new Date(d) : d
  return {
    day: ordinal(dateObj.getDate()),
    month: dateObj.toLocaleDateString("en-GB", { month: "long" }),
    year: String(dateObj.getFullYear()),
  }
}

/** Draws the letterhead image on every page — same asset as the quotation. */
async function drawHeader(doc: jsPDF, data: AgreementData, pageW: number, margin: number, contentW: number): Promise<number> {
  let y = margin

  const logoStripUrl = data.logoStripUrl || "/chowmps-header-wide.png"
  const MAX_LOGO_H = 46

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
  y += 7

  return y
}

function calcPersonnel(p: AgreementPersonnel) {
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
// JUSTIFIED TEXT (shared behaviour with the quotation)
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

const PAGE_BOTTOM = 280

/** Ensures there's room for the next block; adds a page + header if not. */
async function ensureSpace(
  doc: jsPDF,
  y: number,
  needed: number,
  data: AgreementData,
  pageW: number,
  margin: number,
  contentW: number
): Promise<number> {
  if (y + needed > PAGE_BOTTOM) {
    doc.addPage()
    return await drawHeader(doc, data, pageW, margin, contentW)
  }
  return y
}

type Seg = { text: string; bold?: boolean }

async function drawClause(
  doc: jsPDF,
  y: number,
  number: string,
  title: string,
  segs: Seg[],
  data: AgreementData,
  pageW: number,
  margin: number,
  contentW: number,
  opts: { titleAsHeading?: boolean } = {}
): Promise<number> {
  const lineH = 4.7
  y = await ensureSpace(doc, y, 16, data, pageW, margin, contentW)

  if (opts.titleAsHeading && title) {
    doc.setFont("helvetica", "bold")
    doc.setFontSize(11)
    doc.setTextColor(...COLORS.ink)
    doc.text(`${number}. ${title}`, margin, y)
    y += lineH + 1.5
    const words = segsToWords(segs)
    y = drawJustifiedParagraph(doc, words, margin, y, contentW, lineH, 9.8, 0)
  } else {
    const prefixSegs: Seg[] = []
    if (number) prefixSegs.push({ text: `${number} `, bold: true })
    if (title) prefixSegs.push({ text: `${title} `, bold: true })
    const words = segsToWords([...prefixSegs, ...segs])
    y = drawJustifiedParagraph(doc, words, margin, y, contentW, lineH, 9.8, number ? 6 : 0)
  }
  return y + 3
}

// ============================================================
// PAGE 1: RECITALS + SECTION 1
// ============================================================

async function drawRecitalsPage(doc: jsPDF, data: AgreementData, startY: number, pageW: number, margin: number, contentW: number): Promise<number> {
  let y = startY

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.setTextColor(...COLORS.ink)
  doc.text(`Ref. No: ${data.refNo}`, margin, y)
  doc.text(`Date: ${formatDate(data.date)}`, pageW - margin, y, { align: "right" })
  y += 9

  doc.setFont("helvetica", "bold")
  doc.setFontSize(15)
  doc.text("SERVICE AGREEMENT", pageW / 2, y, { align: "center" })
  y += 3
  doc.setLineWidth(0.4)
  doc.line(margin + 45, y + 2, pageW - margin - 45, y + 2)
  y += 9

  const lp = longDateParts(data.date)
  const lineH = 4.9

  const recital1: Seg[] = [
    { text: "ARTICLES OF AGREEMENT made at " },
    { text: `${data.placeOfExecution}`, bold: true },
    { text: ` on this ${lp.day} day of ${lp.month}, in the year ${lp.year}` },
  ]
  y = drawJustifiedParagraph(doc, segsToWords(recital1), margin, y, contentW, lineH, 10)
  y += 3

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.text("BETWEEN:", margin, y)
  y += 6

  const between: Seg[] = [
    { text: "M/s. " },
    { text: data.companyClientName, bold: true },
    { text: `, ${data.companyClientAddressLines.join(", ")}, represented by ${data.companyRepresentative}, hereinafter referred to as the ` },
    { text: '"COMPANY"', bold: true },
    { text: " of the ONE PART;" },
  ]
  y = drawJustifiedParagraph(doc, segsToWords(between), margin, y, contentW, lineH, 10)
  y += 3

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.text("AND", margin, y)
  y += 6

  const and: Seg[] = [
    { text: "M/s " },
    { text: data.companyName, bold: true },
    { text: ", registered under the PASARA Licence (holder for the entire State of Karnataka), an ISO-certified organization holding a valid Labour Licence, hereinafter referred to as the " },
    { text: '"AGENCY"', bold: true },
    { text: " (which expression shall, unless repugnant to the meaning or context thereof, be deemed to mean and include its successors and permitted assigns) of the OTHER PART." },
  ]
  y = drawJustifiedParagraph(doc, segsToWords(and), margin, y, contentW, lineH, 10)
  y += 4

  const whereas: Seg[][] = [
    [
      { text: "WHEREAS", bold: true },
      { text: " the COMPANY has decided to engage on contract the organization, performance, and management of Security Services at its premises; and" },
    ],
    [
      { text: "WHEREAS", bold: true },
      { text: " the AGENCY has offered its services and agreed to undertake the organization, performance, and management of such security services on a contractual basis." },
    ],
  ]
  for (const w of whereas) {
    y = drawJustifiedParagraph(doc, segsToWords(w), margin, y, contentW, lineH, 10)
    y += 3
  }

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.text("NOW THIS AGREEMENT WITNESSETH AS FOLLOWS:", margin, y)
  y += 8

  // Section 1
  doc.setFont("helvetica", "bold")
  doc.setFontSize(11)
  doc.text("1. GENERAL OBLIGATIONS OF THE AGENCY", margin, y)
  y += 6

  const clauses: { n: string; t?: string; c: Seg[] }[] = [
    { n: "1.1", c: [{ text: "The AGENCY has fully surveyed the premises and assessed the requirements of the COMPANY with regard to Security Services." }] },
    { n: "1.2", c: [{ text: "The AGENCY shall arrange, subject to the provisions contained herein, to safeguard the materials and properties of the COMPANY by deploying its personnel in such a manner and at such locations as it considers necessary." }] },
    { n: "1.3", c: [{ text: "This shall include patrolling of required areas at all times during the day and night on a 24-hour basis, checking of cars, institutional transport (including buses), and other vehicles, as well as conducting personal checks as required." }] },
    { n: "1.4", c: [{ text: "The AGENCY shall raise invoices as per the applicable government notification. A copy of the relevant gazette notification shall be made available upon request." }] },
    { n: "1.5", c: [{ text: "The AGENCY shall provide the number of personnel stipulated by the COMPANY and shall arrange replacements at its own expense in case of sickness, absenteeism, leave, or absence of any personnel for any reason whatsoever. In the event that, due to an acute shortage of personnel, it is not immediately possible to provide a suitable replacement, the AGENCY shall ensure that no post is left unmanned and that the remaining security personnel perform the necessary additional duties." }] },
    { n: "1.6", c: [{ text: "The AGENCY shall provide proper uniforms to its personnel, which shall include: Shirt and Trousers, Cap, Lanyard with Whistle, Belt, Shoes, Socks, and Badges. For Housekeeping staff, a separate uniform pattern shall apply. If a special uniform beyond the standard is required, the same shall be provided by the COMPANY." }] },
    { n: "1.7", c: [{ text: "The AGENCY shall arrange periodic surprise checks during day and night to supervise the performance and conduct of the security force deployed and shall submit periodic reports to the COMPANY." }] },
    { n: "1.8", c: [{ text: "The AGENCY shall ensure that no member of the security force deployed by it shall be a member of any Trade Union of employees of the COMPANY, or take any interest in their activities, or involve himself/herself in any Trade Union activities of the employees of the COMPANY." }] },
    { n: "1.9", c: [{ text: "The AGENCY agrees to maintain fire-fighting equipment at the COMPANY's cost as part of its services and shall also render First Aid services in the event of any accidents at the premises." }] },
  ]
  for (const cl of clauses) {
    y = await drawClause(doc, y, cl.n, cl.t ?? "", cl.c, data, pageW, margin, contentW)
  }

  return y
}

// ============================================================
// SECTION 2: SECURITY PERSONNEL
// ============================================================

async function drawPersonnelSection(doc: jsPDF, data: AgreementData, startY: number, pageW: number, margin: number, contentW: number): Promise<number> {
  let y = await ensureSpace(doc, startY, 40, data, pageW, margin, contentW)

  doc.setFont("helvetica", "bold")
  doc.setFontSize(11)
  doc.setTextColor(...COLORS.ink)
  doc.text("2. SECURITY PERSONNEL", margin, y)
  y += 5

  const words = segsToWords([{ text: "The AGENCY shall provide a security force consisting of the following personnel:" }])
  y = drawJustifiedParagraph(doc, words, margin, y, contentW, 4.7, 9.8)
  y += 3

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Sl. No.", "Category", "Shift", "Total"]],
    body: data.personnel.map((p, i) => [String(i + 1), p.label, p.dutyType ?? "12 Hours", String(p.qty)]),
    theme: "grid",
    headStyles: { fillColor: [235, 235, 235], textColor: COLORS.ink, fontStyle: "bold", fontSize: 9, halign: "center", lineWidth: 0.3 },
    bodyStyles: { fontSize: 9, halign: "center", lineWidth: 0.3 },
    columnStyles: { 0: { cellWidth: 18 }, 1: { halign: "left" } },
    styles: { lineColor: COLORS.border, lineWidth: 0.3, cellPadding: 2 },
  })
  // @ts-ignore
  y = (doc as any).lastAutoTable.finalY + 5

  const notes: Seg[][] = [
    [{ text: "The AGENCY and the COMPANY shall jointly review the above requirement at regular intervals, and any suggestion for increase or decrease in the number of personnel shall be mutually discussed and agreed upon." }],
    [{ text: "The AGENCY shall provide additional personnel as required by the COMPANY during the period of this Agreement at rates to be mutually agreed upon (including for Event Security, Temporary Escort, and Protection Services)." }],
  ]
  for (const n of notes) {
    y = await ensureSpace(doc, y, 14, data, pageW, margin, contentW)
    y = drawJustifiedParagraph(doc, segsToWords(n), margin, y, contentW, 4.7, 9.8)
    y += 3
  }

  return y
}

// ============================================================
// SECTION 3: SERVICE CHARGES (salary breakdown, matches quotation)
// ============================================================

function drawServiceChargesSection(doc: jsPDF, data: AgreementData, startY: number, pageW: number, margin: number, contentW: number): number {
  let y = startY

  doc.setFont("helvetica", "bold")
  doc.setFontSize(11)
  doc.setTextColor(...COLORS.ink)
  doc.text("3. SERVICE CHARGES", margin, y)
  y += 5

  const words = segsToWords([
    { text: "In consideration of the services to be rendered by the AGENCY during the term of this Agreement, the COMPANY shall pay to the AGENCY full compensation for all services rendered per month, subject to the various provisions listed herein. The scheduled rates for security personnel shall be as follows:" },
  ])
  y = drawJustifiedParagraph(doc, words, margin, y, contentW, 4.7, 9.8)
  y += 4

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
          content: "Monthly Cost Breakdown Per Personnel",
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
  // @ts-ignore
  y = (doc as any).lastAutoTable.finalY + 5

  const note = segsToWords([
    { text: "Note: ", bold: true },
    { text: `GST @ ${gstPercent}% (or as applicable) shall be charged additionally on the overall monthly billing amount.` },
  ])
  y = drawJustifiedParagraph(doc, note, margin, y, contentW, 4.7, 9.8)
  y += 4

  return y
}

// ============================================================
// SECTIONS 4-9 + SIGNATURES
// ============================================================

async function drawRemainingClauses(doc: jsPDF, data: AgreementData, startY: number, pageW: number, margin: number, contentW: number): Promise<number> {
  let y = startY

  // 4. PAYMENT TERMS
  y = await drawClause(doc, y, "4", "PAYMENT TERMS", [
    { text: `The AGENCY shall submit its service invoices on the 1st of every month. The COMPANY shall make payment within ${data.paymentDays} working days of receipt of the invoice, through NEFT/RTGS only. Billing and wages shall be implemented as per the agreed break-up. Non-payment of invoices within the stipulated period shall be deemed a breach of the terms and conditions of this Agreement. In the event of failure to make payment, the AGENCY reserves the right to withdraw its personnel without prior notice, and thereafter the AGENCY shall not be liable for any loss or damage suffered by the COMPANY.` },
  ], data, pageW, margin, contentW, { titleAsHeading: true })

  y = await drawClause(doc, y, "", "", [
    { text: "Note: ", bold: true },
    { text: "As per Labour Law, the COMPANY, being the Principal Employer, is liable under Section 21(4) of the Contract Labour (Regulation and Abolition) Act, 1970, to ensure timely payment of wages to the contracted security personnel employed by the AGENCY." },
  ], data, pageW, margin, contentW)

  // 5. PILFERAGE / THEFT
  y = await drawClause(doc, y, "5", "PILFERAGE / THEFT", [
    { text: "In the event of any theft or pilferage during the tenure of this Agreement at the COMPANY's premises, the AGENCY shall depute its investigators to conduct a preliminary enquiry and submit a report to the COMPANY. If the preliminary report reveals that the AGENCY's security personnel were involved, whether due to negligence or connivance, the AGENCY shall take appropriate disciplinary action against the culprit(s) and file a First Information Report (FIR) with the concerned police authorities. All disputes arising out of such incidents shall be mutually resolved. The COMPANY may independently report theft or pilferage cases to the police station under its jurisdiction, and the AGENCY shall extend full cooperation and assistance in such matters." },
  ], data, pageW, margin, contentW, { titleAsHeading: true })

  // 6. FACILITIES
  y = await drawClause(doc, y, "6", "FACILITIES", [
    { text: "6.1 The COMPANY shall provide access to a telephone, free of charge, to the security personnel for the purpose of contacting their office or Senior Officers of the COMPANY when required. 6.2 The AGENCY shall not be responsible for recovering personal loans given to its staff members. 6.3 No employee of the AGENCY shall be directly contracted or employed by the COMPANY within a period of nine (9) months of having left the service of the AGENCY. In the event of a breach of this clause, the COMPANY agrees to pay the AGENCY an amount equivalent to twelve (12) months' salaries for each such person recruited. 6.4 The security services stipulated in this Agreement are for the exclusive use of the COMPANY at the contracted premises and shall not be subcontracted to, or utilized by, any third party, or transferred to another premises without prior written consent of the AGENCY." },
  ], data, pageW, margin, contentW, { titleAsHeading: true })

  // 7. PERIOD OF VALIDITY AND COMMENCEMENT
  y = await drawClause(doc, y, "7", "PERIOD OF VALIDITY AND COMMENCEMENT", [
    { text: `This Agreement shall be in force for a period of ` },
    { text: `${data.durationText}`, bold: true },
    { text: `, commencing from ${formatDate(data.commencementDate)} to ${formatDate(data.endDate)}, and shall be liable to be terminated by either party by giving ` },
    { text: `${data.noticePeriod}`, bold: true },
    { text: ` prior written notice to the other party. In lieu of such notice, the party failing to give notice shall pay to the other party compensation equivalent to One Month's Service Charges. Upon expiry of the contract period, the contract shall be deemed to have been extended on the same terms and conditions, until formally terminated by either party as aforesaid.` },
  ], data, pageW, margin, contentW, { titleAsHeading: true })

  // 8. DISPUTE RESOLUTION AND JURISDICTION
  y = await drawClause(doc, y, "8", "DISPUTE RESOLUTION AND JURISDICTION", [
    { text: "Any dispute arising out of or in connection with this Agreement, or any dispute which may arise in the future, shall first be resolved through mutual negotiation and settlement. Failing mutual resolution, the dispute shall be referred to arbitration in accordance with applicable law. All disputes shall be subject to the exclusive jurisdiction of the courts at Bangalore only." },
  ], data, pageW, margin, contentW, { titleAsHeading: true })

  // 9. MISCELLANEOUS
  y = await drawClause(doc, y, "9", "MISCELLANEOUS", [
    { text: "This Agreement constitutes the entire agreement between the parties with respect to the subject matter hereof and supersedes all prior discussions, representations, and agreements. Any amendment or modification to this Agreement shall be valid only if made in writing and duly signed by authorized representatives of both parties." },
  ], data, pageW, margin, contentW, { titleAsHeading: true })

  return y
}

async function drawSignatures(doc: jsPDF, data: AgreementData, startY: number, pageW: number, margin: number, contentW: number): Promise<number> {
  const lp = longDateParts(data.date)
  let y = await ensureSpace(doc, startY, 70, data, pageW, margin, contentW)

  const witness: Seg[] = [
    { text: "IN WITNESS WHEREOF ", bold: true },
    { text: `the parties hereto have signed this Agreement on the ${lp.day} day of ${lp.month} ${lp.year}.` },
  ]
  y = drawJustifiedParagraph(doc, segsToWords(witness), margin, y, contentW, 4.9, 10)
  y += 10

  const colW = contentW / 2
  const leftX = margin
  const rightX = margin + colW

  doc.setFont("helvetica", "bold")
  doc.setFontSize(9.5)
  doc.text(`For M/s. ${data.companyClientName}`, leftX, y)
  doc.text(`For M/s. ${data.companyName}`, rightX, y)
  y += 20

  doc.setFont("helvetica", "normal")
  doc.setFontSize(9.5)
  const rows = ["Signature:", "Name:", "Designation:", "Seal:"]
  let ry = y
  for (const label of rows) {
    doc.text(label, leftX, ry)
    doc.text(label, rightX, ry)
    ry += 8
  }
  // Fill the agency signatory
  doc.setFont("helvetica", "bold")
  doc.text(data.signatoryName ?? "Santosh Kale", rightX + 22, y + 8)
  doc.text(data.signatoryDesignation ?? "Proprietor", rightX + 26, y + 16)
  doc.setFont("helvetica", "normal")

  y = ry + 4
  doc.setFont("helvetica", "bold")
  doc.text("Witnesses:", leftX, y)
  doc.text("Witnesses:", rightX, y)
  y += 7
  doc.setFont("helvetica", "normal")
  doc.text("1. ______________________", leftX, y)
  doc.text("1. ______________________", rightX, y)
  y += 8
  doc.text("2. ______________________", leftX, y)
  doc.text("2. ______________________", rightX, y)
  y += 8

  return y
}

// ============================================================
// MAIN EXPORT
// ============================================================

export async function generateAgreementPdf(data: AgreementData): Promise<void> {
  const doc = new jsPDF({ unit: "mm", format: "a4" })
  const pageW = 210
  const margin = 12
  const contentW = pageW - margin * 2

  let y = await drawHeader(doc, data, pageW, margin, contentW)
  y = await drawRecitalsPage(doc, data, y, pageW, margin, contentW)

  // Personnel + Service Charges start on a fresh page for a clean table layout
  doc.addPage()
  y = await drawHeader(doc, data, pageW, margin, contentW)
  y = await drawPersonnelSection(doc, data, y, pageW, margin, contentW)
  y = await ensureSpace(doc, y, 60, data, pageW, margin, contentW)
  y = drawServiceChargesSection(doc, data, y, pageW, margin, contentW)

  y = await ensureSpace(doc, y, 30, data, pageW, margin, contentW)
  y = await drawRemainingClauses(doc, data, y, pageW, margin, contentW)
  y = await drawSignatures(doc, data, y, pageW, margin, contentW)

  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8)
    doc.setTextColor(...COLORS.muted)
    doc.text(`Page ${i} of ${pageCount}`, pageW - margin, 292, { align: "right" })
  }

  const filename = `${data.companyClientName ? data.companyClientName.replace(/\s+/g, "-") + "-" : ""}Service-Agreement.pdf`
  doc.save(filename)
}

"use client"

import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"

type RGB = [number, number, number]

const COLORS = {
  ink: [17, 24, 39] as RGB,
  muted: [40, 40, 40] as RGB,
  headerBg: [235, 235, 235] as RGB,
  totalBg: [30, 30, 30] as RGB,
  border: [0, 0, 0] as RGB,
}

const RS = "Rs. "
function money(n: number) {
  return `${RS}${Math.round(n).toLocaleString("en-IN")}`
}

export interface GuardInvoiceDetail {
  name: string
  monthlySalary: number
  monthlyRate: number
  designation: string
  presentDays: number
  absentDays: number
  leaveDays: number
  halfDays: number
  dailySalary: number
  payableSalary: number
  shift_start?: string
  shift_end?: string
}

export interface SiteInvoiceData {
  siteName?: string
  clientName: string
  clientAddressLines: string[]
  clientGstin: string

  invoiceNumber: string
  invoiceDate: Date
  refNo?: string
  reverseCharges?: boolean
  month: string
  year: string

  paymentDueDate?: Date
  paymentMode?: string

  companyName: string
  companyShortName?: string
  companyAddress: string
  companyPhone: string
  companyEmail: string
  companyWebsite: string
  companyGstin: string
  companyPsaNumber?: string

  logoStripUrl?: string
  logoStripIsIconsOnly?: boolean
  addHeader?: boolean

  guards: GuardInvoiceDetail[]
  totalDaysInMonth: number
  weeklyOffDays: number
  totalPresentDays: number
  totalAbsentDays: number
  totalWorkingDays: number
  ratePerGuard?: number
  cgstPercent?: number
  sgstPercent?: number
  igstPercent?: number
  applyGst?: boolean
  isOutOfState?: boolean
  agencyCharges?: number

  termsAndConditions?: string[]

  bankAccountHolder: string
  bankAccountNumber: string
  bankName: string
  bankAccountType: string
  bankIfsc: string
  qrCodeUrl?: string
  signatoryLine?: string
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

function monthLabel(month: string, year: string) {
  const n = Number(month)
  const short = !Number.isNaN(n) && n >= 1 && n <= 12 ? MONTH_NAMES[n - 1] : month
  return `${short}-${year.slice(-2)}`
}

function numberToWords(num: number): string {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"]
  const teens = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"]
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]
  const scales = ["", "Thousand", "Lakh", "Crore"]
  if (num === 0) return "Zero"
  let str = ""
  let scaleIdx = 0
  while (num > 0 && scaleIdx < scales.length) {
    let groupNum = num % (scaleIdx === 0 ? 1000 : 100)
    if (groupNum === 0) {
      num = Math.floor(num / (scaleIdx === 0 ? 1000 : 100))
      scaleIdx++
      continue
    }
    let groupStr = ""
    if (groupNum >= 100) {
      groupStr += ones[Math.floor(groupNum / 100)] + " Hundred "
      groupNum %= 100
    }
    if (groupNum >= 20) {
      groupStr += tens[Math.floor(groupNum / 10)] + " "
      groupNum %= 10
    }
    if (groupNum >= 10) {
      groupStr += teens[groupNum - 10] + " "
      groupNum = 0
    } else if (groupNum > 0) {
      groupStr += ones[groupNum] + " "
    }
    if (groupStr.trim()) {
      str = groupStr.trim() + (scales[scaleIdx] ? " " + scales[scaleIdx] : "") + " " + str
    }
    num = Math.floor(num / (scaleIdx === 0 ? 1000 : 100))
    scaleIdx++
  }
  return str.trim()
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

function drawMixedLine(
  doc: jsPDF,
  segments: { text: string; bold?: boolean }[],
  x: number,
  y: number,
  fontSize = 9
) {
  let cursorX = x
  doc.setFontSize(fontSize)
  segments.forEach((seg) => {
    doc.setFont("helvetica", seg.bold ? "bold" : "normal")
    doc.text(seg.text, cursorX, y)
    cursorX += doc.getTextWidth(seg.text)
  })
  return cursorX
}

function isNightShift(shift_start?: string): boolean {
  if (!shift_start) return false
  const hour = parseInt(shift_start.substring(0, 2))
  return hour >= 20 || hour < 8
}

export async function generateSiteInvoicePdf(data: SiteInvoiceData): Promise<void> {
  const doc = new jsPDF({ unit: "mm", format: "a4" })
  const pageW = 210
  const margin = 12
  const contentW = pageW - margin * 2
  let y = margin

  // ============ LOGO STRIP & HEADER (Conditional) ============
  const addHeader = data.addHeader !== false
  const logoStripUrl = data.logoStripUrl || "/chowmps-logo-strip.png"
  const logoStripIsIconsOnly = data.logoStripIsIconsOnly ?? false

  let logoBottomY = y
  
  if (addHeader) {
    // Draw logo strip
    const MAX_LOGO_H = 35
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
      logoBottomY = y
    } catch (e) {
      console.error("Could not load logo strip image:", e)
    }

    // ============ GSTIN AND PSA HEADER (ON SAME LINE) ============
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7.5)
    doc.setTextColor(...COLORS.muted)
    let headerY = y
    let gstiPsaText = ""
    if (data.companyGstin && data.companyPsaNumber) {
      gstiPsaText = `GSTIN : ${data.companyGstin}   PSA/L : ${data.companyPsaNumber}`
      doc.text(gstiPsaText, pageW / 2, headerY, { align: "center" })
      headerY += 2.8
    } else if (data.companyGstin) {
      doc.text(`GSTIN : ${data.companyGstin}`, pageW / 2, headerY, { align: "center" })
      headerY += 2.8
    } else if (data.companyPsaNumber) {
      doc.text(`PSA/L : ${data.companyPsaNumber}`, pageW / 2, headerY, { align: "center" })
      headerY += 2.8
    }
    if (data.companyGstin || data.companyPsaNumber) {
      y = headerY
    }

    // ============ COMPANY NAME / ADDRESS BLOCK ============
    const shouldDrawCompanyText = logoStripIsIconsOnly === true

    if (shouldDrawCompanyText) {
      doc.setFont("helvetica", "bold")
      doc.setFontSize(15)
      doc.setTextColor(...COLORS.ink)
      doc.text(data.companyName, pageW / 2, y, { align: "center" })
      y += 6
      if (data.companyShortName) {
        doc.text(data.companyShortName, pageW / 2, y, { align: "center" })
        y += 5.5
      }

      const addrBandTop = y - 3.2
      const addrBandH = 4.5 * 3 + 3
      doc.setFillColor(232, 244, 253)
      doc.rect(margin - 2, addrBandTop, contentW + 4, addrBandH, "F")

      doc.setFont("helvetica", "normal")
      doc.setFontSize(9)
      doc.setTextColor(...COLORS.muted)
      doc.text(data.companyAddress, pageW / 2, y, { align: "center" })
      y += 4.5
      doc.text(
        `Mob: ${data.companyPhone}   Email: ${data.companyEmail}, ${data.companyWebsite}`,
        pageW / 2, y, { align: "center" }
      )
      y += 4.5
      doc.text(`GSTIN : ${data.companyGstin}`, pageW / 2, y, { align: "center" })
      y += 4
      if (data.companyPsaNumber) {
        doc.text(`PSA/L : ${data.companyPsaNumber}`, pageW / 2, y, { align: "center" })
        y += 4
      }
    } else {
      y = Math.max(y, logoBottomY + 2)
    }
  } else {
    // Header is disabled - leave blank space (approx header height = 30)
    y += 30
  }

  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.4)
  doc.line(margin - 2, y, pageW - margin + 2, y)
  y += 3.5

  // ============ INVOICE NO / DATE / RCM / MONTH ============
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    body: [
      [
        { content: `INVOICE NO : ${data.invoiceNumber}`, styles: { fontStyle: "bold", fontSize: 10.5 } },
        { content: `DATE: ${typeof data.invoiceDate === "string" ? new Date(data.invoiceDate).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-") : data.invoiceDate.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")}`, styles: { fontStyle: "bold", fontSize: 10.5, halign: "right" } },
      ],
      [{ content: `Reverse Charges (RCM): ${data.reverseCharges ? "Yes" : "No"}`, colSpan: 2, styles: { fontSize: 9 } }],
      [{
        content: `INVOICE FOR THE MONTH OF  ${monthLabel(data.month, data.year)}`,
        colSpan: 2,
        styles: { fontStyle: "bold", fontSize: 12, halign: "center" },
      }],
    ],
    theme: "grid",
    styles: { lineColor: COLORS.border, lineWidth: 0.3, cellPadding: 2.2 },
  })
  // @ts-ignore
  y = (doc as any).lastAutoTable.finalY + 2

  // ============ BILL TO / PAYMENT INFO ============
  const leftW = contentW * 0.58
  const rightW = contentW - leftW
  const billBoxTop = y
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.3)

  const billLineH = 3.5
  const billLines = 1 + 1 + data.clientAddressLines.length + 1
  const billBoxH = Math.max(billLines * billLineH + 2, 18)

  // Draw Bill To box with light blue background
  doc.setFillColor(220, 240, 255) // Light blue background
  doc.rect(margin, billBoxTop, leftW, billBoxH, "FD") // Fill and draw
  doc.rect(margin + leftW, billBoxTop, rightW, billBoxH, "FD") // Fill and draw

  let by = billBoxTop + 3.2
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8.5)
  doc.setTextColor(...COLORS.ink)
  doc.text("Bill To:", margin + 2, by)
  by += billLineH
  drawMixedLine(doc, [{ text: "PARTY'S NAME - " }, { text: data.clientName, bold: true }], margin + 2, by, 9)
  by += billLineH
  data.clientAddressLines.forEach((line) => {
    doc.setFont("helvetica", "normal")
    doc.text(line, margin + 2, by)
    by += billLineH
  })
  drawMixedLine(doc, [{ text: "GSTIN- " }, { text: data.clientGstin, bold: false }], margin + 2, by, 9)

  const invoiceDateObj = typeof data.invoiceDate === "string" ? new Date(data.invoiceDate) : data.invoiceDate
  const paymentDueDateObj = typeof data.paymentDueDate === "string" ? new Date(data.paymentDueDate) : data.paymentDueDate

  const dueDate = paymentDueDateObj
    ? paymentDueDateObj.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")
    : new Date(invoiceDateObj.getTime() + 30 * 24 * 60 * 60 * 1000)
      .toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")

  doc.setFont("helvetica", "bold")
  doc.setFontSize(8.5)
  doc.setTextColor(...COLORS.ink)
  doc.text(`Payment Due Date: ${dueDate}`, margin + leftW + rightW / 2, billBoxTop + billBoxH / 2 - 1.5, { align: "center" })
  doc.text(`Payment Mode: ${data.paymentMode ?? "Bank Transfer"}`, margin + leftW + rightW / 2, billBoxTop + billBoxH / 2 + 2, { align: "center" })

  y = billBoxTop + billBoxH + 0.5

  // ============ MAIN SERVICE TABLE ============
  // Calculate amount based on company rate only (not employee salary)
  let totalCompanyRateAmount = 0

  // Create body rows - one for each employee
  let totalOtAmount = 0
  const daysInMonthSafe = data.totalDaysInMonth && data.totalDaysInMonth > 0 ? data.totalDaysInMonth : 30
  const tableBody = data.guards.map((guard) => {
    // Get individual employee weekly off days
    const employeeWeeklyOff = (guard as any).weeklyOffDays || 0

    // Calculate amount = (monthlyRate / totalDaysInMonth) * (weeklyOffDays + presentDays)
    const dailyRate = (guard.monthlyRate || 0) / daysInMonthSafe
    const totalDaysForCalculation = employeeWeeklyOff + (guard.presentDays || 0)
    const amountForThisEmployee = Math.round(dailyRate * totalDaysForCalculation)
    totalCompanyRateAmount += amountForThisEmployee

    // Get OT details
    const otHours = (guard as any).otHours || 0
    const otRate = (guard as any).otRate || 120
    const otAmount = Math.round(otHours * otRate)
    totalOtAmount += otAmount

    return [
      `${guard.name} (${guard.designation || "Guard"})`,
      "1",
      String(daysInMonthSafe),
      String(employeeWeeklyOff), // Individual weekly off for this employee
      String(totalDaysForCalculation), // Number of Days Worked (weeklyOff + presentDays)
      String(guard.presentDays), // Actual Worked Days (unchanged)
      String(otHours), // Over Time Hours
      String(otRate), // Over Time Rate
      otAmount.toLocaleString("en-IN"), // OT Amount (moved here)
      Math.round(guard.monthlyRate || 0).toLocaleString("en-IN"), // Rate
      amountForThisEmployee.toLocaleString("en-IN"), // Amount (last)
    ]
  })

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [[
      "Description", "No. of\nEmployees", "Actual\nDays", "Weekly\noff",
      "Number\nof Days\nWorked", "Actual\nWorked\nDays", "Over Time\n(In Hours)", "Over Time\nRate PH", "OT\nAmount", "Rate", "Amount",
    ]],
    body: tableBody,
    foot: [
      [
        { content: "Total OT Amount", colSpan: 9, styles: { fontStyle: "bold", halign: "right" } },
        { content: Math.round(totalOtAmount).toLocaleString("en-IN"), styles: { fontStyle: "bold", halign: "right" } },
      ],
      [
        { content: "Total", colSpan: 10, styles: { fontStyle: "bold", halign: "center" } },
        { content: Math.round(totalCompanyRateAmount).toLocaleString("en-IN"), styles: { fontStyle: "bold", halign: "right" } },
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [255, 255, 255], textColor: COLORS.ink, fontStyle: "bold", fontSize: 7, halign: "center", lineWidth: 0.3 },
    footStyles: { fillColor: [255, 255, 255], textColor: COLORS.ink, fontSize: 8, lineWidth: 0.3 },
    bodyStyles: { fontSize: 7.5, halign: "center", minCellHeight: 15, valign: "top" },
    columnStyles: { 0: { halign: "left" }, 6: { halign: "right" }, 7: { halign: "right" } },
    styles: { lineColor: COLORS.border, lineWidth: 0.3, cellPadding: 1.2 },
  })
  // @ts-ignore
  y = (doc as any).lastAutoTable.finalY + 0.5

  // ============ TERMS (left) + TAX SUMMARY (right) ============
  const applyGst = data.applyGst !== false
  const isOutOfState = data.isOutOfState ?? false
  const igstPercent = data.igstPercent ?? 18
  const cgstPercent = data.cgstPercent ?? 9
  const sgstPercent = data.sgstPercent ?? 9

  let cgst = 0
  let sgst = 0
  let igst = 0
  // Base amount includes both company rate and OT amount
  const baseAmount = totalCompanyRateAmount + totalOtAmount
  let grandTotal = baseAmount

  if (applyGst) {
    if (isOutOfState) {
      igst = Math.round(baseAmount * (igstPercent / 100))
      grandTotal = baseAmount + igst
    } else {
      cgst = Math.round(baseAmount * (cgstPercent / 100))
      sgst = Math.round(baseAmount * (sgstPercent / 100))
      grandTotal = baseAmount + cgst + sgst
    }
  }

  const terms = data.termsAndConditions ?? [
    "Weekly off included.",
    "Payment terms 30 days from invoice date.",
    "All payments to be made through bank transfer.",
    "Invoice subject to GST.",
    "Services rendered as per agreement.",
  ]

  const taxLeftW = contentW * 0.42
  const taxRightW = contentW - taxLeftW
  const taxBoxTop = y

  // Vertical rhythm for the terms list: generous, fixed gaps so text never
  // crowds the title or the box border, regardless of how many terms there are.
  const termsTitleGap = 5      // title baseline, measured from box top
  const termsLineGap = 4.3     // spacing between each term line
  const termsBottomPad = 3
  const termsCount = terms.length
  const requiredTermsBoxH = termsTitleGap + termsCount * termsLineGap + termsBottomPad

  const minTaxRowH = 5.4
  const requiredTaxBoxH = minTaxRowH * 4
  const taxBoxH = Math.max(requiredTermsBoxH, requiredTaxBoxH)

  // Light blue fill behind the terms box, then border on top
  doc.setFillColor(232, 244, 253)
  doc.rect(margin, taxBoxTop, taxLeftW, taxBoxH, "F")
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.3)
  doc.rect(margin, taxBoxTop, taxLeftW, taxBoxH)

  doc.setFont("helvetica", "bold")
  doc.setFontSize(8.5)
  doc.setTextColor(...COLORS.ink)
  doc.text("Terms & conditions", margin + 2, taxBoxTop + termsTitleGap)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.setTextColor(...COLORS.ink)
  terms.forEach((t, i) => {
    if (t) {
      doc.text(`${i + 1}. ${t}`, margin + 2, taxBoxTop + termsTitleGap + (i + 1) * termsLineGap)
    }
  })

  const taxRows: { label: string; value: string; dark?: boolean }[] = []
  // Show Amount + OT if OT is present
  if (totalOtAmount > 0) {
    const amountPlusOt = totalCompanyRateAmount + totalOtAmount
    taxRows.push({ label: "Add : Amount + OT", value: Math.round(amountPlusOt).toLocaleString("en-IN") })
  }
  if (applyGst) {
    if (isOutOfState) {
      taxRows.push({ label: `Add : IGST @  ${igstPercent}%`, value: Math.round(igst).toLocaleString("en-IN") })
    } else {
      taxRows.push({ label: `Add : CGST @  ${cgstPercent}%`, value: Math.round(cgst).toLocaleString("en-IN") })
      taxRows.push({ label: `Add : SGST @  ${sgstPercent}%`, value: Math.round(sgst).toLocaleString("en-IN") })
    }
  }
  taxRows.push({ label: "Grand Total", value: Math.round(grandTotal).toLocaleString("en-IN"), dark: true })
  taxRows.push({ label: "Balance Due", value: Math.round(grandTotal).toLocaleString("en-IN") })

  let tx = margin + taxLeftW
  const actualRowH = taxBoxH / taxRows.length
  taxRows.forEach((row, i) => {
    const ry = taxBoxTop + i * actualRowH
    if (row.dark) {
      doc.setFillColor(...COLORS.totalBg)
      doc.rect(tx, ry, taxRightW, actualRowH, "F")
      doc.setTextColor(255, 255, 255)
    } else {
      doc.setTextColor(...COLORS.ink)
    }
    doc.rect(tx, ry, taxRightW, actualRowH)
    doc.setFont("helvetica", row.dark ? "bold" : "normal")
    doc.setFontSize(8.5)
    doc.text(row.label, tx + 2, ry + actualRowH / 2 + 1.2)
    doc.text(row.value, tx + taxRightW - 2, ry + actualRowH / 2 + 1.2, { align: "right" })
  })
  doc.setTextColor(...COLORS.ink)

  y = taxBoxTop + taxBoxH + 3

  // ============ AMOUNT IN WORDS (WITH BORDERED BOX - CENTERED) ============
  const amountBoxTop = y
  const amountBoxH = 8

  // Draw box border
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.4)
  doc.rect(margin, amountBoxTop, contentW, amountBoxH)

  // Amount text - centered
  doc.setFont("helvetica", "bold")
  doc.setFontSize(9.5)
  doc.setTextColor(...COLORS.ink)
  const amountLabel = "Total Amount (Rs. - In Words) : "
  const amountText = `${amountLabel} Rupees ${numberToWords(Math.round(grandTotal))} Only`
  doc.text(amountText, margin + contentW / 2, amountBoxTop + amountBoxH / 2 + 0.8, { align: "center" })

  y = amountBoxTop + amountBoxH + 3

  // ============ ACCOUNT / BANK DETAILS (WITH BORDERED BOX) ============
  const accountBoxTop = y
  const accountBoxPadding = 1.8
  const accountBoxH = 20

  // Draw box border
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.4)
  doc.rect(margin, accountBoxTop, contentW, accountBoxH)

  // Title - bold, left side
  doc.setFont("helvetica", "bold")
  doc.setFontSize(8.5)
  doc.setTextColor(...COLORS.ink)
  doc.text(`For : Account Details- ${data.bankAccountHolder}`, margin + accountBoxPadding, accountBoxTop + accountBoxPadding + 1.8)

  // Account details - normal, left side
  doc.setFont("helvetica", "normal")
  doc.setFontSize(7.5)
  let detailY = accountBoxTop + accountBoxPadding + 5
  doc.text(`Account number- ${data.bankAccountNumber}`, margin + accountBoxPadding, detailY)
  detailY += 3
  doc.text(`Bank Name - ${data.bankName}`, margin + accountBoxPadding, detailY)
  detailY += 3
  doc.text(`Account Type - ${data.bankAccountType}`, margin + accountBoxPadding, detailY)
  detailY += 3
  doc.text(`Ifsc code - ${data.bankIfsc}`, margin + accountBoxPadding, detailY)

  // Right side: Payment QR Code (For Chowkidar Security Services)
  // Sized to fit inside the account box (accountBoxH = 26mm) with breathing
  // room top and bottom, and inset from the box's right border by accountBoxPadding.
  const qrCodeSize = 20 // fits comfortably inside the 26mm-tall account box
  const qrX = pageW - margin - accountBoxPadding - qrCodeSize
  const qrY = accountBoxTop + (accountBoxH - qrCodeSize) / 2 // vertically centered in the box

  // Add QR code image (fetch and convert to data URL)
  try {
    const qrUrl = data.qrCodeUrl || "/payment-qr-code.jpeg"
    const qrResponse = await fetch(qrUrl)
    const qrBlob = await qrResponse.blob()
    const qrReader = new FileReader()
    await new Promise((resolve) => {
      qrReader.onload = resolve
      qrReader.readAsDataURL(qrBlob)
    })
    const qrDataUrl = qrReader.result as string
    doc.addImage(qrDataUrl, "JPEG", qrX, qrY, qrCodeSize, qrCodeSize)
  } catch (e) {
    console.warn("[v0] Failed to load QR code image:", e)
    // Fallback: draw a placeholder rectangle
    doc.setDrawColor(200, 200, 200)
    doc.rect(qrX, qrY, qrCodeSize, qrCodeSize)
  }

  y = accountBoxTop + accountBoxH + 3

  doc.setFont("helvetica", "bold")
  doc.setFontSize(9)
  doc.setTextColor(...COLORS.ink)
  doc.text("Authorised Signatory", margin, y)

  // Page numbers
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8)
    doc.setTextColor(...COLORS.muted)
    doc.text(`Page ${i} of ${pageCount}`, pageW - margin, 292, { align: "right" })
  }

  const filename = `${data.siteName ? data.siteName + "-" : ""}Invoice-${data.month}-${data.year}.pdf`
  doc.save(filename)
}

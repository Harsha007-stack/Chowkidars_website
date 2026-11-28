"use client"

import { jsPDF } from "jspdf"
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
import { type GuardDetail } from "@/app/admin/guard-detail-actions"

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Render rupees as "Rs. 3,831" — Helvetica has no ₹ glyph so we avoid it */
function inr(amount: number): string {
  if (amount === 0) return "-"
  return "Rs. " + amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

type RGB = [number, number, number]
const BLACK: RGB = [0, 0, 0]
const GREY: RGB  = [220, 220, 220]

function rgb(doc: jsPDF, type: "text" | "draw" | "fill", c: RGB) {
  if (type === "text") doc.setTextColor(c[0], c[1], c[2])
  if (type === "draw") doc.setDrawColor(c[0], c[1], c[2])
  if (type === "fill") doc.setFillColor(c[0], c[1], c[2])
}

/** Draw a single table row with N cells. */
function drawCells(
  doc: jsPDF,
  y: number,
  rowH: number,
  cells: { x: number; w: number; text: string; align?: "left" | "right" | "center"; bold?: boolean; header?: boolean }[]
) {
  for (const cell of cells) {
    if (cell.header) {
      rgb(doc, "fill", GREY)
      doc.rect(cell.x, y, cell.w, rowH, "FD")
    } else {
      rgb(doc, "fill", [255, 255, 255])
      doc.rect(cell.x, y, cell.w, rowH)
    }
    doc.setFont("helvetica", cell.bold || cell.header ? "bold" : "normal")
    rgb(doc, "text", BLACK)

  const pad = 2
  const lines = doc.splitTextToSize(cell.text, cell.w - pad * 2)
  const lineHeight = 4.2
  const textY = y + (rowH - lines.length * lineHeight) / 2 + 3.2

  if (cell.align === "right") {
  doc.text(lines, cell.x + cell.w - pad, textY, { align: "right" })
  } else if (cell.align === "center") {
  doc.text(lines, cell.x + cell.w / 2, textY, { align: "center" })
  } else {
  doc.text(lines, cell.x + pad, textY)
  }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────────────────────
export function generatePdf(data: GuardDetail) {
  const doc   = new jsPDF({ unit: "mm", format: "a4" })
  const pageW = 210
  const M     = 14
  const CW    = pageW - M * 2
  let   y     = M

  doc.setLineWidth(0.3)
  rgb(doc, "draw", BLACK)
  rgb(doc, "text", BLACK)

  // ── Logo ─────────────────────────────────────────────────────────────────
  const logoSize = 24
  try {
    doc.addImage("/logo.jpg", "JPEG", pageW / 2 - logoSize / 2, y, logoSize, logoSize)
  } catch (e) {
    // Logo loading failed, continue without it
    console.log("[v0] Logo not available")
  }
  y += logoSize + 3

  // ── Company heading ───────────────────────────────────────────────────────
  doc.setFont("helvetica", "bold")
  doc.setFontSize(13)
  doc.text("CHOWKIDAR SECURITY SERVICES", pageW / 2, y, { align: "center" })
  y += 6

  doc.setFontSize(11)
  doc.text("PROFESSIONAL PAY SLIP", pageW / 2, y, { align: "center" })
  y += 5

  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.text("Form XIX: Under Rule 78(1)(b)", pageW / 2, y, { align: "center" })
  y += 7

  // ── Employee info grid ────────────────────────────────────────────────────
  const L  = CW * 0.26
  const V  = CW * 0.24
  const RH = 7

  const X = [M, M + L, M + L + V, M + L + V + L]
  const W = [L, V,     L,          V            ]

  const daysPresent = data.salary.presentDays
  const totalDaysWorked = daysPresent
  const daysAbsent  = data.salary.absentDays
  const rateOfSalary = data.base_salary

  const infoRows: [string, string, string, string][] = [
    ["Employee Name",   data.full_name,                     "Employee ID",   data.employee_id || "N/A"],
    ["Aadhaar No.",     data.aadhaar_number || "N/A",       "PAN No.",        data.pan_number || "N/A"],
    ["Designation",     data.designation || "N/A",            "Month",         data.monthLabel],
    ["UAN No.",         data.epf_uan            || "N/A",   "ESI No.",       data.esi_number       || "N/A"],
    ["Bank Name",       data.bank_name          || "N/A",   "IFSC Code",     data.bank_ifsc        || "N/A"],
    ["Account Number",  data.bank_account_number|| "N/A",   "Site Location", data.site_name        || "N/A"],
    ["Total Days",      String(totalDaysWorked),            "Days Absent",   String(daysAbsent)           ],
    ["Rate of Salary",  inr(rateOfSalary),                  "",              ""                           ],
  ]

  for (const [l1, v1, l2, v2] of infoRows) {
    const valueLineCount = Math.max(
      doc.splitTextToSize(v1, W[1] - 4).length,
      doc.splitTextToSize(v2, W[3] - 4).length,
      1,
    )
    const rowHeight = Math.max(RH, valueLineCount * 4.2 + 2.4)

    drawCells(doc, y, rowHeight, [
      { x: X[0], w: W[0], text: l1 },
      { x: X[1], w: W[1], text: v1 },
      { x: X[2], w: W[2], text: l2 },
      { x: X[3], w: W[3], text: v2 },
    ])
    y += rowHeight
  }

  y += 5

  // ── Earnings / Deductions table ───────────────────────────────────────────
  const s = data.salary

  const EL = CW * 0.34
  const EA = CW * 0.16
  const DL = CW * 0.34
  const DA = CW - EL - EA - DL

  const TRH = 7

  doc.setFontSize(8.5)
  drawCells(doc, y, TRH, [
    { x: M,               w: EL, text: "EARNINGS",             header: true },
    { x: M + EL,          w: EA, text: "AMOUNT (Rs.)",         header: true },
    { x: M + EL + EA,     w: DL, text: "EMPLOYEE DEDUCTIONS",  header: true },
    { x: M + EL + EA + DL,w: DA, text: "AMOUNT (Rs.)",         header: true },
  ])
  y += TRH

  const earningRows: [string, number | null, boolean][] = [
    ["Basic Pay",         s.basic + s.weeklyOffAmount, false],
    ["HRA",               s.hra,              false],
    ["VDA",               s.da,               false],
    ["LTA",               s.lta,              false],
    ["Special Allowance", s.specialAllowance, false],
    ["Bonus",             s.bonus,            false],
    ["Other Allowance",   s.otherAllowance,   false],
    ["OT Amount",         s.otAmount,         false],
    ...(data.leave_encashment_enabled
      ? [["Leave Encashment", s.leaveEncashment, false] as [string, number | null, boolean]]
      : []),
    ["Earned Salary",     s.earned + s.leaveEncashment, true ],
  ]
  const deductionRows: [string, number | null, boolean][] = [
    ["EPF",                       s.epf,            false],
    ["ESI",                       s.esi,            false],
    ["Professional Tax",          s.pt,             false],
    ["EDLI",                      s.edli,           false],
    ["Other Deductions",          s.otherDeduction, false],
    ["",                          null,             false],
    ["",                          null,             false],
    ["",                          null,             false],
    ["",                          null,             false],
    ["Total Employee Deductions", s.totalDeductions,true ],
  ]

  doc.setFontSize(8.5)
  const tableRows = Math.max(earningRows.length, deductionRows.length)
  for (let i = 0; i < tableRows; i++) {
    const [eLabel, eAmt, eBold] = earningRows[i] ?? ["", null, false]
    const [dLabel, dAmt, dBold] = deductionRows[i] ?? ["", null, false]

    drawCells(doc, y, TRH, [
      { x: M,                w: EL, text: eLabel,                                    bold: eBold },
      { x: M + EL,           w: EA, text: eAmt !== null && eAmt !== 0 ? inr(eAmt) : "", align: "right", bold: eBold },
      { x: M + EL + EA,      w: DL, text: dLabel,                                    bold: dBold },
      { x: M + EL + EA + DL, w: DA, text: dAmt !== null && dAmt !== 0 ? inr(dAmt) : "", align: "right", bold: dBold },
    ])
    y += TRH
  }

  // Net Salary row
  rgb(doc, "fill", GREY)
  doc.rect(M,           y, EL + EA, TRH, "FD")
  doc.rect(M + EL + EA, y, DL + DA, TRH, "FD")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(9)
  rgb(doc, "text", BLACK)
  doc.text("Net Salary Payable", M + 2, y + TRH / 2 + 1.3)
  doc.text(inr(s.finalSalary), M + CW - 2, y + TRH / 2 + 1.3, { align: "right" })
  y += TRH + 6

  // ── Employer Contributions ────────────────────────────────────────────────
  const EmpL = CW * 0.50
  const EmpA = CW - EmpL

  doc.setFontSize(8.5)
  drawCells(doc, y, TRH, [
    { x: M,        w: EmpL, text: "EMPLOYER CONTRIBUTIONS", header: true },
    { x: M + EmpL, w: EmpA, text: "AMOUNT (Rs.)",           header: true },
  ])
  y += TRH

  const empRows: [string, number, boolean][] = [
    ["Employer EPF Contribution",    s.employerEpf,               false],
    ["Employer EPS Contribution",    s.employerEps,               false],
    ["Employer ESI Contribution",    s.employerEsi,               false],
    ["Labour Welfare Fund",          0,                           false],
    ["Total Employer Contribution",  s.totalEmployerContribution, true ],
  ]

  for (const [label, amt, bold] of empRows) {
    drawCells(doc, y, TRH, [
      { x: M,        w: EmpL, text: label,                                          bold },
      { x: M + EmpL, w: EmpA, text: amt > 0 || bold ? inr(amt) : "", align: "right", bold },
    ])
    y += TRH
  }

  y += 8

  // ── Signatures ────────────────────────────────────────────────────────────
  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  rgb(doc, "text", BLACK)
  doc.text("Employee Signature: ____________________", M, y)
  doc.text("Authorized Signatory: ____________________", M, y + 6)

  // ── Save ─────────────────────────────────────────────────────────────────
  const safeName = data.full_name.replace(/[^a-z0-9-]+/gi, "_")
  doc.save(`_${safeName}_${data.month}.pdf`)
}

"use client"

import { PDFDocument } from "pdf-lib"

export type GuardApplicationPdfData = {
  applicationNumber: string
  fullName: string
  dateOfBirth: string
  gender: string
  phone: string
  communicationAddress: string
  permanentAddress: string
  aadhaarNumber: string
  panNumber: string
  basicAndDa: number
  specialOtherAllowance: number
  employeePf: number
  otherDeductions: number
  overtimeRate: number
  hra: number
  grossMonthlySalary: number
  employeeEsi: number
  netTakeHome: number
  paymentMode: string
}

const PAGE_REFERENCE = { width: 956, height: 1352 }
const OUTPUT_SCALE = 2
const INK = "#4a2b16"

export async function generateGuardApplicationPdf(data: GuardApplicationPdfData): Promise<Uint8Array> {
  const response = await fetch("/guard-application-template.pdf")
  if (!response.ok) throw new Error("Could not load the application template.")

  const pdf = await PDFDocument.load(await response.arrayBuffer())
  const page = pdf.getPages()[0]
  if (!page) throw new Error("The application template has no pages.")

  const canvas = document.createElement("canvas")
  canvas.width = PAGE_REFERENCE.width * OUTPUT_SCALE
  canvas.height = PAGE_REFERENCE.height * OUTPUT_SCALE
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Could not prepare the application PDF.")

  context.scale(OUTPUT_SCALE, OUTPUT_SCALE)
  context.fillStyle = INK
  context.textBaseline = "middle"

  const today = formatDate(new Date())
  const dateOfBirth = formatDate(data.dateOfBirth)
  const age = calculateAge(data.dateOfBirth)

  drawText(context, data.applicationNumber, 125, 175, 215, 10, true)
  drawText(context, today, 407, 175, 175, 10, false)
  drawMark(context, 666, 175)
  drawText(context, data.fullName, 149, 222, 750, 11, true)
  drawText(context, dateOfBirth, 164, 247, 110, 9, false)
  drawText(context, age, 520, 247, 34, 9, false)
  drawMark(context, data.gender.toLowerCase() === "female" ? 647 : 601, 247)
  drawAddressFields(context, data.communicationAddress, data.permanentAddress)
  drawText(context, data.phone, 119, 483, 330, 9, false)
  drawText(context, data.aadhaarNumber, 106, 655, 340, 9, false)
  drawText(context, data.panNumber, 94, 674, 330, 9, false)

  const salaryRows = [
    { top: 815, left: data.basicAndDa, right: data.hra },
    { top: 831, left: data.specialOtherAllowance, right: data.grossMonthlySalary },
    { top: 847, left: data.employeePf, right: data.employeeEsi },
    { top: 864, left: data.otherDeductions, right: data.netTakeHome },
    { top: 880, left: data.overtimeRate, right: data.paymentMode },
  ]

  for (const row of salaryRows) {
    drawText(context, formatAmount(row.left), 321, row.top, 150, 8.5, false, "right")
    drawText(context, typeof row.right === "number" ? formatAmount(row.right) : row.right, 761, row.top, 148, 8.5, false, "right")
  }

  drawText(context, today, 70, 940, 84, 8, false)

  const png = await fetch(canvas.toDataURL("image/png")).then((result) => result.arrayBuffer())
  const overlay = await pdf.embedPng(png)
  page.drawImage(overlay, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() })

  return pdf.save()
}

function drawAddressFields(
  context: CanvasRenderingContext2D,
  communicationAddress: string,
  permanentAddress: string,
) {
  const top = 330
  const height = 135
  const left = 37
  const right = 919
  const headingHeight = 25
  const gutter = 12
  const columnWidth = (right - left - gutter) / 2
  const rightColumnX = left + columnWidth + gutter

  context.fillStyle = "#ffffff"
  context.fillRect(left, top, right - left, height)
  context.strokeStyle = INK
  context.lineWidth = 1
  context.strokeRect(left, top, columnWidth, height)
  context.strokeRect(rightColumnX, top, columnWidth, height)

  context.fillStyle = "#f3ead7"
  context.fillRect(left + 1, top + 1, columnWidth - 2, headingHeight)
  context.fillRect(rightColumnX + 1, top + 1, columnWidth - 2, headingHeight)
  context.fillStyle = INK
  context.fillRect(left, top + headingHeight, columnWidth, 1)
  context.fillRect(rightColumnX, top + headingHeight, columnWidth, 1)

  drawText(context, "Communication Address", left + 8, top + 13, columnWidth - 16, 10, true)
  drawText(context, "Permanent Address", rightColumnX + 8, top + 13, columnWidth - 16, 10, true)
  drawWrappedText(context, communicationAddress, left + 8, top + 43, columnWidth - 16, 18, 5)
  drawWrappedText(context, permanentAddress, rightColumnX + 8, top + 43, columnWidth - 16, 18, 5)
}

function drawWrappedText(
  context: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
) {
  const words = value.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) {
    drawText(context, "Not provided", x, y, maxWidth, 13, false)
    return
  }

  const lines: string[] = []
  let line = ""
  context.font = "400 14px Arial, sans-serif"

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (context.measureText(candidate).width <= maxWidth) {
      line = candidate
      continue
    }

    if (line) lines.push(line)
    line = word
    while (context.measureText(line).width > maxWidth && line.length > 1) {
      let splitAt = line.length - 1
      while (splitAt > 1 && context.measureText(line.slice(0, splitAt)).width > maxWidth) splitAt -= 1
      lines.push(line.slice(0, splitAt))
      line = line.slice(splitAt)
    }
  }
  if (line) lines.push(line)

  lines.slice(0, maxLines).forEach((text, index) => {
    drawText(context, text, x, y + index * lineHeight, maxWidth, 14, false)
  })
  if (lines.length > maxLines) {
    drawText(context, "…", x, y + maxLines * lineHeight, maxWidth, 14, false)
  }
}

function drawMark(context: CanvasRenderingContext2D, x: number, y: number) {
  context.font = "700 9px Arial, sans-serif"
  context.fillText("X", x, y)
}

function drawText(
  context: CanvasRenderingContext2D,
  value: string | number,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  bold: boolean,
  align: CanvasTextAlign = "left",
) {
  const text = String(value ?? "").trim().toLocaleUpperCase("en-US")
  if (!text) return

  let size = fontSize
  context.textAlign = align
  context.font = `${bold ? "700" : "400"} ${size}px Arial, sans-serif`
  while (context.measureText(text).width > maxWidth && size > 6) {
    size -= 0.5
    context.font = `${bold ? "700" : "400"} ${size}px Arial, sans-serif`
  }

  context.fillText(text, x, y, maxWidth)
}

function formatAmount(amount: number): string {
  return Math.round(Number.isFinite(amount) ? amount : 0).toLocaleString("en-IN")
}

function formatDate(value: string | Date): string {
  if (!value) return ""
  const date = value instanceof Date ? value : new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date)
}

function calculateAge(dateOfBirth: string): string {
  if (!dateOfBirth) return ""
  const birth = new Date(`${dateOfBirth}T00:00:00`)
  if (Number.isNaN(birth.getTime())) return ""

  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const birthdayHasPassed =
    today.getMonth() > birth.getMonth() ||
    (today.getMonth() === birth.getMonth() && today.getDate() >= birth.getDate())
  if (!birthdayHasPassed) age -= 1
  return age >= 0 ? String(age) : ""
}

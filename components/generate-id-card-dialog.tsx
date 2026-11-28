"use client"

import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Download, IdCard, ImagePlus, Loader2 } from "lucide-react"

type GuardIdentity = {
  id: string
  full_name: string | null
  employee_id_number: string | null
  phone: string | null
  blood_group?: string | null
  site_address?: string | null
}

/** The front and back templates use the supplied 591 x 1004 px card designs. */
const FRONT_TEMPLATE = "/guard-id-card-front.png"
const BACK_TEMPLATE = "/guard-id-card-back.png"
const CARD_WIDTH = 591
const CARD_HEIGHT = 1004
const CARD_GAP = 40

// ---- Layout (pixel coordinates measured from the template images) ----------

// Front: round photo placeholder
const PHOTO = { cx: 282, cy: 437, radius: 172 }

// Front: "ID No.:56" placeholder in the header (white area)
const FRONT_ID_CLEAR = { x: 376, y: 144, w: 200, h: 36 }
const FRONT_ID_TEXT = { x: 382, y: 162, maxWidth: 186 }

// Front: value column to the right of the Name / Designation / Employee no / Blood gr labels
const FRONT_VALUE_X = 252
const FRONT_VALUE_MAX_WIDTH = 322
const FRONT_ROWS = {
  name: 677,
  designation: 727,
  employeeNo: 774,
  bloodGroup: 821,
}

const BACK_PHONE_CLEAR = { x: 114, y: 436, w: 372, h: 44 }
const BACK_ADDRESS_CLEAR = { x: 114, y: 520, w: 456, h: 56 }
const BACK_ISSUE_CLEAR = { x: 226, y: 619, w: 190, h: 34 }
const BACK_VALID_CLEAR = { x: 226, y: 676, w: 190, h: 34 }
const BACK_TEXT_X = 120
const BACK_PHONE_Y = 457
const BACK_ADDRESS_Y = 541
const BACK_ISSUE_Y = 635
const BACK_VALID_Y = 693

const SANS = "Arial, Helvetica, sans-serif"
const SERIF = '"Times New Roman", Times, serif'
const INK = "#111"

// ---------------------------------------------------------------------------

export function GenerateIdCardDialog({ guard }: { guard: GuardIdentity }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [photo, setPhoto] = useState<string | null>(null)
  const [photoName, setPhotoName] = useState("")
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function selectPhoto(file?: File) {
    setError(null)
    if (!file) return
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file for the guard photo.")
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Photo must be smaller than 10 MB.")
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setPhoto(reader.result as string)
      setPhotoName(file.name)
    }
    reader.onerror = () => setError("Could not read this photo. Please try another file.")
    reader.readAsDataURL(file)
  }

  async function downloadCard() {
    if (!photo) return
    setGenerating(true)
    setError(null)
    try {
      const blob = await renderIdCardPng(guard, photo)
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `${safeFilename(guard.full_name || "guard")}-id-card-front-back.png`
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      setError("Could not generate the card. Please check your connection and try again.")
    } finally {
      setGenerating(false)
    }
  }

  const idNote = "The front includes the uploaded guard photo. The back includes contact details and validity dates."

  return (
    <Dialog onOpenChange={(open) => { if (!open) setError(null) }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5" aria-label={`Generate ID card for ${guard.full_name || "guard"}`}>
          <IdCard data-icon="inline-start" />
          Generate ID card
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Generate employee ID card</DialogTitle>
          <DialogDescription>
            Upload a clear photo for {guard.full_name || "this guard"}. The front and back download together as one PNG.
          </DialogDescription>
        </DialogHeader>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="Choose guard photo"
          onChange={(event) => selectPhoto(event.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 p-4 text-sm hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {photo ? (
            <>
              {/* The uploaded portrait is preview content, so it has meaningful alt text. */}
              <img src={photo} alt={`Photo selected for ${guard.full_name || "guard"}`} className="size-20 rounded-md object-cover" />
              <span className="max-w-full truncate">{photoName}</span>
              <span className="text-xs text-muted-foreground">Choose a different photo</span>
            </>
          ) : (
            <>
              <ImagePlus className="size-6 text-muted-foreground" aria-hidden="true" />
              <span>Choose guard photo</span>
              <span className="text-xs text-muted-foreground">JPG, PNG, or another image (up to 10 MB)</span>
            </>
          )}
        </button>
        <p className="text-xs text-muted-foreground">{idNote}</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button onClick={downloadCard} disabled={!photo || generating} className="w-full gap-2">
          {generating ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          {generating ? "Generating…" : "Download front and back"}
        </Button>
      </DialogContent>
    </Dialog>
  )
}

/** Draws the front and back templates onto one PNG. */
export async function renderIdCardPng(guard: GuardIdentity, photoDataUrl: string): Promise<Blob> {
  const canvas = document.createElement("canvas")
  canvas.width = CARD_WIDTH * 2 + CARD_GAP
  canvas.height = CARD_HEIGHT
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas is unavailable")

  const [frontTemplate, backTemplate, portrait] = await Promise.all([
    loadImage(FRONT_TEMPLATE),
    loadImage(BACK_TEMPLATE),
    loadImage(photoDataUrl),
  ])
  const idNumber = guard.employee_id_number || guard.id.slice(0, 12)
  const today = new Date()
  const validUntil = new Date(today)
  validUntil.setFullYear(validUntil.getFullYear() + 5)
  const issued = formatDate(today)
  const valid = formatDate(validUntil)

  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textBaseline = "middle"
  ctx.textAlign = "left"

  // ===================== FRONT =====================
  ctx.drawImage(frontTemplate, 0, 0, CARD_WIDTH, CARD_HEIGHT)

  // Guard photo inside the round placeholder (+1px so no template edge peeks out)
  ctx.save()
  ctx.beginPath()
  ctx.arc(PHOTO.cx, PHOTO.cy, PHOTO.radius + 1, 0, Math.PI * 2)
  ctx.clip()
  ctx.fillStyle = "#fff"
  ctx.fillRect(PHOTO.cx - PHOTO.radius - 1, PHOTO.cy - PHOTO.radius - 1, (PHOTO.radius + 1) * 2, (PHOTO.radius + 1) * 2)
  drawCover(ctx, portrait, PHOTO.cx - PHOTO.radius - 1, PHOTO.cy - PHOTO.radius - 1, (PHOTO.radius + 1) * 2, (PHOTO.radius + 1) * 2)
  ctx.restore()

  // Replace the template's "ID No.:56"
  clearRect(ctx, FRONT_ID_CLEAR)
  drawFittedText(ctx, `ID No.: ${idNumber}`, FRONT_ID_TEXT.x, FRONT_ID_TEXT.y, FRONT_ID_TEXT.maxWidth, {
    size: 28,
    minSize: 16,
    family: SANS,
    weight: "bold",
  })

  // Values next to the printed labels (labels are already on the template)
  const frontValue = { size: 28, minSize: 16, family: SERIF, weight: "bold" } as const
  // Long names wrap onto two lines instead of shrinking to an unreadable size
  drawWrappedText(ctx, guard.full_name || "Guard", FRONT_VALUE_X, FRONT_ROWS.name, FRONT_VALUE_MAX_WIDTH, {
    ...frontValue,
    minSize: 20,
    maxLines: 2,
    lineHeight: 26,
  })
  drawFittedText(ctx, "Security Guard", FRONT_VALUE_X, FRONT_ROWS.designation, FRONT_VALUE_MAX_WIDTH, frontValue)
  drawFittedText(ctx, idNumber, FRONT_VALUE_X, FRONT_ROWS.employeeNo, FRONT_VALUE_MAX_WIDTH, frontValue)
  drawFittedText(ctx, guard.blood_group || "—", FRONT_VALUE_X, FRONT_ROWS.bloodGroup, FRONT_VALUE_MAX_WIDTH, frontValue)

  ctx.save()
  ctx.translate(CARD_WIDTH + CARD_GAP, 0)
  ctx.drawImage(backTemplate, 0, 0, CARD_WIDTH, CARD_HEIGHT)

  clearRect(ctx, BACK_PHONE_CLEAR)
  clearRect(ctx, BACK_ADDRESS_CLEAR)
  clearRect(ctx, BACK_ISSUE_CLEAR)
  clearRect(ctx, BACK_VALID_CLEAR)

  drawFittedText(ctx, guard.phone || "—", BACK_TEXT_X, BACK_PHONE_Y, BACK_PHONE_CLEAR.w - 12, {
    size: 28,
    minSize: 16,
    family: SANS,
    weight: "normal",
  })
  drawWrappedText(ctx, guard.site_address || "—", BACK_TEXT_X, BACK_ADDRESS_Y, BACK_ADDRESS_CLEAR.w - 14, {
    size: 26,
    minSize: 18,
    family: SANS,
    weight: "normal",
    maxLines: 2,
    lineHeight: 30,
  })
  const dateStyle = { size: 27, minSize: 18, family: SANS, weight: "bold" } as const
  drawFittedText(ctx, `: ${issued}`, 231, BACK_ISSUE_Y, 185, dateStyle)
  drawFittedText(ctx, `: ${valid}`, 231, BACK_VALID_Y, 185, dateStyle)
  ctx.restore()

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("Could not create the image"))), "image/png"),
  )
}

// ----------------------------- helpers -------------------------------------

type Box = { x: number; y: number; w: number; h: number }
type TextStyle = { size: number; minSize: number; family: string; weight: "normal" | "bold" }

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

/** Paints over a template placeholder (those areas of the template are plain white). */
function clearRect(ctx: CanvasRenderingContext2D, box: Box) {
  ctx.fillStyle = "#fff"
  ctx.fillRect(box.x, box.y, box.w, box.h)
}

/** Fills the box like CSS object-fit: cover, centred. */
function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.max(width / image.width, height / image.height)
  const scaledWidth = image.width * scale
  const scaledHeight = image.height * scale
  ctx.drawImage(image, x + (width - scaledWidth) / 2, y + (height - scaledHeight) / 2, scaledWidth, scaledHeight)
}

function setFont(ctx: CanvasRenderingContext2D, style: TextStyle, size: number) {
  ctx.font = `${style.weight} ${size}px ${style.family}`
}

/** Shrinks the font until the text fits maxWidth, then ellipsizes if it still doesn't. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, style: TextStyle) {
  let size = style.size
  setFont(ctx, style, size)
  while (ctx.measureText(text).width > maxWidth && size > style.minSize) {
    size -= 1
    setFont(ctx, style, size)
  }
  let out = text
  if (ctx.measureText(out).width > maxWidth) {
    // Still too wide at the smallest size: keep the longest prefix that fits with "…"
    out = out.slice(0, -1)
    while (out.length > 1 && ctx.measureText(`${out.trimEnd()}…`).width > maxWidth) {
      out = out.slice(0, -1)
    }
    out = `${out.trimEnd()}…`
  }
  return { text: out, size }
}

/** Single line of text, vertically centred on y, no background box. */
function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  style: TextStyle,
) {
  const fitted = fitText(ctx, text, maxWidth, style)
  ctx.fillStyle = INK
  ctx.fillText(fitted.text, x, y)
}

/** Up to `maxLines` lines, wrapped on spaces; the block is centred vertically on y. */
function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  style: TextStyle & { maxLines: number; lineHeight: number },
) {
  let size = style.size
  let lines: string[] = []
  for (;;) {
    setFont(ctx, style, size)
    lines = wrapLines(ctx, text, maxWidth)
    if (lines.length <= style.maxLines || size <= style.minSize) break
    size -= 1
  }
  if (lines.length > style.maxLines) {
    lines = lines.slice(0, style.maxLines)
    const last = lines[style.maxLines - 1]
    lines[style.maxLines - 1] = fitText(ctx, `${last}…`, maxWidth, { ...style, size }).text
  }
  setFont(ctx, style, size)
  ctx.fillStyle = INK
  const top = y - ((lines.length - 1) * style.lineHeight) / 2
  lines.forEach((line, i) => ctx.fillText(line, x, top + i * style.lineHeight))
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ""
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth || !line) {
      line = candidate
    } else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  return lines
}

/** MM/DD/YYYY, matching the back template. */
function formatDate(date: Date) {
  const mm = String(date.getMonth() + 1).padStart(2, "0")
  const dd = String(date.getDate()).padStart(2, "0")
  return `${mm}/${dd}/${date.getFullYear()}`
}

function safeFilename(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "guard"
}

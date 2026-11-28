'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CalendarDays, Loader2 } from 'lucide-react'

export function AttendanceSheetButton() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })

  const getMonthOptions = () => {
    const months = []
    for (let i = 0; i < 12; i++) {
      const date = new Date()
      date.setMonth(date.getMonth() - i)
      const monthStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      const label = date.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
      months.push({ value: monthStr, label })
    }
    return months
  }

  async function handleDownload() {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch('/api/admin/attendance-sheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month: selectedMonth }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to generate attendance sheet')
      }

      const contentDisposition = response.headers.get('content-disposition')
      let filename = `Chowkidar_Attendance_Sheet_${selectedMonth}.xlsx`
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^"]+)"?/)
        if (match) filename = match[1]
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err: any) {
      console.error('[v0] Download error:', err)
      setError(err.message || 'Failed to download attendance sheet')
    } finally {
      setLoading(false)
    }
  }

  const monthOptions = getMonthOptions()
  const isCurrentMonth =
    selectedMonth === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5" />
          Monthly Attendance Sheet
        </CardTitle>
        <CardDescription>Day-by-day attendance grid for all guards</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error && <div className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <div className="grid gap-2">
          <label htmlFor="attendance-month-select" className="text-sm font-medium">
            Select Month
          </label>
          <select
            id="attendance-month-select"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            disabled={loading}
            className="rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          >
            {monthOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <Button onClick={handleDownload} disabled={loading} className="w-full sm:w-auto">
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <CalendarDays className="mr-2 h-4 w-4" />
              Download {isCurrentMonth ? 'Current Month' : 'Selected Month'}
            </>
          )}
        </Button>
        <p className="text-xs text-muted-foreground">
          Excel grid with each day marked P/A/W plus totals for present, absent, weekly offs, and total days.
        </p>
      </CardContent>
    </Card>
  )
}

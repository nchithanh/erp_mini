export function ymd(input: Date | string) {
  const d = typeof input === 'string' ? new Date(input) : input
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}

export function todayYmd() {
  return ymd(new Date())
}

export function atDay(offset: number, hour = 9, minute = 0) {
  const d = new Date()
  d.setHours(hour, minute, 0, 0)
  d.setDate(d.getDate() + offset)
  return d.toISOString()
}

export function addDaysIso(iso: string, days: number) {
  const d = new Date(iso)
  d.setDate(d.getDate() + days)
  return d.toISOString()
}

export function vnd(n: number) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(Math.round(n || 0))
}

export function fmtDate(iso: string) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(new Date(iso))
}

export function fmtDateTime(iso: string) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

export function daysBetween(fromIso: string, to = new Date()) {
  const a = new Date(ymd(fromIso) + 'T00:00:00')
  const b = new Date(ymd(to) + 'T00:00:00')
  return Math.round((b.getTime() - a.getTime()) / 86400000)
}

export function initials(name: string) {
  const parts = name.split(' ').filter(Boolean)
  const a = parts[0]?.[0] ?? '?'
  const b = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (a + b).toUpperCase()
}

export function roundK(n: number) {
  return Math.round(n / 1000) * 1000
}

export function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const body = rows
    .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n')
  downloadText(filename, `\uFEFF${body}`, 'text/csv;charset=utf-8')
}

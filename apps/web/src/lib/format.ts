// Formatting helpers. The API sends UTC; everything is rendered in the user's IANA timezone.

export type Locale = 'id' | 'en'

export const DEFAULT_TZ = 'Asia/Jakarta'

const localeTag = (locale: Locale): string => (locale === 'id' ? 'id-ID' : 'en-GB')

function safeDate(iso: string | null | undefined): Date | null {
  if (!iso) return null
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(
  iso: string | null | undefined,
  tz: string,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string {
  const date = safeDate(iso)
  if (!date) return '-'
  return new Intl.DateTimeFormat(localeTag(locale), { timeZone: tz, ...options }).format(date)
}

export function formatDateTime(iso: string | null | undefined, tz: string, locale: Locale): string {
  return formatDate(iso, tz, locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatTime(iso: string | null | undefined, tz: string, locale: Locale): string {
  return formatDate(iso, tz, locale, { hour: '2-digit', minute: '2-digit' })
}

export function formatLongToday(tz: string, locale: Locale, now: Date = new Date()): string {
  return new Intl.DateTimeFormat(localeTag(locale), {
    timeZone: tz,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now)
}

/** Calendar day (YYYY-MM-DD) of an instant in the given timezone. */
export function dayKey(iso: string | Date, tz: string): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

export function relativeTime(iso: string | null | undefined, locale: Locale, now: number = Date.now()): string {
  const date = safeDate(iso)
  if (!date) return '-'
  const diff = (date.getTime() - now) / 1000
  const rtf = new Intl.RelativeTimeFormat(localeTag(locale), { numeric: 'auto' })
  const abs = Math.abs(diff)
  if (abs < 60) return rtf.format(Math.round(diff), 'second')
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  return rtf.format(Math.round(diff / 86400), 'day')
}

/** 75 -> "1:15", 3725 -> "1:02:05" */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`
}

/** price_cents is the minor unit; IDR is displayed without decimals. */
export function formatPrice(cents: number, locale: Locale): string {
  return new Intl.NumberFormat(localeTag(locale), {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(cents / 100)
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : (parts[0] ?? '?').slice(0, 2)
  return letters.toUpperCase()
}

export interface CalendarCell {
  key: string
  day: number
  inMonth: boolean
}

/** Six Monday-first weeks covering the given month (month is 1-12). */
export function monthMatrix(year: number, month: number): CalendarCell[] {
  const first = new Date(Date.UTC(year, month - 1, 1))
  const offset = (first.getUTCDay() + 6) % 7
  const start = Date.UTC(year, month - 1, 1 - offset)
  const cells: CalendarCell[] = []
  for (let i = 0; i < 42; i += 1) {
    const date = new Date(start + i * 86_400_000)
    cells.push({
      key: date.toISOString().slice(0, 10),
      day: date.getUTCDate(),
      inMonth: date.getUTCMonth() === month - 1,
    })
  }
  return cells
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1 + delta, 1))
  return date.toISOString().slice(0, 7)
}

export function monthLabel(month: string, locale: Locale): string {
  const [y, m] = month.split('-').map(Number)
  return new Intl.DateTimeFormat(localeTag(locale), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  )
}

/** Converts a datetime-local input value (in the user's timezone) to an ISO UTC string. */
export function localInputToIso(value: string, tz: string): string {
  if (!value) return ''
  const [datePart, timePart = '00:00'] = value.split('T')
  const [y, mo, d] = datePart.split('-').map(Number)
  const [h, mi] = timePart.split(':').map(Number)
  const guess = Date.UTC(y, mo - 1, d, h, mi)
  const offset = tzOffsetMinutes(new Date(guess), tz)
  return new Date(guess - offset * 60_000).toISOString()
}

/** Formats an ISO instant for a datetime-local input in the user's timezone. */
export function isoToLocalInput(iso: string | null | undefined, tz: string): string {
  const date = safeDate(iso)
  if (!date) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00'
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

function tzOffsetMinutes(date: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(date)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'))
  return Math.round((asUtc - date.getTime()) / 60_000)
}

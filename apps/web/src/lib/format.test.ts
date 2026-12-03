import { describe, expect, it } from 'vitest'
import {
  dayKey,
  formatBytes,
  formatDuration,
  formatPrice,
  initials,
  isoToLocalInput,
  localInputToIso,
  monthMatrix,
  shiftMonth,
} from './format'

describe('format helpers', () => {
  it('formats durations as m:ss or h:mm:ss', () => {
    expect(formatDuration(75)).toBe('1:15')
    expect(formatDuration(3725)).toBe('1:02:05')
  })

  it('formats file sizes cleanly', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB')
  })

  it('formats IDR prices without decimals', () => {
    const out = formatPrice(14900000, 'id')
    expect(out).toContain('149.000')
  })

  it('computes initials and month matrix', () => {
    expect(initials('Stella Walton')).toBe('SW')
    expect(initials('Nadia')).toBe('NA')
    const matrix = monthMatrix(2026, 12)
    expect(matrix).toHaveLength(42)
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })

  it('converts Asia/Jakarta local input to UTC ISO and back', () => {
    const iso = localInputToIso('2026-12-10T23:59', 'Asia/Jakarta')
    expect(iso).toBe('2026-12-10T16:59:00.000Z')
    expect(isoToLocalInput(iso, 'Asia/Jakarta')).toBe('2026-12-10T23:59')
    expect(dayKey(iso, 'Asia/Jakarta')).toBe('2026-12-10')
  })
})

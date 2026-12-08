/**
 * TimePicker parse/format helpers. Kept in a sibling module so time-picker.tsx
 * exports only components (React Fast Refresh: react-refresh/only-export-components).
 * `parseTime` / `formatTime` are exported here for reuse/testing.
 */

export type TimeParts = { h12: number; m: number; s: number; meridiem: "AM" | "PM" }

// h[h]:mm[:ss] with optional trailing AM/PM; flexible whitespace, case-insensitive.
const TIME_RE = /^\s*(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?\s*([AaPp][Mm])?\s*$/

/**
 * Parse a loosely-typed time. Accepts 12-hour (with AM/PM) or bare 24-hour
 * (converted to 12-hour + derived meridiem). Returns null if not a valid time.
 */
export function parseTime(raw: string): TimeParts | null {
  const match = raw.match(TIME_RE)
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  const s = match[3] != null ? Number(match[3]) : 0
  const mer = match[4]?.toUpperCase() as "AM" | "PM" | undefined
  if (m > 59 || s > 59) return null

  let h12: number
  let meridiem: "AM" | "PM"
  if (mer) {
    if (h < 1 || h > 12) return null
    h12 = h
    meridiem = mer
  } else {
    if (h < 0 || h > 23) return null
    meridiem = h < 12 ? "AM" : "PM"
    h12 = h % 12 || 12
  }
  return { h12, m, s, meridiem }
}

const pad = (n: number) => String(n).padStart(2, "0")

/** Canonical display string: "hh:mm:ss A". */
export function formatTime(p: TimeParts): string {
  return `${pad(p.h12)}:${pad(p.m)}:${pad(p.s)} ${p.meridiem}`
}

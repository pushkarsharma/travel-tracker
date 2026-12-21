/** Dates are plain `YYYY-MM-DD` strings; day numbers are whole days since 1970 in UTC, so time zones never shift them. */
export type Interval = [start: number, end: number] // inclusive day numbers

const DAY = 86_400_000

export const toDay = (iso: string) => Date.parse(iso + 'T00:00:00Z') / DAY
export const fromDay = (day: number) => new Date(day * DAY).toISOString().slice(0, 10)
export const yearOf = (iso: string) => Number(iso.slice(0, 4))

export function isIsoDate(s: string): boolean {
  return /^(?!0000)\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toDay(s)) && fromDay(toDay(s)) === s
}

/** Today in the user's own time zone. */
export function todayIso(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}

export const yearInterval = (year: number): Interval => [toDay(`${year}-01-01`), toDay(`${year}-12-31`)]

export function clip([a, b]: Interval, [lo, hi]: Interval): Interval | null {
  const s = Math.max(a, lo)
  const e = Math.min(b, hi)
  return s <= e ? [s, e] : null
}

/** Number of distinct days covered, so a day shared by two intervals counts once. */
export function countDays(intervals: Interval[]): number {
  let total = 0
  let covered = -Infinity
  for (const [s, e] of [...intervals].sort((a, b) => a[0] - b[0])) {
    const from = Math.max(s, covered + 1)
    if (e >= from) total += e - from + 1
    covered = Math.max(covered, e)
  }
  return total
}

const fmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
export const formatDate = (iso: string) => fmt.format(toDay(iso) * DAY)
export const formatRange = (start: string, end: string | null) =>
  end ? fmt.formatRange(toDay(start) * DAY, toDay(end) * DAY) : `${formatDate(start)} – now`

export const plural = (n: number, one: string, many = one + 's') => `${n.toLocaleString()} ${n === 1 ? one : many}`

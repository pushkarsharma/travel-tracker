import { byCode, type Country } from './countries'
import { clip, countDays, isIsoDate, toDay, yearInterval, yearOf, type Interval } from './dates'

export interface Stay {
  id: string
  country: string // ISO alpha-2
  place: string
  start: string
  end: string | null // null = still there
  notes: string
}

/** Returns a message describing what is wrong, or null when the dates are fine. */
export function dateProblem(start: string, end: string | null, today: string): string | null {
  if (!isIsoDate(start)) return 'Enter an arrival date.'
  if (end !== null && !isIsoDate(end)) return 'Enter a departure date.'
  if (end !== null && end < start) return 'Departure can’t be before arrival.'
  if (end === null && start > today) return 'Future stays need a departure date.'
  return null
}

export function isStay(x: unknown): x is Stay {
  const s = x as Stay
  return (
    !!s && typeof s.id === 'string' && byCode.has(s.country) && typeof s.place === 'string' &&
    typeof s.notes === 'string' && isIsoDate(s.start) && (s.end === null || (isIsoDate(s.end) && s.end >= s.start))
  )
}

export const newestFirst = (a: Stay, b: Stay) => b.start.localeCompare(a.start) || (b.end ?? '9').localeCompare(a.end ?? '9')

export function intervalOf(s: Stay, today: string): Interval {
  const start = toDay(s.start)
  return [start, s.end ? toDay(s.end) : Math.max(start, toDay(today))]
}

/** The part of a stay that has already happened, within the year if one is given. */
export function elapsed(s: Stay, today: string, year: number | null): Interval | null {
  const past = clip(intervalOf(s, today), [-Infinity, toDay(today)])
  return past && year !== null ? clip(past, yearInterval(year)) : past
}

export const inYear = (s: Stay, year: number | null, today: string) =>
  year === null || clip(intervalOf(s, today), yearInterval(year)) !== null

export interface CountrySummary {
  country: Country
  days: number // days so far; 0 means only planned
  stays: Stay[]
}

/** One row per country, most days first. Arrival and departure days both count. */
export function summarize(stays: Stay[], today: string, year: number | null): CountrySummary[] {
  const groups = Map.groupBy(stays.filter((s) => inYear(s, year, today)), (s) => s.country)
  return [...groups]
    .map(([code, list]) => ({
      country: byCode.get(code)!,
      days: countDays(list.map((s) => elapsed(s, today, year)).filter((i) => i !== null)),
      stays: list.sort(newestFirst),
    }))
    .sort((a, b) => b.days - a.days || a.country.name.localeCompare(b.country.name))
}

/** Distinct days abroad: a travel day shared by two countries counts once here. */
export const totalDays = (stays: Stay[], today: string, year: number | null) =>
  countDays(stays.map((s) => elapsed(s, today, year)).filter((i) => i !== null))

export const staysOn = (stays: Stay[], date: string, today: string) =>
  stays
    .filter((s) => {
      const [a, b] = intervalOf(s, today)
      return a <= toDay(date) && toDay(date) <= b
    })
    .sort((a, b) => a.start.localeCompare(b.start))

/** Every year from the first stay to the last, newest first, including years without travel. */
export function yearsOf(stays: Stay[], today: string): number[] {
  if (!stays.length) return []
  const first = Math.min(...stays.map((s) => yearOf(s.start)))
  const last = Math.max(...stays.map((s) => yearOf(s.end ?? today)))
  return Array.from({ length: last - first + 1 }, (_, i) => last - i)
}

export interface TimelineBar {
  stay: Stay
  from: number // day number, clipped to the year
  to: number
  lane: number
}

/** Lays out one year. Stays that only share a travel day sit on the same lane; real overlaps get their own. */
export function layoutYear(stays: Stay[], year: number, today: string): { bars: TimelineBar[]; lanes: number } {
  const laneEnds: number[] = []
  const bars = stays
    .flatMap((stay) => {
      const part = clip(intervalOf(stay, today), yearInterval(year))
      return part ? [{ stay, from: part[0], to: part[1], lane: 0 }] : []
    })
    .sort((a, b) => a.from - b.from || b.to - a.to)
  for (const bar of bars) {
    const free = laneEnds.findIndex((end) => end <= bar.from)
    bar.lane = free === -1 ? laneEnds.length : free
    laneEnds[bar.lane] = bar.to
  }
  return { bars, lanes: Math.max(1, laneEnds.length) }
}

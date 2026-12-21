import { fromDay, toDay } from './dates'
import type { Stay } from './stays'

/** Made-up stays placed relative to today, so the sample always has past, current-year and planned entries. */
export function sampleStays(today: string): Stay[] {
  const t = toDay(today)
  const rows: [country: string, place: string, daysAgo: number, length: number][] = [
    ['JP', 'Tokyo', 1290, 9], ['JP', 'Kyoto', 1281, 6], ['KR', 'Seoul', 1275, 5],
    ['PT', 'Lisbon', 1090, 34], ['ES', 'Seville', 1056, 8], ['MA', 'Marrakesh', 1048, 7],
    ['MX', 'Oaxaca', 850, 21], ['GT', 'Antigua', 829, 10],
    ['SG', 'Singapore', 655, 3], ['ID', 'Ubud', 652, 40], ['AU', 'Melbourne', 612, 18], ['NZ', 'Queenstown', 594, 14],
    ['IT', 'Bologna', 420, 12], ['MT', 'Valletta', 408, 5], ['DE', 'Berlin', 330, 96],
    ['DK', 'Copenhagen', 280, 4], ['KE', 'Nairobi', 130, 11], ['TZ', 'Zanzibar', 119, 8],
    ['CL', 'Patagonia', -45, 16], ['AR', 'Buenos Aires', -61, 7],
  ]
  return rows.map(([country, place, ago, length], i) => ({
    id: `sample-${i}`, country, place, start: fromDay(t - ago), end: fromDay(t - ago + length), notes: '',
  }))
}

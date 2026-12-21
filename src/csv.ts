import { byCode, findCountry } from './countries'
import { dateProblem, type Stay } from './stays'

const HEADER = ['country', 'place', 'start', 'end', 'notes'] as const

const quote = (s: string) => (/[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s)

export function toCsv(stays: Stay[]): string {
  const rows = [...stays]
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((s) => [byCode.get(s.country)!.name, s.place, s.start, s.end ?? '', s.notes])
  return [HEADER as readonly string[], ...rows].map((r) => r.map(quote).join(',')).join('\r\n') + '\r\n'
}

function parseRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const endRow = () => {
    row.push(cell)
    rows.push(row)
    row = []
    cell = ''
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch !== '"') cell += ch
      else if (text[i + 1] === '"') cell += text[++i]
      else quoted = false
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n') endRow()
    else if (ch !== '\r') cell += ch
  }
  if (cell || row.length) endRow()
  return rows
}

export interface ImportResult {
  stays: Omit<Stay, 'id'>[]
  errors: string[]
}

export function fromCsv(text: string, today: string): ImportResult {
  const [head = [], ...rows] = parseRows(text.replace(/^\uFEFF/, ''))
  const cols = head.map((h) => h.trim().toLowerCase())
  const missing = ['country', 'start', 'end'].filter((h) => !cols.includes(h))
  if (missing.length) return { stays: [], errors: [`Missing column: ${missing.join(', ')}. Expected ${HEADER.join(', ')}.`] }

  const result: ImportResult = { stays: [], errors: [] }
  rows.forEach((cells, i) => {
    if (cells.every((c) => !c.trim())) return
    const get = (name: string) => (cells[cols.indexOf(name)] ?? '').trim()
    const country = findCountry(get('country'))
    const end = get('end') || null
    const problem = country ? dateProblem(get('start'), end, today) : `Unknown country “${get('country')}”.`
    if (problem || !country) {
      // Spreadsheets like to reformat dates, so spell the format out.
      const hint = problem?.startsWith('Enter') ? ' Use YYYY-MM-DD.' : ''
      result.errors.push(`Row ${i + 2}: ${problem}${hint}`)
    } else {
      result.stays.push({ country: country.code, place: get('place'), start: get('start'), end, notes: get('notes') })
    }
  })
  return result
}

const key = (s: Omit<Stay, 'id'>) => JSON.stringify([s.country, s.place, s.start, s.end])

/** Adds imported stays, skipping ones already present so re-importing a backup is harmless. */
export function mergeStays(current: Stay[], incoming: Omit<Stay, 'id'>[], newId: () => string) {
  const seen = new Set(current.map(key))
  const added: Stay[] = []
  for (const s of incoming) {
    if (seen.has(key(s))) continue
    seen.add(key(s))
    added.push({ ...s, id: newId() })
  }
  return { stays: [...current, ...added], added: added.length }
}

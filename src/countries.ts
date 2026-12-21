import data from './countries.json'

export interface Country {
  code: string // ISO 3166-1 alpha-2
  num: string | null // ISO numeric, matches the map shapes
  name: string
  alt: string[]
  continent: string
  flag: string
  lat: number
  lng: number
}

export const COUNTRIES = data as Country[]
export const byCode = new Map(COUNTRIES.map((c) => [c.code, c]))

const norm = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

const lookup = new Map<string, Country>()
// Common names win over codes, which win over alternative spellings.
for (const c of COUNTRIES) lookup.set(norm(c.name), c)
for (const c of COUNTRIES) if (!lookup.has(norm(c.code))) lookup.set(norm(c.code), c)
for (const c of COUNTRIES) for (const a of c.alt) if (norm(a) && !lookup.has(norm(a))) lookup.set(norm(a), c)

/** Finds a country by name, ISO code or common alternative spelling. */
export const findCountry = (text: string) => lookup.get(norm(text))

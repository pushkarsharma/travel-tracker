// Regenerates src/countries.json, a trimmed copy of the `world-countries` dataset.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'

const all = createRequire(import.meta.url)('world-countries')
// Everyday names the dataset lacks.
const extra = { TR: ['Turkey'], CZ: ['Czech Republic'], MM: ['Burma'], CI: ["Cote d'Ivoire"], NL: ['Holland'], GB: ['Britain'] }

const rows = all
  .map((c) => ({
    code: c.cca2,
    // Matches the feature ids in world-atlas. Kosovo has no ISO number there.
    num: c.ccn3 || null,
    name: c.name.common,
    alt: [...new Set([c.name.official, c.cca3, ...c.altSpellings, ...(extra[c.cca2] ?? [])])],
    continent: c.region === 'Americas' ? (c.subregion === 'South America' ? 'South America' : 'North America') : c.region,
    flag: c.flag,
    lat: c.latlng[0],
    lng: c.latlng[1],
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'))
writeFileSync(new URL('../src/countries.json', import.meta.url), '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n')
console.log(`${rows.length} countries`)

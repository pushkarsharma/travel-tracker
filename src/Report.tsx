import type { ReactNode } from 'react'
import { formatDate, plural } from './dates'
import type { CountrySummary, Stay } from './stays'
import { Timeline } from './Timeline'
import { WorldMap } from './WorldMap'

interface Props {
  name: string
  year: number | null
  years: number[]
  stays: Stay[]
  summary: CountrySummary[]
  today: string
  stats: ReactNode
  table: ReactNode
}

const nothing = () => {}

/**
 * The page that gets printed or saved as a PDF. It stays laid out off screen rather than being
 * `display: none`, because the charts measure themselves to decide which labels fit.
 */
export function Report({ name, year, years, stays, summary, today, stats, table }: Props) {
  return (
    <div className="report" aria-hidden="true">
      <h1>{name}</h1>
      <p className="muted">International travel, {year ?? 'all time'} · Created {formatDate(today)}</p>
      {stats}
      <section>
        <h2>Days in each country</h2>
        <WorldMap summary={summary} active={null} onSelect={nothing} setTip={nothing} fixed />
      </section>
      <section>
        <h2>Timeline</h2>
        <Timeline stays={stays} years={year === null ? years : [year]} today={today} date="" active={null} onSelect={nothing} setTip={nothing} />
      </section>
      <section>
        <h2>Countries</h2>
        <ul className="report-countries">
          {summary.map(({ country, days }) => (
            <li key={country.code}><span>{country.flag} {country.name}</span><span className="muted">{days ? plural(days, 'day') : 'Planned'}</span></li>
          ))}
        </ul>
      </section>
      <section>
        <h2>All stays</h2>
        {table}
      </section>
      <p className="muted">Arrival and departure days both count. A day split between two countries counts once in “Days abroad”.</p>
    </div>
  )
}

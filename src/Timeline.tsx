import { byCode } from './countries'
import { formatRange, fromDay, plural, toDay, yearInterval, yearOf } from './dates'
import { intervalOf, layoutYear, type Stay, type TimelineBar } from './stays'
import { useWidth, type Tip } from './ui'

const LANE = 26
const MIN_BAR = 5
const GAP = 2
const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(Date.UTC(2024, m, 1)))
const monthName = (style: 'short' | 'narrow') => {
  const f = new Intl.DateTimeFormat(undefined, { month: style, timeZone: 'UTC' })
  return MONTHS.map((d) => f.format(d))
}
const SHORT = monthName('short')
const NARROW = monthName('narrow')

const ctx = document.createElement('canvas').getContext('2d')
function textWidth(text: string): number {
  if (!ctx) return Infinity
  ctx.font = '500 12px system-ui, -apple-system, "Segoe UI", sans-serif'
  return ctx.measureText(text).width
}

interface Props {
  stays: Stay[]
  years: number[]
  today: string
  date: string // looked-up date, or ''
  active: Set<string> | null
  onSelect: (code: string) => void
  setTip: (tip: Tip | null) => void
}

export function Timeline({ stays, years, today, date, active, onSelect, setTip }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const names = width < 480 ? NARROW : SHORT

  return (
    <div className="timeline">
      <div className="axis" ref={ref} aria-hidden="true">{names.map((m, i) => <span key={i}>{m}</span>)}</div>
      {years.map((year) => {
        const [first, last] = yearInterval(year)
        const at = (day: number) => ((day - first) / (last - first + 1)) * 100 // percent, so it survives resizing for print
        const { bars, lanes } = layoutYear(stays, year, today)
        const line = (iso: string, className: string) =>
          yearOf(iso) === year && <span className={className} style={{ left: `${at(toDay(iso))}%` }} />
        return (
          <div className="year" key={year}>
            <h3>{year}</h3>
            <div className="lanes" style={{ height: lanes * LANE + 8 }}>
              {names.map((_, m) => <span key={m} className="tick" style={{ left: `${at(toDay(`${year}-${String(m + 1).padStart(2, '0')}-01`))}%` }} />)}
              {bars.map((bar) => (
                <Bar key={bar.stay.id} bar={bar} x={at(bar.from)} w={at(Math.max(bar.to, bar.from + 1)) - at(bar.from)} trackWidth={width}
                  today={today} dim={!!active && !active.has(bar.stay.country)} onSelect={onSelect} setTip={setTip} />
              ))}
              {line(today, 'today')}
              {date && line(date, 'playhead')}
            </div>
          </div>
        )
      })}
    </div>
  )
}

interface BarProps {
  bar: TimelineBar
  x: number // percent of the year
  w: number
  trackWidth: number // px
  today: string
  dim: boolean
  onSelect: (code: string) => void
  setTip: (tip: Tip | null) => void
}

function Bar({ bar, x, w, trackWidth, today, dim, onSelect, setTip }: BarProps) {
  const { stay } = bar
  const country = byCode.get(stay.country)!
  const planned = stay.start > today
  const range = formatRange(stay.start, stay.end)
  const [a, b] = intervalOf(stay, today)
  const days = plural(b - a + 1, 'day')
  const title = stay.place ? `${stay.place}, ${country.name}` : country.name
  const label = [`${country.flag} ${country.name}`, country.flag].find((l) => textWidth(l) + 12 <= (w / 100) * trackWidth - GAP)
  const tip = (
    <>
      <strong>{range}</strong>
      <div>{country.flag} {title}</div>
      <div className="muted">{days}{planned && ', planned'}</div>
      {stay.notes && <div className="muted notes">{stay.notes}</div>}
    </>
  )
  // A stay running past either end of the year keeps a square edge there.
  const edges = `${stay.start < fromDay(bar.from) ? ' from-before' : ''}${b > bar.to ? ' runs-on' : ''}`
  return (
    <button
      className={`bar${planned ? ' planned' : ''}${dim ? ' dim' : ''}${edges}`}
      style={{ left: `${x}%`, width: `max(${MIN_BAR}px, calc(${w}% - ${GAP}px))`, top: bar.lane * LANE + 5 }}
      aria-label={`${title}, ${range}, ${days}${planned ? ', planned' : ''}`}
      onPointerMove={(e) => setTip({ x: e.clientX, y: e.clientY, content: tip })}
      onPointerLeave={() => setTip(null)}
      onFocus={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        setTip({ x: r.left + r.width / 2, y: r.top, content: tip })
      }}
      onBlur={() => setTip(null)}
      onClick={() => onSelect(stay.country)}
    >
      {label}
    </button>
  )
}

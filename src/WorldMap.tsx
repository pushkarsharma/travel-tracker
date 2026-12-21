import { geoNaturalEarth1, geoPath } from 'd3-geo'
import { select } from 'd3-selection'
import { zoom, zoomIdentity, type ZoomBehavior } from 'd3-zoom'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { feature } from 'topojson-client'
import world from 'world-atlas/countries-50m.json'
import { COUNTRIES, type Country } from './countries'
import { formatRange, plural } from './dates'
import type { CountrySummary } from './stays'
import { useWidth, type Tip } from './ui'

const W = 960
const H = 490
const MAX_ZOOM = 16
const DOT = 5 // px radius of the marker standing in for countries too small to see
const TOO_SMALL = 9 // px

const BINS = [
  { min: 1, label: '1–7 days' },
  { min: 8, label: '8–30' },
  { min: 31, label: '31–90' },
  { min: 91, label: '91 or more' },
]
const binOf = (days: number) => BINS.findLastIndex((b) => days >= b.min) + 1

const projection = geoNaturalEarth1().fitExtent([[2, 2], [W - 2, H - 2]], { type: 'Sphere' })
const path = geoPath(projection)
const byNum = new Map(COUNTRIES.filter((c) => c.num).map((c) => [c.num, c]))
const kosovo = COUNTRIES.find((c) => c.code === 'XK')
const outline = path({ type: 'Sphere' })!

const shapes = feature(world, world.objects.countries).features.map((f) => {
  const [[x0, y0], [x1, y1]] = path.bounds(f)
  return {
    // Kosovo's shape carries no ISO number.
    country: f.id ? byNum.get(String(f.id)) : f.properties.name === 'Kosovo' ? kosovo : undefined,
    d: path(f) ?? '',
    size: Math.max(x1 - x0, y1 - y0),
  }
})
const sizes = new Map<string, number>()
for (const s of shapes) if (s.country) sizes.set(s.country.code, Math.max(s.size, sizes.get(s.country.code) ?? 0))

interface Props {
  summary: CountrySummary[]
  active: Set<string> | null // when set, every other country is dimmed
  onSelect: (code: string | null) => void
  setTip: (tip: Tip | null) => void
  fixed?: boolean // no zooming, for print
}

export function WorldMap({ summary, active, onSelect, setTip, fixed = false }: Props) {
  const [svgRef, width] = useWidth<SVGSVGElement>()
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown>>(null)
  const [t, setT] = useState(zoomIdentity)
  const byCode = new Map(summary.map((s) => [s.country.code, s]))

  useEffect(() => {
    if (fixed) return
    const behavior = zoom<SVGSVGElement, unknown>()
      .extent([[0, 0], [W, H]])
      .translateExtent([[0, 0], [W, H]])
      .scaleExtent([1, MAX_ZOOM])
      // Leave plain scrolling and one-finger swipes to the page until the map is zoomed in.
      .filter(function (e: WheelEvent & Partial<TouchEvent> & MouseEvent) {
        if (e.type === 'wheel') return e.ctrlKey || e.metaKey
        if (e.touches && e.touches.length < 2) return zoomed
        return !e.button && !e.ctrlKey
      })
      .on('zoom', (e) => {
        zoomed = e.transform.k > 1
        setT(e.transform)
        setTip(null)
      })
    let zoomed = false
    zoomRef.current = behavior
    const svg = select(svgRef.current!)
    svg.call(behavior)
    return () => void svg.on('.zoom', null)
  }, [svgRef, setTip, fixed])

  const zoomBy = (factor: number) => zoomRef.current?.scaleBy(select(svgRef.current!), factor)
  const reset = () => zoomRef.current?.transform(select(svgRef.current!), zoomIdentity)

  // Converts screen pixels into map units at the current size and zoom.
  const px = W / (width || W) / t.k

  const handlers = (country: Country | undefined) => {
    const row = country && byCode.get(country.code)
    return {
      onPointerMove: (e: PointerEvent) =>
        country && setTip({ x: e.clientX, y: e.clientY, content: <CountryTip country={country} row={row} /> }),
      onPointerLeave: () => setTip(null),
      onClick: () => onSelect(row ? row.country.code : null),
    }
  }
  const markClass = (code: string | undefined) => {
    const row = code ? byCode.get(code) : undefined
    if (!row) return 'land'
    const fill = row.days ? `bin-${binOf(row.days)}` : 'planned'
    return `land visited ${fill}${active && !active.has(code!) ? ' dim' : ''}`
  }
  const dots = summary.filter((s) => (sizes.get(s.country.code) ?? 0) < TOO_SMALL * px)

  return (
    <>
      <div className="map">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`World map with ${plural(summary.length, 'country', 'countries')} highlighted. The country list has the same information.`}
          style={{ touchAction: t.k > 1 ? 'none' : 'pan-x pan-y' }}
        >
          <g transform={t.toString()}>
            <path d={outline} className="sphere" onClick={() => onSelect(null)} />
            {shapes.map((s, i) => <path key={i} d={s.d} className={markClass(s.country?.code)} {...handlers(s.country)} />)}
            {dots.map(({ country }) => {
              const [cx, cy] = projection([country.lng, country.lat])!
              return (
                <g key={country.code} className="spot" {...handlers(country)}>
                  <circle cx={cx} cy={cy} r={12 * px} fill="transparent" />
                  <circle cx={cx} cy={cy} r={DOT * px} className={`${markClass(country.code)} dot`} />
                </g>
              )
            })}
          </g>
        </svg>
        {!fixed && <div className="zoom" role="group" aria-label="Map zoom">
          <button onClick={() => zoomBy(1.8)} disabled={t.k >= MAX_ZOOM} aria-label="Zoom in">+</button>
          <button onClick={() => zoomBy(1 / 1.8)} disabled={t.k <= 1} aria-label="Zoom out">−</button>
          {t.k > 1 && <button onClick={reset}>Reset</button>}
        </div>}
      </div>
      <ul className="legend" aria-label="Map key">
        {BINS.map((b, i) => <li key={b.min}><i className={`bin-${i + 1}`} />{b.label}</li>)}
        {summary.some((s) => !s.days) && <li><i className="planned" />Planned</li>}
      </ul>
    </>
  )
}

function CountryTip({ country, row }: { country: Country; row: CountrySummary | undefined }) {
  const shown = row?.stays.slice(0, 5) ?? []
  return (
    <>
      <strong>{country.flag} {country.name}</strong>
      {row && <div>{row.days ? plural(row.days, 'day') : 'Planned'}</div>}
      {shown.map((s) => <div key={s.id} className="muted">{formatRange(s.start, s.end)}{s.place && ` · ${s.place}`}</div>)}
      {row && row.stays.length > shown.length && <div className="muted">and {row.stays.length - shown.length} more</div>}
    </>
  )
}

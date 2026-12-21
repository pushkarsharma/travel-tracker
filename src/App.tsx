import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { byCode } from './countries'
import { fromCsv, mergeStays, toCsv } from './csv'
import { formatDate, formatRange, isIsoDate, plural, toDay, todayIso, yearOf } from './dates'
import { fileSafe, type Profile } from './profiles'
import { ProfilesDialog, type ProfileName } from './ProfilesDialog'
import { Report } from './Report'
import { sampleStays } from './sample'
import { StayForm } from './StayForm'
import { inYear, intervalOf, newestFirst, staysOn, summarize, totalDays, yearsOf, type CountrySummary, type Stay } from './stays'
import { newId, useProfiles } from './storage'
import { Timeline } from './Timeline'
import { Tooltip, type Tip } from './ui'
import { WorldMap } from './WorldMap'

interface Notice {
  text: string
  details?: string[]
  undo?: () => void
}

function useToday() {
  const [today, setToday] = useState(() => todayIso())
  useEffect(() => {
    const refresh = () => setToday(todayIso())
    const timer = setInterval(refresh, 60_000)
    return () => clearInterval(timer)
  }, [])
  return today
}

export function App() {
  const today = useToday()
  const { profiles, problem, active: profile, activate, update } = useProfiles()
  const saved = profile.stays
  const [sample, setSample] = useState(false)
  const [yearChoice, setYear] = useState<number | null>(null)
  const [date, setDate] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [editing, setEditing] = useState<Stay | 'new' | null>(null)
  const [managing, setManaging] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const stays = useMemo(() => (sample ? sampleStays(today) : saved), [sample, saved, today])
  const years = useMemo(() => yearsOf(stays, today), [stays, today])
  const year = yearChoice !== null && years.includes(yearChoice) ? yearChoice : null
  const summary = useMemo(() => summarize(stays, today, year), [stays, today, year])
  const listed = useMemo(() => stays.filter((s) => inYear(s, year, today)).sort(newestFirst), [stays, today, year])
  const visited = summary.filter((s) => s.days > 0)
  const planned = summary.length - visited.length

  const lookup = isIsoDate(date) ? date : ''
  const found = lookup ? staysOn(stays, lookup, today) : []
  const selected = picked && summary.some((s) => s.country.code === picked) ? picked : null
  const active = lookup ? new Set(found.map((s) => s.country)) : selected ? new Set([selected]) : null

  const pickCountry = (code: string | null) => {
    setDate('')
    setPicked(code === selected ? null : code)
  }
  const pickDate = (value: string) => {
    setDate(value)
    setPicked(null)
    if (isIsoDate(value) && year !== null && yearOf(value) !== year) setYear(null)
  }
  const resetView = () => {
    setSample(false)
    setPicked(null)
    setDate('')
    setYear(null)
  }

  const setStays = (id: string, change: (stays: Stay[]) => Stay[]) =>
    update((list) => list.map((p) => (p.id === id ? { ...p, stays: change(p.stays) } : p)))
  const switchProfile = (id: string) => {
    activate(id)
    resetView()
    setNotice(null)
  }
  const saveProfiles = (rows: ProfileName[]) => {
    const removed = profiles.filter((p) => !rows.some((r) => r.id === p.id))
    const added = rows.filter((r) => !profiles.some((p) => p.id === r.id))
    update((list) => rows.map((r): Profile => ({ ...r, stays: list.find((p) => p.id === r.id)?.stays ?? [] })))
    setManaging(false)
    if (added.length) switchProfile(added[added.length - 1].id)
    else if (removed.includes(profile)) switchProfile(rows[0].id)
    setNotice(
      removed.length
        ? { text: `Deleted ${removed.map((p) => p.name).join(', ')}.`, undo: () => update((list) => [...list, ...removed]) }
        : null,
    )
  }

  const saveStay = (values: Omit<Stay, 'id'>) => {
    if (editing && editing !== 'new') setStays(profile.id, (list) => list.map((s) => (s.id === editing.id ? { ...values, id: s.id } : s)))
    else {
      setStays(profile.id, (list) => [...list, { ...values, id: newId() }])
      if (sample) resetView()
    }
    setEditing(null)
    setNotice(null)
  }
  const removeStay = (stay: Stay) => {
    const { id } = profile
    setStays(id, (list) => list.filter((s) => s.id !== stay.id))
    setNotice({ text: `Deleted ${byCode.get(stay.country)!.name}, ${formatRange(stay.start, stay.end)}.`, undo: () => setStays(id, (list) => [...list, stay]) })
  }
  const importFile = async (file: File) => {
    const { stays: incoming, errors } = fromCsv(await file.text(), today)
    const merged = mergeStays(saved, incoming, newId)
    if (merged.added) {
      setStays(profile.id, () => merged.stays)
      if (sample) resetView()
    }
    const skipped = incoming.length - merged.added
    setNotice({
      text: `Imported ${plural(merged.added, 'stay')} for ${profile.name}.${skipped ? ` Skipped ${skipped} already here.` : ''}${errors.length ? ` ${plural(errors.length, 'problem')}:` : ''}`,
      details: errors,
    })
  }
  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob(['\uFEFF' + toCsv(saved)], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `travel-${fileSafe(profile.name)}-${today}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  // Browsers suggest the page title as the PDF's file name.
  const reportName = sample ? 'Sample traveller' : profile.name
  const fileTitle = `Travel-${fileSafe(reportName)}-${year ?? 'all-time'}`
  useEffect(() => {
    const title = document.title
    const before = () => {
      flushSync(() => setReporting(true)) // also covers printing from the browser's own menu
      document.title = fileTitle
    }
    const after = () => { document.title = title }
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      after()
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [fileTitle])
  const exportPdf = () => {
    flushSync(() => setReporting(true))
    window.print()
  }

  const stats = (
    <dl className="stats">
      <Stat label="Countries and territories" value={visited.length} note={planned ? `${planned} more planned` : undefined} />
      <Stat label="Days abroad" value={totalDays(stays, today, year)} />
      <Stat label="Stays" value={listed.filter((s) => s.start <= today).length} />
      <Stat label="Continents" value={new Set(visited.map((s) => s.country.continent)).size} />
    </dl>
  )

  return (
    <>
    <main>
      <header>
        <div className="who">
          <h1>Travel tracker</h1>
          {!sample && (
            <>
              <select aria-label="Profile" value={profile.id} onChange={(e) => switchProfile(e.target.value)}>
                {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <button onClick={() => setManaging(true)}>Edit profiles</button>
            </>
          )}
        </div>
        <div className="actions">
          <button onClick={() => fileRef.current!.click()}>Import CSV</button>
          <button onClick={exportCsv} disabled={sample || !saved.length}>Export CSV</button>
          <button onClick={exportPdf} disabled={!stays.length}>Export PDF</button>
          <button className="primary" onClick={() => setEditing('new')}>Add stay</button>
        </div>
        <input
          ref={fileRef} type="file" accept=".csv,text/csv" hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void importFile(file).catch(() => setNotice({ text: 'That file couldn’t be read.' }))
          }}
        />
      </header>

      {problem && <p className="banner error" role="alert">{problem}</p>}
      {sample && (
        <div className="banner">
          <span>You’re looking at made-up sample stays.</span>
          <button onClick={resetView}>Close sample</button>
        </div>
      )}
      {notice && (
        <div className="banner" role="status">
          <div>
            {notice.text}
            {!!notice.details?.length && <ul>{notice.details.slice(0, 8).map((d) => <li key={d}>{d}</li>)}</ul>}
            {(notice.details?.length ?? 0) > 8 && <span className="muted">and {notice.details!.length - 8} more</span>}
          </div>
          <div className="actions">
            {notice.undo && <button onClick={() => { notice.undo!(); setNotice(null) }}>Undo</button>}
            <button onClick={() => setNotice(null)}>Dismiss</button>
          </div>
        </div>
      )}

      {!stays.length ? (
        <section className="card empty">
          <h2>No stays yet for {profile.name}</h2>
          <p>Add each country visited, with the arrival and departure dates. They’ll appear on a world map and a year-by-year timeline.</p>
          <div className="actions">
            <button className="primary" onClick={() => setEditing('new')}>Add the first stay</button>
            <button onClick={() => { setSample(true); setNotice(null) }}>Look at a sample</button>
          </div>
          <p className="muted">To import many at once, use a CSV with the columns <code>country, place, start, end, notes</code> and dates as <code>YYYY-MM-DD</code>.</p>
        </section>
      ) : (
        <>
          <div className="filters">
            <label>
              Period
              <select value={year ?? ''} onChange={(e) => { setYear(e.target.value ? Number(e.target.value) : null); setDate('') }}>
                <option value="">All time</option>
                {years.map((y) => <option key={y}>{y}</option>)}
              </select>
            </label>
            <label>
              Where was I on
              <input type="date" value={date} onChange={(e) => pickDate(e.target.value)} />
            </label>
            {lookup && (
              <>
                <Answer date={lookup} found={found} today={today} />
                <button onClick={() => setDate('')}>Clear date</button>
              </>
            )}
          </div>

          {stats}

          <div className="split">
            <section className="card">
              <h2>Days in each country</h2>
              <WorldMap summary={summary} active={active} onSelect={pickCountry} setTip={setTip} />
            </section>
            <section className="card list">
              <h2>Countries</h2>
              <CountryList summary={summary} selected={selected} onSelect={pickCountry} />
            </section>
          </div>

          <section className="card">
            <h2>Timeline</h2>
            <Timeline stays={stays} years={year === null ? years : [year]} today={today} date={lookup} active={active} onSelect={pickCountry} setTip={setTip} />
          </section>

          <section className="card">
            <h2>All stays</h2>
            <StayTable stays={listed} today={today} actions={sample ? undefined : { edit: setEditing, remove: removeStay }} />
          </section>
        </>
      )}

      <footer className="muted">
        Profiles and stays are saved only in this browser. Export a CSV of each profile to back it up or move it to another device. Arrival and departure days both count; a day split between two countries counts once in “Days abroad”.
      </footer>

      {editing && <StayForm stay={editing === 'new' ? null : editing} today={today} onSave={saveStay} onClose={() => setEditing(null)} />}
      {managing && <ProfilesDialog profiles={profiles} onSave={saveProfiles} onClose={() => setManaging(false)} />}
      <Tooltip tip={tip} />
    </main>
    {reporting && stays.length > 0 && (
      <Report name={reportName} year={year} years={years} stays={stays} summary={summary} today={today} stats={stats}
        table={<StayTable stays={listed} today={today} />} />
    )}
    </>
  )
}

function Stat({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value.toLocaleString()}{note && <small>{note}</small>}</dd>
    </div>
  )
}

function Answer({ date, found, today }: { date: string; found: Stay[]; today: string }) {
  if (!found.length) return <output>No stay recorded for {formatDate(date)}.</output>
  return (
    <output>
      {found.map((s) => {
        const country = byCode.get(s.country)!
        const [a, b] = intervalOf(s, today)
        return (
          <div key={s.id}>
            <strong>{country.flag} {s.place ? `${s.place}, ` : ''}{country.name}</strong>{' '}
            <span className="muted">day {toDay(date) - a + 1} of {b - a + 1}{s.end === null && ' so far'}</span>
          </div>
        )
      })}
    </output>
  )
}

function CountryList({ summary, selected, onSelect }: { summary: CountrySummary[]; selected: string | null; onSelect: (code: string) => void }) {
  const ref = useRef<HTMLUListElement>(null)
  // Bring a country picked on the map or timeline into view, scrolling only this list.
  useEffect(() => {
    const list = ref.current
    const item = list?.querySelector<HTMLElement>('[aria-expanded="true"]')?.parentElement
    if (!list || !item) return
    const top = item.offsetTop - list.offsetTop
    if (top < list.scrollTop || top + item.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top
  }, [selected])

  if (!summary.length) return <p className="muted">No stays in this period.</p>
  return (
    <ul ref={ref}>
      {summary.map(({ country, days, stays }) => {
        const open = selected === country.code
        return (
          <li key={country.code}>
            <button aria-expanded={open} onClick={() => onSelect(country.code)}>
              <span>{country.flag} {country.name}</span>
              <span className="muted">{days ? plural(days, 'day') : 'Planned'}</span>
            </button>
            {open && (
              <ol>
                {stays.map((s) => <li key={s.id}>{formatRange(s.start, s.end)}{s.place && <span className="muted"> · {s.place}</span>}</li>)}
              </ol>
            )}
          </li>
        )
      })}
    </ul>
  )
}

interface StayTableProps {
  stays: Stay[]
  today: string
  actions?: { edit: (stay: Stay) => void; remove: (stay: Stay) => void }
}

function StayTable({ stays, today, actions }: StayTableProps) {
  return (
    <div className="scroll">
      <table>
        <thead><tr><th>Country</th><th>Place</th><th>Dates</th><th className="num">Days</th>{actions && <th><span className="sr">Actions</span></th>}</tr></thead>
        <tbody>
          {stays.map((s) => {
            const country = byCode.get(s.country)!
            const range = formatRange(s.start, s.end)
            const [a, b] = intervalOf(s, today)
            return (
              <tr key={s.id}>
                <td className="nowrap">{country.flag} {country.name}</td>
                <td>{s.place}{s.notes && <div className="muted notes">{s.notes}</div>}</td>
                <td className="nowrap">{range}{s.start > today && <span className="muted"> (planned)</span>}</td>
                <td className="num">{(b - a + 1).toLocaleString()}</td>
                {actions && (
                  <td className="nowrap row-actions">
                    <button aria-label={`Edit ${country.name}, ${range}`} onClick={() => actions.edit(s)}>Edit</button>
                    <button aria-label={`Delete ${country.name}, ${range}`} onClick={() => actions.remove(s)}>Delete</button>
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

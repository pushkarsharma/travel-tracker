import { useState, type FormEvent } from 'react'
import { byCode, COUNTRIES, findCountry } from './countries'
import { dateProblem, type Stay } from './stays'
import { Dialog } from './ui'

interface Props {
  stay: Stay | null // null when adding
  today: string
  onSave: (stay: Omit<Stay, 'id'>) => void
  onClose: () => void
}

export function StayForm({ stay, today, onSave, onClose }: Props) {
  const [country, setCountry] = useState(stay ? byCode.get(stay.country)!.name : '')
  const [place, setPlace] = useState(stay?.place ?? '')
  const [start, setStart] = useState(stay?.start ?? '')
  const [end, setEnd] = useState(stay?.end ?? '')
  const [ongoing, setOngoing] = useState(stay ? stay.end === null : false)
  const [notes, setNotes] = useState(stay?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const match = findCountry(country)
    if (!match) return setError('Choose a country from the list.')
    const until = ongoing ? null : end
    const problem = dateProblem(start, until, today)
    if (problem) return setError(problem)
    onSave({ country: match.code, place: place.trim(), start, end: until, notes: notes.trim() })
  }

  return (
    <Dialog title={stay ? 'Edit stay' : 'Add a stay'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <label>
          Country
          <input list="countries" value={country} onChange={(e) => setCountry(e.target.value)} autoFocus autoComplete="off" />
          <datalist id="countries">{COUNTRIES.map((c) => <option key={c.code} value={c.name} />)}</datalist>
        </label>
        <label>
          <span>City or place <span className="muted">(optional)</span></span>
          <input value={place} onChange={(e) => setPlace(e.target.value)} autoComplete="off" />
        </label>
        <div className="pair">
          <label>
            Arrived
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label>
            Left
            <input type="date" value={ongoing ? '' : end} min={start || undefined} disabled={ongoing} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>
        <label className="check">
          <input type="checkbox" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)} /> I’m still there
        </label>
        <label>
          <span>Notes <span className="muted">(optional)</span></span>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary">{stay ? 'Save changes' : 'Add stay'}</button>
        </div>
      </form>
    </Dialog>
  )
}

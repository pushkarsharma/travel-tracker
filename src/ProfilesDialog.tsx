import { useState, type FormEvent } from 'react'
import { plural } from './dates'
import { nameProblem, type Profile } from './profiles'
import { newId } from './storage'
import { Dialog } from './ui'

export type ProfileName = Pick<Profile, 'id' | 'name'>

interface Props {
  profiles: Profile[]
  onSave: (rows: ProfileName[]) => void
  onClose: () => void
}

/** Edits a draft of the profile list; nothing changes until it is saved. */
export function ProfilesDialog({ profiles, onSave, onClose }: Props) {
  const [rows, setRows] = useState<ProfileName[]>(() => profiles.map(({ id, name }) => ({ id, name })))
  const [error, setError] = useState<string | null>(null)
  const staysIn = (id: string) => profiles.find((p) => p.id === id)?.stays.length ?? 0
  const removed = profiles.filter((p) => p.stays.length && !rows.some((r) => r.id === p.id))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const problem = nameProblem(rows.map((r) => r.name))
    if (problem) return setError(problem)
    onSave(rows.map((r) => ({ id: r.id, name: r.name.trim() })))
  }

  return (
    <Dialog title="Profiles" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className="muted">Each person has their own stays, map and timeline.</p>
        <ul className="profile-rows">
          {rows.map((row, i) => (
            <li key={row.id}>
              <input
                aria-label={`Name of profile ${i + 1}`} value={row.name} placeholder="Name" maxLength={60} autoComplete="off"
                autoFocus={!profiles.some((p) => p.id === row.id)}
                onChange={(e) => setRows(rows.map((r) => (r.id === row.id ? { ...r, name: e.target.value } : r)))}
              />
              <span className="muted">{plural(staysIn(row.id), 'stay')}</span>
              <button type="button" disabled={rows.length === 1} aria-label={`Delete ${row.name || 'profile'}`} onClick={() => setRows(rows.filter((r) => r.id !== row.id))}>
                Delete
              </button>
            </li>
          ))}
        </ul>
        <div><button type="button" onClick={() => setRows([...rows, { id: newId(), name: '' }])}>Add a person</button></div>
        {removed.map((p) => <p key={p.id}>Saving will delete {p.name} and their {plural(p.stays.length, 'stay')}.</p>)}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary">Save</button>
        </div>
      </form>
    </Dialog>
  )
}

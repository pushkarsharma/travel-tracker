import { isStay, type Stay } from './stays'

export interface Profile {
  id: string
  name: string
  stays: Stay[]
}

export const firstProfile = (stays: Stay[] = []): Profile => ({ id: 'default', name: 'Me', stays })

/** Reads saved profiles, or the plain list of stays saved before profiles existed. `dropped` counts unreadable entries. */
export function parseSaved(profilesJson: string | null, oldStaysJson: string | null): { profiles: Profile[]; dropped: number } {
  let dropped = 0
  const readStays = (list: unknown) => {
    if (!Array.isArray(list)) throw new Error('Expected a list of stays')
    const good = list.filter(isStay)
    dropped += list.length - good.length
    return good
  }
  if (profilesJson === null) {
    return { profiles: [firstProfile(oldStaysJson === null ? [] : readStays(JSON.parse(oldStaysJson)))], dropped }
  }
  const list: unknown = JSON.parse(profilesJson)
  if (!Array.isArray(list) || !list.length) throw new Error('Expected a list of profiles')
  const profiles = list.map((p: Profile) => {
    if (typeof p?.id !== 'string' || typeof p.name !== 'string') throw new Error('Unreadable profile')
    return { id: p.id, name: p.name, stays: readStays(p.stays) }
  })
  return { profiles, dropped }
}

/** Returns a message describing what is wrong with a set of names, or null. */
export function nameProblem(names: string[]): string | null {
  const keys = names.map((n) => n.trim().toLocaleLowerCase())
  if (!keys.length) return 'Keep at least one profile.'
  if (keys.includes('')) return 'Every profile needs a name.'
  const twice = keys.findIndex((k, i) => keys.indexOf(k) !== i)
  return twice === -1 ? null : `Two profiles are called “${names[twice].trim()}”.`
}

/** A name that is safe to use inside a file name. */
export const fileSafe = (name: string) => name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'profile'

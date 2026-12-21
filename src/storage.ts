import { useCallback, useEffect, useRef, useState } from 'react'
import { plural } from './dates'
import { firstProfile, parseSaved, type Profile } from './profiles'

const KEY = 'travel-tracker:profiles'
const OLD_KEY = 'travel-tracker:stays' // a single list, from before profiles
const ACTIVE_KEY = 'travel-tracker:active-profile'

interface Loaded {
  profiles: Profile[]
  problem: string | null
}

function load(): Loaded {
  let raw: string | null = null
  const backUp = () => {
    try {
      if (raw) localStorage.setItem(KEY + ':backup', raw)
    } catch {
      /* storage is full or unavailable; the problem is reported either way */
    }
  }
  try {
    const saved = localStorage.getItem(KEY)
    const old = localStorage.getItem(OLD_KEY)
    raw = saved ?? old
    const { profiles, dropped } = parseSaved(saved, old)
    if (!dropped) return { profiles, problem: null }
    backUp()
    return { profiles, problem: `${plural(dropped, 'saved stay')} couldn’t be read and won’t be shown.` }
  } catch {
    backUp()
    return { profiles: [firstProfile()], problem: 'Your saved stays couldn’t be read from this browser.' }
  }
}

function loadActive(): string {
  try {
    return localStorage.getItem(ACTIVE_KEY) ?? ''
  } catch {
    return ''
  }
}

/** Profiles kept in this browser's localStorage and synced between open tabs. Each tab keeps its own selection. */
export function useProfiles() {
  const [state, setState] = useState(load)
  const [activeId, setActiveId] = useState(loadActive)
  const latest = useRef(state.profiles)

  const update = useCallback((change: (profiles: Profile[]) => Profile[]) => {
    const profiles = change(latest.current)
    latest.current = profiles
    let problem: string | null = null
    try {
      localStorage.setItem(KEY, JSON.stringify(profiles))
      localStorage.removeItem(OLD_KEY)
    } catch {
      problem = 'This browser isn’t saving changes. Export a CSV before you close the page.'
    }
    setState({ profiles, problem })
  }, [])

  const activate = useCallback((id: string) => {
    setActiveId(id)
    try {
      localStorage.setItem(ACTIVE_KEY, id)
    } catch {
      /* only the remembered selection is lost */
    }
  }, [])

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY && e.key !== null) return
      const loaded = load()
      latest.current = loaded.profiles
      setState(loaded)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const active = state.profiles.find((p) => p.id === activeId) ?? state.profiles[0]
  return { profiles: state.profiles, problem: state.problem, active, activate, update }
}

/** crypto.randomUUID needs a secure context, which plain-http LAN addresses are not. */
export const newId = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)

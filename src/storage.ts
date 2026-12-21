import { useCallback, useEffect, useState } from 'react'
import { isStay, type Stay } from './stays'

const KEY = 'travel-tracker:stays'

interface Loaded {
  stays: Stay[]
  problem: string | null
}

function load(): Loaded {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
    if (!raw) return { stays: [], problem: null }
    const list: unknown[] = JSON.parse(raw)
    const stays = list.filter(isStay)
    if (stays.length === list.length) return { stays, problem: null }
    localStorage.setItem(KEY + ':backup', raw)
    return { stays, problem: `${list.length - stays.length} saved stays couldn’t be read and are hidden.` }
  } catch {
    try {
      if (raw) localStorage.setItem(KEY + ':backup', raw)
    } catch {
      /* storage is unavailable; reported below */
    }
    return { stays: [], problem: 'Your saved stays couldn’t be read from this browser.' }
  }
}

/** Stays kept in this browser's localStorage and synced between open tabs. */
export function useStays() {
  const [{ stays, problem }, setState] = useState(load)

  const save = useCallback((next: Stay[]) => {
    let problem: string | null = null
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      problem = 'This browser isn’t saving changes. Export a CSV before you close the page.'
    }
    setState({ stays: next, problem })
  }, [])

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY || e.key === null) setState(load())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  return { stays, problem, save }
}

/** crypto.randomUUID needs a secure context, which plain-http LAN addresses are not. */
export const newId = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)

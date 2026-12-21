import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** Tracks an element's width so charts can size labels and marks in real pixels. */
export function useWidth<T extends Element>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.getBoundingClientRect().width)
    const observer = new ResizeObserver(() => setWidth(el.getBoundingClientRect().width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

export interface Tip {
  x: number
  y: number
  content: ReactNode
}

/** One tooltip, positioned in the viewport and kept inside it. */
export function Tooltip({ tip }: { tip: Tip | null }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !tip) return
    const { width, height } = el.getBoundingClientRect()
    const left = Math.min(Math.max(8, tip.x - width / 2), document.documentElement.clientWidth - width - 8)
    const above = tip.y - height - 14
    el.style.left = `${left}px`
    el.style.top = `${above < 8 ? tip.y + 20 : above}px`
  }, [tip])
  return tip ? <div ref={ref} className="tooltip" role="tooltip">{tip.content}</div> : null
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <h2>{title}</h2>
      {children}
    </dialog>
  )
}

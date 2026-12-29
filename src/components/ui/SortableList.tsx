import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { moved } from '@/lib/rules/queue'
import { cn } from './cn'

const HOLD_MS = 350
/** A finger that moves further before the hold is scrolling or swiping. */
const SLOP = 8
/** This close to the edge of the screen the page scrolls under the dragged row. */
const EDGE = 88

type Box = { top: number; height: number }
type Drag = { from: number; to: number; dy: number; boxes: Box[] }
type Press = { id: string; x: number; y: number; scroll: number; lastY: number; timer?: ReturnType<typeof setTimeout>; stop: () => void }

/**
 * A list whose rows change places by press, hold and drag (a mouse may drag at once); Alt + ↑ / ↓ does the same from
 * the keyboard. Scrolling, taps and swipes keep working. A row stays inside its `lane` — a run of neighbours.
 */
export function SortableList<T extends { id: string }>({
  items,
  lane = () => 0,
  onMove,
  children,
}: {
  items: readonly T[]
  lane?: (item: T) => number
  onMove: (from: number, to: number) => void
  children: (item: T) => ReactNode
}) {
  const list = useRef<HTMLDivElement>(null)
  const press = useRef<Press | null>(null)
  const active = useRef<Drag | null>(null)
  const swallowClick = useRef(false)
  const [drag, setDrag] = useState<Drag | null>(null)
  // the dropped order until the data has it: without it the row jumps back for a frame
  const key = items.map((i) => i.id).join()
  const [held, setHeld] = useState<{ over: string; rows: string[] } | null>(null)
  if (held && held.over !== key) setHeld(null)
  const rows = held?.over === key ? held.rows.map((id) => items.find((i) => i.id === id)!) : items

  // iOS decides on touchstart whether a scroll can be stopped, so the listener is there from the beginning
  useEffect(() => {
    const el = list.current
    const hold = (e: TouchEvent) => active.current && e.cancelable && e.preventDefault()
    el?.addEventListener('touchmove', hold, { passive: false })
    return () => {
      el?.removeEventListener('touchmove', hold)
      press.current?.stop()
    }
  }, [])

  const drop = (from: number, to: number) => {
    if (from === to) return
    setHeld({ over: key, rows: moved(rows, from, to).map((i) => i.id) })
    onMove(from, to)
  }

  const down = (e: PointerEvent, id: string) => {
    if (press.current || !e.isPrimary || e.button !== 0) return
    const mouse = e.pointerType === 'mouse'
    const pointer = e.pointerId
    swallowClick.current = false
    let frame = 0

    const update = () => {
      const p = press.current
      const d = active.current
      if (!p || !d) return
      const own = d.boxes[d.from]!
      const mine = lane(rows[d.from]!)
      const first = rows.findIndex((r) => lane(r) === mine)
      const last = rows.findLastIndex((r) => lane(r) === mine)
      const [top, bottom] = [d.boxes[first]!, d.boxes[last]!]
      const raw = p.lastY - p.y + window.scrollY - p.scroll
      const dy = Math.max(top.top - own.top, Math.min(bottom.top + bottom.height - own.top - own.height, raw))
      // it takes the place of a neighbour once its leading edge passes the neighbour's middle
      let to = d.from
      while (to < last && own.top + own.height + dy > d.boxes[to + 1]!.top + d.boxes[to + 1]!.height / 2) to++
      while (to > first && own.top + dy < d.boxes[to - 1]!.top + d.boxes[to - 1]!.height / 2) to--
      active.current = { ...d, dy, to }
      setDrag(active.current)
    }
    const scroll = () => {
      const p = press.current
      if (!p || !active.current) return
      const over = p.lastY < EDGE ? p.lastY - EDGE : Math.max(0, p.lastY - (window.innerHeight - EDGE))
      if (over !== 0) {
        window.scrollBy(0, Math.max(-12, Math.min(12, over / 6)))
        update()
      }
      frame = requestAnimationFrame(scroll)
    }
    const lift = () => {
      const p = press.current
      const from = rows.findIndex((r) => r.id === id)
      if (!p || !list.current || from < 0) return
      clearTimeout(p.timer) // a mouse lifts before the hold is over: a second lift would measure moved rows
      const boxes = Array.from(list.current.children, (c): Box => {
        const r = c.getBoundingClientRect()
        return { top: r.top + window.scrollY, height: r.height }
      })
      p.scroll = window.scrollY
      swallowClick.current = true
      window.getSelection()?.removeAllRanges()
      active.current = { from, to: from, dy: 0, boxes }
      update()
      frame = requestAnimationFrame(scroll)
    }
    const move = (ev: globalThis.PointerEvent) => {
      const p = press.current
      if (!p || ev.pointerId !== pointer) return
      p.lastY = ev.clientY
      if (active.current) return update()
      const [x, y] = [Math.abs(ev.clientX - p.x), Math.abs(ev.clientY - p.y)]
      if (Math.max(x, y) <= SLOP) return
      if (mouse && y > x) lift()
      else stop()
    }
    const end = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointer) return
      const d = active.current
      stop()
      if (d && ev.type === 'pointerup') drop(d.from, d.to)
    }
    const stop = () => {
      clearTimeout(press.current?.timer)
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', end, true)
      window.removeEventListener('pointercancel', end, true)
      press.current = null
      active.current = null
      setDrag(null)
    }
    press.current = { id, x: e.clientX, y: e.clientY, scroll: window.scrollY, lastY: e.clientY, timer: setTimeout(lift, HOLD_MS), stop }
    // capture: they come before the row stops the event for what is inside it
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', end, true)
    window.addEventListener('pointercancel', end, true)
  }

  const style = (n: number): CSSProperties | undefined => {
    if (!drag) return undefined
    if (n === drag.from) return { transform: `translateY(${drag.dy}px)` }
    const own = drag.boxes[drag.from]!
    const next = drag.boxes[drag.from + 1] ?? own
    const prev = drag.boxes[drag.from - 1]
    const gap = next !== own ? next.top - own.top - own.height : prev ? own.top - prev.top - prev.height : 0
    const shift = n > drag.from && n <= drag.to ? -1 : n < drag.from && n >= drag.to ? 1 : 0
    return { transform: shift ? `translateY(${shift * (own.height + gap)}px)` : undefined, transition: 'transform 150ms' }
  }

  return (
    <div ref={list} className="flex flex-col gap-2">
      {rows.map((item, n) => (
        <div
          key={item.id}
          style={style(n)}
          className={cn('relative rounded-xl select-none [-webkit-touch-callout:none]', drag?.from === n && 'z-10 cursor-grabbing outline-2 outline-inv')}
          // a sheet opened from the row is its child in React, not in the page: its events are not the row's
          onPointerDown={(e) => e.currentTarget.contains(e.target as Node) && down(e, item.id)}
          // the dragged row neither swipes nor counts as a tap
          onPointerMoveCapture={(e) => drag && e.stopPropagation()}
          onClickCapture={(e) => {
            if (!swallowClick.current || e.detail === 0) return
            swallowClick.current = false
            e.stopPropagation()
            e.preventDefault()
          }}
          onContextMenu={(e) => e.currentTarget.contains(e.target as Node) && e.preventDefault()}
          onKeyDown={(e) => {
            const to = n + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0)
            if (!e.altKey || to === n || !e.currentTarget.contains(e.target as Node)) return
            e.preventDefault()
            if (rows[to] && lane(rows[to]) === lane(item)) drop(n, to)
          }}
        >
          {children(item)}
        </div>
      ))}
    </div>
  )
}

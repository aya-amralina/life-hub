/**
 * Rule 49: the queue set by hand. The place is kept in `items.sort_order`: imported and new rows have 0 and above, so
 * a negative number means «placed by hand». Those go first, in that order; the rest follow in the automatic order.
 */
type Placed = { id: string; sort_order: number }

export const isPlaced = (i: Pick<Placed, 'sort_order'>) => i.sort_order < 0

/** Placed ones first and in order; 0 — the automatic order decides. */
export function byQueue(a: Pick<Placed, 'sort_order'>, b: Pick<Placed, 'sort_order'>): number {
  if (isPlaced(a) && isPlaced(b)) return a.sort_order - b.sort_order
  return Number(isPlaced(b)) - Number(isPlaced(a))
}

const START = -1_000_000_000
/** Room between neighbours: a move writes one row, not the whole list. */
const STEP = 10_000
const MIN = -2_147_483_648 // the column is int4

export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

/**
 * New places after a row moves inside the list on screen — only the rows that have to change. Everything above the
 * moved row becomes placed too (otherwise it would not stay above); rows below that were never moved stay automatic.
 */
export function queueMove(list: readonly Placed[], from: number, to: number): { id: string; sort_order: number }[] {
  if (from === to || !list[from] || !list[to]) return []
  const next = moved(list, from, to)
  const last = next.findLastIndex((i, n) => n <= to || isPlaced(i))
  const head = next.slice(0, last + 1)
  const old = head.map((i, n) => (n !== to && isPlaced(i) ? i.sort_order : null))
  const places = fillGaps(old) ?? head.map((_, n) => START + n * STEP)
  return head.flatMap((i, n) => (i.sort_order === places[n] ? [] : [{ id: i.id, sort_order: places[n]! }]))
}

/** Numbers for the nulls between the kept places; null when there is no room and the list has to be numbered anew. */
function fillGaps(old: readonly (number | null)[]): number[] | null {
  const out: number[] = []
  while (out.length < old.length) {
    const lo = out.at(-1)
    const n = out.length
    const kept = old.findIndex((p, k) => k >= n && p !== null)
    const count = (kept < 0 ? old.length : kept) - n
    const hi = kept < 0 ? undefined : old[kept]!
    const step = lo !== undefined && hi !== undefined ? Math.floor((hi - lo) / (count + 1)) : STEP
    if (step < 1) return null
    const first = lo !== undefined ? lo + step : hi !== undefined ? hi - count * step : START
    for (let k = 0; k < count; k++) out.push(first + k * step)
    if (hi !== undefined) out.push(hi)
  }
  return out.every((p) => p < 0 && p >= MIN) ? out : null
}

import { describe, expect, it } from 'vitest'
import { byQueue, isPlaced, moved, queueMove } from './queue'

type Row = { id: string; sort_order: number }
const auto = (ids: string) => [...ids].map((id, n): Row => ({ id, sort_order: n }))
/** Applies a move the way the app does: writes the places, then sorts by them. */
const apply = (list: Row[], from: number, to: number) => {
  const places = new Map(queueMove(list, from, to).map((p) => [p.id, p.sort_order]))
  const next = list.map((i) => ({ ...i, sort_order: places.get(i.id) ?? i.sort_order }))
  return { list: next.sort(byQueue), written: places.size }
}
const ids = (list: Row[]) => list.map((i) => i.id).join('')

describe('rule 49: the queue by hand', () => {
  it('to the top writes one row, the rest stay automatic', () => {
    const { list, written } = apply(auto('abcd'), 2, 0)
    expect([ids(list), written]).toEqual(['cabd', 1])
    expect(list.map(isPlaced)).toEqual([true, false, false, false])
  })
  it('down: everything above is placed too', () => {
    const { list, written } = apply(auto('abcd'), 0, 2)
    expect([ids(list), written]).toEqual(['bcad', 3])
  })
  it('a move inside the queue writes one row', () => {
    const queue = apply(auto('abcd'), 0, 3).list
    expect(ids(queue)).toBe('bcda')
    const { list, written } = apply(queue, 3, 1)
    expect([ids(list), written]).toEqual(['bacd', 1])
  })
  it('equal places and an exhausted gap are numbered anew', () => {
    expect(ids(apply([...'abc'].map((id) => ({ id, sort_order: -5 })), 2, 1).list)).toBe('acb')
    expect(ids(apply([{ id: 'a', sort_order: -2 }, { id: 'b', sort_order: -1 }, { id: 'c', sort_order: 0 }], 2, 1).list)).toBe('acb')
    expect(ids(apply([{ id: 'a', sort_order: -2_147_483_648 }, { id: 'b', sort_order: 0 }], 1, 0).list)).toBe('ba')
  })
  it('always lands where it was dropped, however many moves', () => {
    let list = auto('abcdefgh')
    for (let n = 0; n < 500; n++) {
      const [from, to] = [(n * 7) % 8, (n * n + 3) % 8]
      const want = ids(moved(list, from, to))
      list = apply(list, from, to).list
      expect(ids(list)).toBe(want)
      expect(list.every((i) => Number.isInteger(i.sort_order) && i.sort_order >= -2_147_483_648)).toBe(true)
    }
  })
  it('nothing to write when the row stays', () => expect(queueMove(auto('ab'), 1, 1)).toEqual([]))
})

import { describe, expect, it } from 'vitest'
import { reminderMessage, remindersDue } from './reminders'
import type { TrackerItem } from './tracker'

const TODAY = '2026-12-29'
const DAY = '2026-12-31'
let n = 0
const item = (over: Partial<TrackerItem>): TrackerItem =>
  ({
    id: `id-${++n}`, sphere: 'study', title: 'x', type: null, area: null, status: 'открыто', priority: null, due_date: null, due_time: null, ready_by: null,
    starts_on: null, happens_on: null, happens_time: null, is_fixed: null, rollover_count: 0, source_id: null, data_status: null, done_at: null,
    sort_order: n, updated_at: '2026-12-01T10:00:00Z', ...over,
  }) as TrackerItem
const titles = (items: TrackerItem[]) => remindersDue(items, TODAY).map((i) => i.title)

describe('rule 47: reminders 2 days before', () => {
  it('work, homework and exams of that day — not the day before or after', () => {
    expect(
      titles([
        item({ title: 'Release', sphere: 'work', status: 'Offen', due_date: DAY }),
        item({ title: 'HA', type: 'HA', due_date: DAY }),
        item({ title: 'Klausur', type: 'Экзамен', happens_on: DAY }),
        item({ title: 'morgen', type: 'HA', due_date: '2026-12-30' }),
        item({ title: 'später', type: 'HA', due_date: '2027-01-01' }),
      ]).sort(),
    ).toEqual(['HA', 'Klausur', 'Release'])
  })

  it('nothing about closed items, the study plan or other spheres', () => {
    expect(
      titles([
        item({ sphere: 'work', status: 'Erledigt', done_at: '2026-12-28T10:00:00Z', due_date: DAY }),
        item({ type: 'HA', status: 'готово', done_at: '2026-12-28T10:00:00Z', due_date: DAY }),
        item({ type: 'Лекция', due_date: DAY }),
        item({ type: 'HA', is_fixed: false, due_date: DAY }),
        item({ sphere: 'money', due_date: DAY }),
      ]),
    ).toEqual([])
  })

  it('an assignment with several steps is one reminder (rule 45)', () => {
    const step = (title: string) => item({ title, area: 'BSPrak', type: 'Задача', data_status: 'confirmed', due_date: DAY })
    expect(remindersDue([step('A4 lesen'), step('A4 lösen'), step('A4 Abgabe')], TODAY)).toHaveLength(1)
  })

  it('a backup exam date waits silently until the first attempt is not passed (rule 46)', () => {
    const backup = { title: 'Klausur', type: 'Экзамен', due_date: DAY, backup_for: 'first' }
    expect(titles([item({ ...backup, is_fixed: false })])).toEqual([])
    expect(titles([item({ ...backup, is_fixed: true })])).toEqual(['Klausur'])
  })

  it('the message: date, title, subject once, time; a single deadline opens its card', () => {
    const one = item({ title: 'GLET HA 3 Abgabe', area: 'GLET', due_date: DAY, due_time: '23:59:00' })
    expect(reminderMessage([one], TODAY)).toEqual({ title: 'Через 2 дня, Чт 31.12', body: 'GLET HA 3 Abgabe · 23:59', path: `/item/${one.id}` })
    const two = item({ title: 'Release', area: 'LIS Front', due_date: DAY })
    expect(reminderMessage([one, two], TODAY)).toMatchObject({ body: 'GLET HA 3 Abgabe · 23:59\nRelease · LIS Front', path: '/' })
    expect(reminderMessage([], TODAY)).toBeNull()
  })

  it('stays under the 4 KB of a push however much is due', () => {
    const many = Array.from({ length: 30 }, () => item({ title: 'щ'.repeat(300), area: 'ю'.repeat(300), due_date: DAY }))
    const m = reminderMessage(many, TODAY)!
    expect(m.body.endsWith('и ещё 22')).toBe(true)
    expect(new TextEncoder().encode(JSON.stringify(m)).length).toBeLessThan(3600)
  })
})

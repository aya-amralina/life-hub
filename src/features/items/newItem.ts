import type { Sphere } from '@/lib/constants'
import type { TablesInsert } from '@/lib/db/types'
import type { ISODate } from '@/lib/dates'
import { readyBy } from '@/lib/rules/study'

/** Sphere defaults for a new item: work starts as Offen/Aufgabe, study gets «готово к» (rule 6). */
export function newItem(sphere: Sphere, title: string, due: string | null): TablesInsert<'items'> {
  const base: TablesInsert<'items'> = { sphere, title, due_date: due }
  if (sphere === 'work') return { ...base, status: 'Offen', type: 'Aufgabe' }
  if (sphere === 'study') return { ...base, status: 'открыто', ready_by: due ? readyBy(due) : null }
  if (sphere === 'body') return { ...base, status: 'Не начато' }
  return base
}

const clean = (s: string | null | undefined) => (s?.trim() ? s.trim() : null)

/** «+» · Работа: a task with Typ, Bereich, Prio and Fällig; the rest of the card is filled later. */
export function newWorkTask(f: {
  title: string
  type?: string | null
  area?: string | null
  priority?: string | null
  due?: ISODate | null
  nextStep?: string | null
  waitingOn?: string | null
}): TablesInsert<'items'> {
  return {
    ...newItem('work', f.title.trim(), f.due ?? null),
    type: f.type ?? 'Aufgabe',
    area: f.area ?? null,
    priority: f.priority ?? null,
    next_step: clean(f.nextStep),
    waiting_on: clean(f.waitingOn),
  }
}

/** «+» · Учёба: a deadline or an important task. `is_fixed` keeps it in the list even without a date (rule 42). */
export function newStudyDeadline(f: { title: string; area?: string | null; type?: string | null; due?: ISODate | null }): TablesInsert<'items'> {
  return { ...newItem('study', f.title.trim(), f.due ?? null), area: clean(f.area), type: f.type ?? null, is_fixed: true }
}

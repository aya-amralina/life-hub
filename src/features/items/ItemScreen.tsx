import { useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ChevronLeft } from 'lucide-react'
import { useToast } from '@/app/toastContext'
import { Button, IconButton } from '@/components/ui/Button'
import { DateChoice, TimeChoice } from '@/components/ui/DateChoice'
import { EmptyState, SkeletonCard } from '@/components/ui/Feedback'
import { ChoiceChips, SaveError, TextField } from '@/components/ui/Form'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Switch } from '@/components/ui/Switch'
import { cn } from '@/components/ui/cn'
import { CANCEL_STATUS, SPHERE_CLASS, SPHERE_LABEL, STUDY_DEADLINE_TYPES, WORK_AREAS, WORK_PRIORITIES, WORK_STATUSES } from '@/lib/constants'
import type { TablesUpdate } from '@/lib/db/types'
import { addDaysISO, formatWeekdayDate, todayBerlin, type ISODate } from '@/lib/dates'
import { formatTime, plural } from '@/lib/format'
import { isItemOpen } from '@/lib/rules/items'
import { waitingBackup } from '@/lib/rules/exams'
import { readyBy } from '@/lib/rules/study'
import { isTrackedStudy, studyDeadlines, trackedDate } from '@/lib/rules/tracker'
import { useDeleteItem, useItem, useItems, useUpdateItem, type FullItem, type Item, type ItemChange } from './api'
import { restorePatch } from './donePatch'
import { statusPatch } from './statusPatch'

const multiline = 'min-h-12 w-full rounded-xl border border-line2 bg-card px-4 py-3 text-base text-ink outline-none focus:border-ink2'
const opts = (list: readonly string[]) => list.map((v) => ({ value: v, label: v }))
/** The reference list plus the item's own value when it is not in it. */
const withOwn = (list: readonly string[], own: string | null) => opts([...new Set([...list, ...(own ? [own] : [])])])

/** The card of a work task or a study deadline; saved by «Сохранить». */
export function ItemScreen() {
  const { id } = useParams()
  const item = useItem(id)
  const items = useItems()
  const navigate = useNavigate()
  if (item.isPending || items.isPending) return <SkeletonCard className="mt-8" />
  // other spheres are not part of the app any more: an old link must not open a card that saves the wrong fields
  if (!item.data || (item.data.sphere !== 'work' && item.data.sphere !== 'study')) {
    return (
      <div className="flex flex-col gap-4 pt-8">
        <EmptyState title="Пункт не найден">Возможно, его уже удалили.</EmptyState>
        <Button variant="secondary" onClick={() => navigate('/')}>
          К дедлайнам
        </Button>
      </div>
    )
  }
  // the card of a deadline that stands for its steps (rule 45) opens under the same name as in the list
  const deadline = studyDeadlines(items.data ?? []).find((d) => d.item.id === id)
  return <ItemForm key={item.data.id} item={{ ...item.data, title: deadline?.title ?? item.data.title }} steps={deadline?.steps.filter(isItemOpen) ?? []} named={deadline !== undefined && deadline.title !== item.data.title} backup={waitingBackup(items.data ?? [], item.data.id)} sphere={item.data.sphere} />
}

/** `named`: the title is the short name rule 45 gives, not the stored one; `backup`: the second exam date waiting for the result. */
function ItemForm({ item, steps, named, backup, sphere }: { item: FullItem; steps: Item[]; named: boolean; backup: Item | null; sphere: 'work' | 'study' }) {
  const today = todayBerlin()
  const navigate = useNavigate()
  const toast = useToast()
  const update = useUpdateItem()
  const del = useDeleteItem()

  // an event (exam on a day) keeps its date in happens_on, everything else has a deadline
  const isEvent = item.happens_on !== null && item.due_date === null
  const [title, setTitle] = useState(item.title)
  const [date, setDate] = useState<ISODate | null>(isEvent ? item.happens_on : item.due_date)
  const initialTime = isEvent ? item.happens_time : item.due_time
  const [time, setTime] = useState<string | null>(initialTime ? formatTime(initialTime) : null)
  const [startsOn, setStartsOn] = useState<ISODate | null>(item.starts_on)
  const [status, setStatus] = useState(item.status)
  const [area, setArea] = useState(item.area)
  const [type, setType] = useState(item.type)
  const [priority, setPriority] = useState(item.priority)
  const [nextStep, setNextStep] = useState(item.next_step ?? '')
  const [waitingOn, setWaitingOn] = useState(item.waiting_on ?? '')
  const [notes, setNotes] = useState(item.notes ?? '')

  const dates = isEvent
    ? { happens_on: date, happens_time: date ? time : null }
    : { due_date: date, due_time: date ? time : null, starts_on: startsOn }
  // what rule 42 says without an explicit choice; the switch follows it until it is touched
  const byRule = isTrackedStudy({ ...item, ...dates, type, is_fixed: null })
  const [choice, setChoice] = useState<boolean | null>(item.is_fixed)
  const shown = choice ?? byRule
  const datesClash = !isEvent && startsOn !== null && date !== null && startsOn > date

  const back = () => navigate(-1)

  const save = () => {
    const patch: TablesUpdate<'items'> = { ...dates, area: area?.trim() || null, notes: notes.trim() || null }
    const retitled = title.trim() !== item.title
    if (retitled) patch.title = title.trim()
    // an own name is kept only by an item that stands on its own; its steps then stay hidden
    const detach = named && retitled && choice === null
    if (sphere === 'work') {
      Object.assign(patch, { priority, next_step: nextStep.trim() || null, waiting_on: waitingOn.trim() || null })
      if (status !== null && status !== item.status) Object.assign(patch, statusPatch(status))
    } else {
      Object.assign(patch, { type, is_fixed: detach ? true : choice })
      if (!isEvent && date !== item.due_date) patch.ready_by = date ? readyBy(date) : null
    }
    // the steps folded into this deadline follow it, otherwise the next one would take its place in the list
    const moved = !isEvent && date !== null && date !== item.due_date ? date : null
    const follow = steps.flatMap((s) => {
      const stepPatch: TablesUpdate<'items'> = {}
      if (moved && (s.due_date === item.due_date || s.due_date! > moved)) Object.assign(stepPatch, { due_date: moved, ready_by: readyBy(moved) })
      if (choice === false || detach) stepPatch.is_fixed = false
      return Object.keys(stepPatch).length > 0 ? [{ id: s.id, patch: stepPatch }] : []
    })
    update.mutate(
      [{ id: item.id, patch }, ...follow],
      {
        onSuccess: () => {
          toast({ text: 'Сохранено' })
          back()
        },
      },
    )
  }

  const cancel = () => {
    const all = [item, ...steps]
    const before: ItemChange[] = all.map((i) => ({ id: i.id, patch: restorePatch(i) }))
    const changes: ItemChange[] = all.map((i) => ({ id: i.id, patch: { status: CANCEL_STATUS[sphere], done_at: null } }))
    // not going to the first date: the second one counts
    if (backup) {
      changes.push({ id: backup.id, patch: { is_fixed: true } })
      before.push({ id: backup.id, patch: { is_fixed: false } })
    }
    // a promise, not mutate's onSuccess: the card closes at once, and callbacks of an unmounted card do not run
    update.mutateAsync(changes).then(
      () => toast({ text: 'Снято', actionLabel: 'Вернуть', onAction: () => update.mutate(before) }),
      () => {}, // useRejectedWrites says it
    )
    back()
  }

  return (
    <div className="flex flex-col gap-6 pb-4">
      <header className="grid grid-cols-[44px_1fr_44px] items-center pt-4">
        <IconButton shape="square" label="Назад" onClick={back}>
          <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
        </IconButton>
        <h1 className="m-0 flex items-center justify-center gap-2 text-base font-semibold">
          <span className={cn('size-2 rounded-full', SPHERE_CLASS[sphere].dot)} />
          {SPHERE_LABEL[sphere]}
        </h1>
      </header>

      <Field label="Что сделать">
        <textarea rows={2} value={title} onChange={(e) => setTitle(e.target.value)} lang="de" className={multiline} aria-label="Что сделать" />
        {steps.length > 0 && <p className="m-0 text-cap text-ink2">{`Вместе с этим дедлайном закроются и его шаги: ещё ${steps.length} ${plural(steps.length, ['пункт', 'пункта', 'пунктов'])} плана.`}</p>}
      </Field>

      <DateChoice
        label={isEvent ? 'День' : 'Срок'}
        value={date}
        onChange={setDate}
        options={[today, addDaysISO(today, 1), addDaysISO(today, 7)]}
        today={today}
        none={{ label: 'Без срока', onSelect: () => setDate(null) }}
      />
      {backup && trackedDate(backup) && <p className="m-0 text-cap text-ink2 tabular-nums">{`Запасной термин ${formatWeekdayDate(trackedDate(backup)!)} появится, если не сдашь или снимешь этот.`}</p>}
      {date && <TimeChoice value={time} onChange={setTime} options={['12:00', '23:59']} allDay="Без времени" />}
      {!isEvent && item.starts_on !== null && (
        <DateChoice label="Начать не раньше" value={startsOn} onChange={setStartsOn} options={[]} today={today} none={{ label: 'Когда угодно', onSelect: () => setStartsOn(null) }} />
      )}
      {datesClash && <p className="m-0 text-cap font-semibold text-ink">Срок раньше даты начала — поправь одну из них.</p>}

      {sphere === 'work' ? (
        <>
          <Field label="Статус">
            <div className="grid grid-cols-2 gap-2">
              {WORK_STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={(status ?? 'Offen') === s}
                  onClick={() => setStatus(s)}
                  className={cn('flex min-h-12 items-center rounded-xl border px-3 text-left active:bg-sub', (status ?? 'Offen') === s ? 'border-inv bg-sub font-semibold' : 'border-line2')}
                >
                  <StatusBadge status={s} plain />
                </button>
              ))}
            </div>
          </Field>
          <ChoiceChips label="Prio" lang="de" options={opts(WORK_PRIORITIES)} value={priority} onChange={setPriority} />
          <ChoiceChips label="Bereich" lang="de" options={withOwn(WORK_AREAS, item.area)} value={area} onChange={setArea} />
          <TextField label="Nächster Schritt" lang="de" value={nextStep} onChange={(e) => setNextStep(e.target.value)} />
          <TextField label="Wartet auf" lang="de" value={waitingOn} onChange={(e) => setWaitingOn(e.target.value)} />
        </>
      ) : (
        <>
          <TextField label="Предмет" lang="de" value={area ?? ''} onChange={(e) => setArea(e.target.value)} />
          <ChoiceChips label="Тип" options={withOwn(STUDY_DEADLINE_TYPES, item.type)} value={type} onChange={setType} />
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-base">Показывать в дедлайнах</div>
              <div className="text-cap text-ink2">Выключи, если это просто тема из плана. Найти её можно в настройках.</div>
            </div>
            <Switch label="Показывать в дедлайнах" checked={shown} onChange={(v) => setChoice(v && steps.length > 0 ? null : v)} />
          </div>
        </>
      )}

      <Field label="Заметка">
        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={multiline} aria-label="Заметка" />
      </Field>

      <SaveError show={update.isError} />
      <Button onClick={save} disabled={!title.trim() || datesClash || update.isPending}>
        Сохранить
      </Button>
      {isItemOpen(item) && (
        <Button variant="quiet" onClick={cancel}>
          Снять — больше не нужно
        </Button>
      )}
      {item.source_id === null && (
        <Button
          variant="quiet"
          className="text-ink2"
          onClick={() =>
            del.mutate(item.id, {
              onSuccess: () => {
                toast({ text: 'Удалено' })
                back()
              },
            })
          }
        >
          Удалить
        </Button>
      )}
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="text-cap text-ink2">{label}</div>
      {children}
    </div>
  )
}

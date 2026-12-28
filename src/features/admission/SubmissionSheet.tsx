import { useState, type FormEvent } from 'react'
import { useToast } from '@/app/toastContext'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Button } from '@/components/ui/Button'
import { DateChoice } from '@/components/ui/DateChoice'
import { ChoiceChips, TextField } from '@/components/ui/Form'
import { addDaysISO, todayBerlin, type ISODate } from '@/lib/dates'
import { formatPoints, parsePoints } from '@/lib/rules/admission'
import { useChangeAdmission, type Criterion, type Submission } from './api'

type Status = 'open' | 'done' | 'missed'
const STATUSES: readonly { value: Status; label: string }[] = [
  { value: 'open', label: 'Впереди' },
  { value: 'done', label: 'Сдала' },
  { value: 'missed', label: 'Пропустила' },
]

const text = (n: number | null | undefined) => (n === null || n === undefined ? '' : formatPoints(n))

/** A submission: handed in or missed, its points and day. Without `submission` — a new one of the criterion. */
export function SubmissionSheet({ criterion, submission, nextOrder, onClose }: { criterion: Criterion; submission: Submission | null; nextOrder: number; onClose: () => void }) {
  const today = todayBerlin()
  const change = useChangeAdmission()
  const toast = useToast()
  const [title, setTitle] = useState(submission?.title ?? '')
  const [status, setStatus] = useState<Status>((submission?.status as Status | undefined) ?? 'open')
  const [due, setDue] = useState<ISODate | null>(submission?.due_date ?? null)
  const [points, setPoints] = useState(text(submission?.points))
  const [max, setMax] = useState(text(submission?.max_points))
  const inSum = submission?.in_sum ?? false
  const withPoints = !inSum && (criterion.kind === 'points' || criterion.item_pass_percent !== null)
  const p = parsePoints(points)
  const m = parsePoints(max)
  const invalid = withPoints && (p === undefined || m === undefined)

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || invalid) return
    const values = { title: title.trim(), status, due_date: due, points: status === 'done' && withPoints ? (p ?? null) : null, max_points: withPoints ? (m ?? null) : (submission?.max_points ?? null) }
    if (submission) change.mutate({ kind: 'submission', id: submission.id, patch: values })
    else {
      const now = new Date().toISOString()
      change.mutate({
        kind: 'add',
        row: {
          id: crypto.randomUUID(), user_id: '', criterion_id: criterion.id, due_time: null, in_sum: false, mandatory: false, optional: false,
          sort_order: nextOrder, source_id: null, created_at: now, updated_at: now, ...values,
        },
      })
    }
    onClose()
  }

  const remove = () => {
    if (!submission) return
    change.mutateAsync({ kind: 'remove', id: submission.id }).then(
      () => toast({ text: 'Удалено', actionLabel: 'Вернуть', onAction: () => change.mutate({ kind: 'add', row: submission }) }),
      () => {}, // useRejectedWrites says it
    )
    onClose()
  }

  return (
    <BottomSheet open onClose={onClose} label={submission ? 'Сдача' : 'Новая сдача'}>
      <form onSubmit={save} className="flex flex-col gap-6">
        <TextField label="Название" lang="de" value={title} onChange={(e) => setTitle(e.target.value)} />
        <ChoiceChips label="Что с ней" options={STATUSES} value={status} onChange={(v) => v && setStatus(v)} optional={false} />
        {inSum && <p className="m-0 text-cap text-ink2">Баллы за неё уже в общей сумме. Сумму можно поправить через «Критерий».</p>}
        {withPoints && (
          <div className="grid grid-cols-2 gap-2">
            {status === 'done' && <TextField label="Баллы" inputMode="decimal" value={points} onChange={(e) => setPoints(e.target.value)} />}
            <TextField label="Максимум" inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} />
          </div>
        )}
        {invalid && <p className="m-0 text-cap text-ink2">Баллы — число, например 7,5.</p>}
        <DateChoice label="Срок" value={due} onChange={setDue} options={[today, addDaysISO(today, 7)]} today={today} none={{ label: 'Без даты', onSelect: () => setDue(null) }} />
        <Button type="submit" disabled={!title.trim() || invalid}>
          Сохранить
        </Button>
        {submission && (
          <Button variant="quiet" onClick={remove}>
            Удалить
          </Button>
        )}
      </form>
    </BottomSheet>
  )
}

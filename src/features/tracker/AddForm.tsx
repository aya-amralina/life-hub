import { useState, type FormEvent } from 'react'
import { useToast } from '@/app/toastContext'
import { Button } from '@/components/ui/Button'
import { DateChoice, TimeChoice } from '@/components/ui/DateChoice'
import { ChoiceChips, MoreFields, SaveError, TextField } from '@/components/ui/Form'
import { SegmentedTabs } from '@/components/ui/SegmentedTabs'
import { useCreateItem, useItems } from '@/features/items/api'
import { newStudyDeadline, newWorkTask } from '@/features/items/newItem'
import { STUDY_DEADLINE_TYPES, WORK_AREAS, WORK_PRIORITIES } from '@/lib/constants'
import { addDaysISO, formatRelativeDay, todayBerlin, type ISODate } from '@/lib/dates'

const SPHERES = [
  { value: 'work', label: 'Работа' },
  { value: 'study', label: 'Учёба' },
] as const
type TrackedSphere = (typeof SPHERES)[number]['value']

const opts = (list: readonly string[]) => list.map((v) => ({ value: v, label: v }))

/** «+»: what and until when; the area or subject and the rest under «Ещё поля». */
export function AddForm({ initialSphere, onDone }: { initialSphere: TrackedSphere; onDone: () => void }) {
  const today = todayBerlin()
  const items = useItems()
  const create = useCreateItem()
  const toast = useToast()
  const [sphere, setSphere] = useState<TrackedSphere>(initialSphere)
  const [title, setTitle] = useState('')
  const [due, setDue] = useState<ISODate | null>(null)
  const [time, setTime] = useState<string | null>(null)
  const [area, setArea] = useState<string | null>(null)
  const [priority, setPriority] = useState<string | null>(null)
  const [type, setType] = useState<string | null>(null)

  const subjects = [...new Set((items.data ?? []).flatMap((i) => (i.sphere === 'study' && i.area ? [i.area] : [])))].sort((a, b) => a.localeCompare(b, 'de'))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const item = sphere === 'work' ? newWorkTask({ title, area, priority, due }) : newStudyDeadline({ title, area, type, due })
    create.mutate(
      { ...item, due_time: due ? time : null },
      {
        onSuccess: () => {
          toast({ text: `Добавлено · ${due ? formatRelativeDay(due, today) : 'без срока'}` })
          onDone()
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <SegmentedTabs
        label="Раздел"
        segments={SPHERES}
        value={sphere}
        onChange={(s) => {
          setSphere(s)
          setArea(null)
        }}
      />
      <TextField label="Что сделать" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} enterKeyHint="done" />
      <DateChoice
        label="Срок"
        value={due}
        onChange={setDue}
        options={[today, addDaysISO(today, 1), addDaysISO(today, 7)]}
        today={today}
        none={{ label: 'Без срока', onSelect: () => setDue(null) }}
      />
      {due && <TimeChoice value={time} onChange={setTime} options={['12:00', '23:59']} allDay="Без времени" />}
      {sphere === 'study' && subjects.length > 0 && <ChoiceChips label="Предмет" lang="de" options={opts(subjects)} value={area} onChange={setArea} />}
      <MoreFields key={sphere}>
        {sphere === 'work' ? (
          <>
            <ChoiceChips label="Bereich" lang="de" options={opts(WORK_AREAS)} value={area} onChange={setArea} />
            <ChoiceChips label="Prio" lang="de" options={opts(WORK_PRIORITIES)} value={priority} onChange={setPriority} />
          </>
        ) : (
          <ChoiceChips label="Тип" options={opts(STUDY_DEADLINE_TYPES)} value={type} onChange={setType} />
        )}
      </MoreFields>
      <SaveError show={create.isError} />
      <Button type="submit" disabled={!title.trim() || create.isPending}>
        Сохранить
      </Button>
    </form>
  )
}

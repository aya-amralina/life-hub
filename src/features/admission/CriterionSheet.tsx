import { useState, type FormEvent } from 'react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Form'
import { formatPoints, parsePoints } from '@/lib/rules/admission'
import { useChangeAdmission, type Criterion } from './api'

const text = (n: number | null) => (n === null ? '' : formatPoints(n))

/** The rule of a course and its numbers: what was «уточнить» is filled in here. */
export function CriterionSheet({ criterion, onClose }: { criterion: Criterion; onClose: () => void }) {
  const change = useChangeAdmission()
  const byPercent = criterion.required_percent !== null
  const [rule, setRule] = useState(criterion.rule ?? '')
  const [required, setRequired] = useState(text(byPercent ? criterion.required_percent : criterion.required))
  const [carried, setCarried] = useState(text(criterion.carried_points))
  const [clarify, setClarify] = useState(criterion.clarify ?? '')
  const need = parsePoints(required)
  const sum = parsePoints(carried)
  const invalid = need === undefined || sum === undefined || (byPercent && (need ?? 0) > 100)

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (invalid) return
    change.mutate({
      kind: 'criterion',
      id: criterion.id,
      patch: {
        rule: rule.trim() || null,
        clarify: clarify.trim() || null,
        ...(criterion.kind === 'none' ? {} : byPercent ? { required_percent: need } : { required: need }),
        ...(criterion.kind === 'points' ? { carried_points: sum } : {}),
      },
    })
    onClose()
  }

  return (
    <BottomSheet open onClose={onClose} label={`${criterion.course} · ${criterion.title}`}>
      <form onSubmit={save} className="flex flex-col gap-6">
        <TextField label="Критерий" value={rule} onChange={(e) => setRule(e.target.value)} />
        {criterion.kind !== 'none' && (
          <TextField
            label={byPercent ? 'Порог, % всех баллов' : criterion.kind === 'points' ? 'Порог, баллы' : 'Сколько нужно сдать'}
            inputMode="decimal"
            value={required}
            onChange={(e) => setRequired(e.target.value)}
          />
        )}
        {criterion.kind === 'points' && <TextField label="Баллы одной суммой (если не расписаны по сдачам)" inputMode="decimal" value={carried} onChange={(e) => setCarried(e.target.value)} />}
        <TextField label="Уточнить" value={clarify} onChange={(e) => setClarify(e.target.value)} />
        {invalid && <p className="m-0 text-cap text-ink2">{byPercent ? 'Порог — от 0 до 100, баллы — число, например 47,5.' : 'Здесь нужно число, например 47,5.'}</p>}
        <Button type="submit" disabled={invalid}>
          Сохранить
        </Button>
      </form>
    </BottomSheet>
  )
}

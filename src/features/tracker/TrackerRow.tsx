import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useToast } from '@/app/toastContext'
import { CheckItem } from '@/components/ui/CheckItem'
import { MetaChips } from '@/components/ui/MetaChip'
import { StatusBadge, StatusMark } from '@/components/ui/StatusBadge'
import { Swipeable } from '@/components/ui/Swipeable'
import { donePatch, reopenPatch, restorePatch } from '@/features/items/donePatch'
import { statusPatch } from '@/features/items/statusPatch'
import { useUpdateItem, type Item, type ItemChange } from '@/features/items/api'
import { SPHERE_CLASS, SPHERE_LABEL, type Sphere } from '@/lib/constants'
import type { ISODate } from '@/lib/dates'
import { isItemDone, isItemOpen } from '@/lib/rules/items'
import { reviewChip, trackerChip } from '@/lib/rules/tracker'
import { StatusSheet } from './StatusSheet'

/**
 * One deadline: checkbox, title, where it belongs and its date. Tap opens the card, swipe right — done; the mark on the
 * right of a work task changes its status. `showStatus` is off where the section already names it. `steps` are the steps
 * folded into this deadline (rule 45): they close and come back with it. A `movable` row is lifted by a long press
 * (SortableList), elsewhere it opens the card.
 */
export function TrackerRow({ item, today, steps = [], showStatus = true, movable = false }: { item: Item; today: ISODate; steps?: Item[]; showStatus?: boolean; movable?: boolean }) {
  const [picking, setPicking] = useState(false)
  const navigate = useNavigate()
  const update = useUpdateItem()
  const toast = useToast()
  const sphere = item.sphere as Sphere
  const done = isItemDone(item)
  const open = () => navigate(`/item/${item.id}`)

  const status = item.status ?? 'Offen'

  const change = (patch: ItemChange['patch'], text: string) => {
    const all = [item, ...steps.filter(isItemOpen)]
    const before = all.map((i) => ({ id: i.id, patch: restorePatch(i) }))
    // a promise, not mutate's onSuccess: the row leaves its section at once, and callbacks of an unmounted row do not run
    update.mutateAsync(all.map((i) => ({ id: i.id, patch }))).then(
      () => toast({ text, actionLabel: 'Вернуть', onAction: () => update.mutate(before) }),
      () => {}, // useRejectedWrites says it
    )
  }

  const toggle = () => {
    if (done) return update.mutate({ id: item.id, patch: reopenPatch(null, sphere) })
    change(donePatch(sphere), 'Готово')
  }

  const pick = (next: string) => {
    setPicking(false)
    if (next !== status) change(statusPatch(next), next)
  }

  return (
    <>
      <Swipeable onRight={done ? undefined : toggle} onLongPress={movable ? undefined : open}>
        <CheckItem
          title={item.title}
          lang="de"
          checked={done}
          dotClass={SPHERE_CLASS[sphere].dot}
          onToggle={toggle}
          onOpen={open}
          trailing={
            sphere === 'work' &&
            !done && (
              <button type="button" aria-label={`Статус: ${status}. ${item.title}`} onClick={() => setPicking(true)} className="group flex size-11 flex-none items-center justify-center">
                <span className="flex size-8 items-center justify-center rounded-full bg-sub text-ink2 group-active:bg-line2">
                  <StatusMark status={status} />
                </span>
              </button>
            )
          }
          meta={
            <>
              <span lang={item.area ? 'de' : undefined}>{item.area ?? SPHERE_LABEL[sphere]}</span>
              {item.type && sphere === 'study' && <span>{item.type}</span>}
              {!done && item.priority === 'Hoch' && (
                <span lang="de" className="font-semibold text-ink">
                  Prio Hoch
                </span>
              )}
              {showStatus && !done && sphere === 'work' && status !== 'Offen' && <StatusBadge status={status} />}
              <MetaChips chips={[trackerChip(item, today), reviewChip(item, today)]} />
            </>
          }
        />
      </Swipeable>
      {/* outside Swipeable: gestures in the sheet must not reach the row */}
      <StatusSheet open={picking} title={item.title} status={status} onClose={() => setPicking(false)} onPick={pick} />
    </>
  )
}

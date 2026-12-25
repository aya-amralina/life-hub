import { useNavigate } from 'react-router'
import { useToast } from '@/app/toastContext'
import { CheckItem } from '@/components/ui/CheckItem'
import { MetaChips } from '@/components/ui/MetaChip'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Swipeable } from '@/components/ui/Swipeable'
import { donePatch, reopenPatch } from '@/features/items/donePatch'
import { useUpdateItem, type Item } from '@/features/items/api'
import { SPHERE_CLASS, SPHERE_LABEL, type Sphere } from '@/lib/constants'
import type { ISODate } from '@/lib/dates'
import { isItemDone } from '@/lib/rules/items'
import { trackerChip } from '@/lib/rules/tracker'

/** One deadline: checkbox, title, where it belongs and its date. Tap opens the card, swipe right — done. */
export function TrackerRow({ item, today }: { item: Item; today: ISODate }) {
  const navigate = useNavigate()
  const update = useUpdateItem()
  const toast = useToast()
  const sphere = item.sphere as Sphere
  const done = isItemDone(item)
  const open = () => navigate(`/item/${item.id}`)

  const toggle = () => {
    if (done) return update.mutate({ id: item.id, patch: reopenPatch(null, sphere) })
    const before = { status: item.status, done_at: item.done_at }
    // a promise, not mutate's onSuccess: the row leaves its section at once, and callbacks of an unmounted row do not run
    update.mutateAsync({ id: item.id, patch: donePatch(sphere) }).then(
      () => toast({ text: 'Готово', actionLabel: 'Вернуть', onAction: () => update.mutate({ id: item.id, patch: before }) }),
      () => {}, // useRejectedWrites says it
    )
  }

  return (
    <Swipeable onRight={done ? undefined : toggle} onLongPress={open}>
      <CheckItem
        title={item.title}
        lang="de"
        checked={done}
        dotClass={SPHERE_CLASS[sphere].dot}
        onToggle={toggle}
        onOpen={open}
        meta={
          <>
            <span lang={item.area ? 'de' : undefined}>{item.area ?? SPHERE_LABEL[sphere]}</span>
            {item.type && sphere === 'study' && <span>{item.type}</span>}
            {!done && item.priority === 'Hoch' && (
              <span lang="de" className="font-semibold text-ink">
                Prio Hoch
              </span>
            )}
            {!done && sphere === 'work' && item.status && item.status !== 'Offen' && <StatusBadge status={item.status} />}
            <MetaChips chips={[trackerChip(item, today)]} />
          </>
        }
      />
    </Swipeable>
  )
}

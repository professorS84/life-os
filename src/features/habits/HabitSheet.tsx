import { Archive, ArchiveRestore, Trash2 } from 'lucide-react'
import type { Habit, HabitPatch } from '@/data/habits'
import { cn } from '@/lib/cn'
import { formatShort, useToday, type ISODate } from '@/lib/dates'
import { Button, Input } from '@/ui/controls'
import { Sheet } from '@/ui/Sheet'
import { useDeleteHabit, useHabitMonth, useUpdateHabit } from './queries'

/** Habit detail. Reads the live row from the month cache, so optimistic edits show instantly. */
export function HabitSheet(props: { month: ISODate; habitId: string | null; onClose: () => void }) {
  const habit = useHabitMonth(props.month).data?.habits.find((h) => h.id === props.habitId)
  return (
    <Sheet open={habit !== undefined} onClose={props.onClose}>
      {habit && (
        <HabitForm key={habit.id} month={props.month} habit={habit} onClose={props.onClose} />
      )}
    </Sheet>
  )
}

const KINDS = [
  { value: 'positive', label: 'Делать' },
  { value: 'avoid', label: 'Избегать' },
]

/** Same form pattern as the task sheet: no Save button, each field writes itself (text on blur). */
function HabitForm(props: { month: ISODate; habit: Habit; onClose: () => void }) {
  const { habit, onClose } = props
  const today = useToday()
  const update = useUpdateHabit(props.month)
  const remove = useDeleteHabit(props.month)
  const save = (patch: HabitPatch) => update.mutate({ id: habit.id, patch })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Input
          defaultValue={habit.emoji ?? ''}
          aria-label="Эмодзи"
          placeholder="🙂"
          maxLength={8}
          className="w-14 shrink-0 text-center"
          onBlur={(e) => {
            const emoji = e.target.value.trim() || null
            if (emoji !== habit.emoji) save({ emoji })
          }}
        />
        <textarea
          defaultValue={habit.name}
          rows={2}
          aria-label="Название"
          className="w-full resize-none bg-transparent text-lg font-medium outline-none"
          onBlur={(e) => {
            const name = e.target.value.trim()
            if (name && name !== habit.name) save({ name })
          }}
        />
      </div>

      <div>
        <div className="flex gap-1.5">
          {KINDS.map((k) => (
            <button
              key={k.value}
              onClick={() => save({ kind: k.value })}
              className={cn(
                'h-9 flex-1 rounded-md border text-sm font-medium',
                habit.kind === k.value ? 'border-accent text-accent' : 'border-line text-muted',
              )}
            >
              {k.label}
            </button>
          ))}
        </div>
        <p className="text-faint mt-1 text-xs">
          Галочка всегда означает успех: сделал или удержался.
        </p>
      </div>

      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={habit.is_core}
          onChange={(e) => save({ is_core: e.target.checked })}
          className="accent-accent mt-0.5 size-4"
        />
        <span>
          Ключевая привычка
          <span className="text-faint block text-xs">
            Без неё день не считается состоявшимся. В сетке отмечена точкой.
          </span>
        </span>
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="text-muted text-xs">
          Минимум минут
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            defaultValue={habit.min_minutes ?? ''}
            placeholder="не задан"
            className="mt-1"
            onBlur={(e) => {
              const n = Number(e.target.value)
              const min_minutes = e.target.value && n > 0 ? Math.round(n) : null
              if (min_minutes !== habit.min_minutes) save({ min_minutes })
            }}
          />
        </label>
        <label className="text-muted text-xs">
          Отслеживается с
          <Input
            type="date"
            value={habit.started_on}
            className="mt-1"
            onChange={(e) => {
              const started_on = e.target.value
              // The database requires archived_on >= started_on.
              if (started_on && (!habit.archived_on || started_on <= habit.archived_on))
                save({ started_on })
            }}
          />
        </label>
      </div>

      {habit.archived_on ? (
        <div className="border-line flex items-center justify-between rounded-md border px-3 py-2 text-sm">
          <span className="text-muted">Не отслеживается с {formatShort(habit.archived_on)}</span>
          <Button onClick={() => save({ archived_on: null })}>
            <ArchiveRestore size={16} /> Вернуть
          </Button>
        </div>
      ) : (
        <Button
          className="justify-start"
          onClick={() => {
            save({ archived_on: habit.started_on > today ? habit.started_on : today })
            onClose()
          }}
        >
          <Archive size={16} /> Больше не отслеживать (история сохранится)
        </Button>
      )}

      <div className="flex justify-between pt-1">
        <Button
          variant="danger"
          onClick={() => {
            if (!window.confirm(`Удалить «${habit.name}» вместе со всеми отметками?`)) return
            remove.mutate(habit.id)
            onClose()
          }}
        >
          <Trash2 size={16} /> Удалить
        </Button>
        <Button variant="primary" onClick={onClose}>
          Готово
        </Button>
      </div>
    </div>
  )
}

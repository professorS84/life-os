import { Trash2 } from 'lucide-react'
import type { Task, TaskPatch } from '@/data/tasks'
import { cn } from '@/lib/cn'
import { addDays, useToday } from '@/lib/dates'
import { RECURRENCE_PRESETS } from '@/lib/recurrence'
import { Button, Input, Select } from '@/ui/controls'
import { Sheet } from '@/ui/Sheet'
import {
  useDeleteTask,
  useLabels,
  useOpenTasks,
  useProjects,
  useSections,
  useSetTaskLabels,
  useUpdateTask,
} from './queries'

const PRIORITIES = [
  { value: 1, label: 'P1', active: 'bg-p1/20 text-p1 border-p1' },
  { value: 2, label: 'P2', active: 'bg-p2/20 text-p2 border-p2' },
  { value: 3, label: 'P3', active: 'bg-p3/20 text-p3 border-p3' },
  { value: 4, label: 'P4', active: 'bg-raised text-fg border-line' },
]

/** Task detail. Reads the live task from the cache, so optimistic edits show instantly. */
export function TaskSheet(props: { taskId: string | null; onClose: () => void }) {
  const task = useOpenTasks().data?.find((t) => t.id === props.taskId)
  return (
    <Sheet open={task !== undefined} onClose={props.onClose}>
      {task && <TaskForm key={task.id} task={task} onClose={props.onClose} />}
    </Sheet>
  )
}

/**
 * Form pattern: no Save button. Each control writes its own field through one optimistic mutation;
 * text fields commit on blur.
 */
function TaskForm({ task, onClose }: { task: Task; onClose: () => void }) {
  const today = useToday()
  const update = useUpdateTask()
  const setLabels = useSetTaskLabels()
  const remove = useDeleteTask()
  const projects = useProjects().data ?? []
  const sections = (useSections().data ?? []).filter((s) => s.project_id === task.project_id)
  const labels = useLabels().data ?? []
  const save = (patch: TaskPatch) => update.mutate({ id: task.id, patch })

  const setDate = (due_date: string | null) =>
    // Time and recurrence need a date (database constraint), so clearing the date clears them too.
    save(due_date ? { due_date } : { due_date: null, due_time: null, recurrence: null })

  return (
    <div className="flex flex-col gap-3">
      <textarea
        defaultValue={task.title}
        rows={2}
        aria-label="Название"
        className="w-full resize-none bg-transparent text-lg font-medium outline-none"
        onBlur={(e) => {
          const title = e.target.value.trim()
          if (title && title !== task.title) save({ title })
        }}
      />
      <textarea
        defaultValue={task.description}
        rows={3}
        placeholder="Описание"
        className="border-line placeholder:text-faint w-full resize-none rounded-md border bg-transparent p-2 text-sm outline-none"
        onBlur={(e) => e.target.value !== task.description && save({ description: e.target.value })}
      />

      <div className="flex gap-1.5">
        {PRIORITIES.map((p) => (
          <button
            key={p.value}
            onClick={() => save({ priority: p.value })}
            className={cn(
              'h-9 flex-1 rounded-md border text-sm font-medium',
              task.priority === p.value ? p.active : 'text-muted border-line',
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5 text-sm">
        {[
          { label: 'Сегодня', value: today },
          { label: 'Завтра', value: addDays(today, 1) },
          { label: 'Через неделю', value: addDays(today, 7) },
          { label: 'Без даты', value: null },
        ].map((chip) => (
          <button
            key={chip.label}
            onClick={() => setDate(chip.value)}
            className={cn(
              'border-line h-8 rounded-full border px-3',
              task.due_date === chip.value ? 'bg-raised text-fg' : 'text-muted',
            )}
          >
            {chip.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Input
          type="date"
          aria-label="Дата"
          value={task.due_date ?? ''}
          onChange={(e) => setDate(e.target.value || null)}
        />
        <Input
          type="time"
          aria-label="Время"
          disabled={!task.due_date}
          value={task.due_time?.slice(0, 5) ?? ''}
          onChange={(e) => save({ due_time: e.target.value || null })}
        />
      </div>
      <Select
        aria-label="Повтор"
        disabled={!task.due_date}
        value={task.recurrence ?? ''}
        onChange={(e) => save({ recurrence: e.target.value || null })}
      >
        {RECURRENCE_PRESETS.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
        {task.recurrence && !RECURRENCE_PRESETS.some((p) => p.value === task.recurrence) && (
          <option value={task.recurrence}>Своё правило</option>
        )}
      </Select>

      <div className="flex flex-wrap gap-1.5 text-sm">
        {labels.map((label) => {
          const on = task.label_ids.includes(label.id)
          return (
            <button
              key={label.id}
              onClick={() =>
                setLabels.mutate({
                  id: task.id,
                  labelIds: on
                    ? task.label_ids.filter((id) => id !== label.id)
                    : [...task.label_ids, label.id],
                })
              }
              className={cn(
                'h-8 rounded-full border px-3',
                on ? 'border-accent text-accent' : 'border-line text-muted',
              )}
            >
              @{label.name}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Select
          aria-label="Проект"
          value={task.project_id}
          onChange={(e) => save({ project_id: e.target.value, section_id: null })}
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Секция"
          value={task.section_id ?? ''}
          onChange={(e) => save({ section_id: e.target.value || null })}
        >
          <option value="">Без секции</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex justify-between pt-1">
        <Button
          variant="danger"
          onClick={() => {
            remove.mutate(task.id)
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

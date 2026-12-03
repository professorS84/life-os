import { useState, type FormEvent } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import type { Criterion, Goal, GoalPatch } from '@/data/goals'
import type { Habit } from '@/data/habits'
import { cn } from '@/lib/cn'
import type { ISODate } from '@/lib/dates'
import { Button, Input, Select } from '@/ui/controls'
import { Sheet } from '@/ui/Sheet'
import {
  useCreateCriterion,
  useDeleteCriterion,
  useDeleteGoal,
  useHabitMonth,
  useMonthGoals,
  useUpdateCriterion,
  useUpdateGoal,
} from './queries'

/** Goal detail. Reads the live goal from the month cache, so optimistic edits show instantly. */
export function GoalSheet(props: { month: ISODate; goalId: string | null; onClose: () => void }) {
  const goal = useMonthGoals(props.month).data?.find((g) => g.id === props.goalId)
  return (
    <Sheet open={goal !== undefined} onClose={props.onClose}>
      {goal && <GoalForm key={goal.id} month={props.month} goal={goal} onClose={props.onClose} />}
    </Sheet>
  )
}

const field =
  'border-line placeholder:text-faint w-full rounded-md border bg-transparent p-2 text-sm outline-none focus:border-accent'

/** Same form pattern as the task sheet: no Save button, each field writes itself (text on blur). */
function GoalForm(props: { month: ISODate; goal: Goal; onClose: () => void }) {
  const { goal, month, onClose } = props
  const update = useUpdateGoal(month)
  const remove = useDeleteGoal(month)
  const createCriterion = useCreateCriterion(month)
  const habits = useHabitMonth(month).data?.habits ?? []
  const [text, setText] = useState('')
  const save = (patch: GoalPatch) => update.mutate({ id: goal.id, patch })
  /** Optional text column: empty input = null. */
  const saveText = (key: 'description' | 'focus' | 'done_rule', raw: string) => {
    const value = raw.trim() ? raw : null
    if (value !== goal[key]) save({ [key]: value })
  }

  function addCriterion(event: FormEvent) {
    event.preventDefault()
    if (!text.trim()) return
    createCriterion.mutate({
      id: crypto.randomUUID(),
      monthly_goal_id: goal.id,
      text: text.trim(),
      sort: goal.goal_criteria.reduce((max, c) => Math.max(max, c.sort + 1), 0),
    })
    setText('')
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Input
          defaultValue={goal.emoji ?? ''}
          aria-label="Эмодзи"
          placeholder="🎯"
          maxLength={8}
          className="w-14 shrink-0 text-center"
          onBlur={(e) => {
            const emoji = e.target.value.trim() || null
            if (emoji !== goal.emoji) save({ emoji })
          }}
        />
        <textarea
          defaultValue={goal.title}
          rows={2}
          aria-label="Название цели"
          className="w-full resize-none bg-transparent text-lg font-medium outline-none"
          onBlur={(e) => {
            const title = e.target.value.trim()
            if (title && title !== goal.title) save({ title })
          }}
        />
      </div>

      <button
        onClick={() => save({ done: !goal.done })}
        className={cn(
          'h-9 rounded-md border text-sm font-medium',
          goal.done ? 'border-accent text-accent' : 'border-line text-muted',
        )}
      >
        {goal.done ? 'Цель выполнена ✓' : 'Отметить выполненной'}
      </button>

      <label className="text-muted text-xs">
        Описание
        <textarea
          defaultValue={goal.description ?? ''}
          rows={6}
          placeholder="Что именно хочу получить к концу месяца"
          className={cn(field, 'text-fg mt-1 resize-y leading-relaxed')}
          onBlur={(e) => saveText('description', e.target.value)}
        />
      </label>
      <label className="text-muted text-xs">
        Фокус
        <textarea
          defaultValue={goal.focus ?? ''}
          rows={2}
          className={cn(field, 'text-fg mt-1 resize-y')}
          onBlur={(e) => saveText('focus', e.target.value)}
        />
      </label>
      <label className="text-muted text-xs">
        Цель закрыта, когда
        <textarea
          defaultValue={goal.done_rule ?? ''}
          rows={2}
          className={cn(field, 'text-fg mt-1 resize-y')}
          onBlur={(e) => saveText('done_rule', e.target.value)}
        />
      </label>

      <div>
        <h3 className="text-muted mb-1 text-xs">Критерии</h3>
        <div className="flex flex-col gap-2">
          {goal.goal_criteria.map((c) => (
            <CriterionEditor key={c.id} month={month} criterion={c} habits={habits} />
          ))}
        </div>
        <form onSubmit={addCriterion} className="text-muted mt-2 flex items-center gap-3 py-1">
          <Plus size={16} className="text-accent shrink-0" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Новый критерий"
            enterKeyHint="done"
            className="text-fg placeholder:text-faint min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </form>
      </div>

      <div className="flex justify-between pt-1">
        <Button
          variant="danger"
          onClick={() => {
            if (!window.confirm(`Удалить цель «${goal.title}» вместе с критериями?`)) return
            remove.mutate(goal.id)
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

/**
 * One criterion: text, optional target (empty = checklist item), unit, and an optional habit
 * whose done days this month count as progress.
 */
function CriterionEditor(props: { month: ISODate; criterion: Criterion; habits: Habit[] }) {
  const c = props.criterion
  const update = useUpdateCriterion(props.month)
  const remove = useDeleteCriterion(props.month)
  const save = (patch: Parameters<typeof update.mutate>[0]['patch']) =>
    update.mutate({ id: c.id, patch })

  return (
    <div className="border-line rounded-md border p-2">
      <div className="flex items-start gap-2">
        <textarea
          defaultValue={c.text}
          rows={1}
          aria-label="Текст критерия"
          className="[field-sizing:content] min-w-0 flex-1 resize-none bg-transparent text-sm outline-none"
          onBlur={(e) => {
            const text = e.target.value.trim()
            if (text && text !== c.text) save({ text })
          }}
        />
        <button
          aria-label="Удалить критерий"
          onClick={() => remove.mutate(c.id)}
          className="text-faint hover:text-danger shrink-0 p-0.5"
        >
          <X size={16} />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-[5rem_5rem_1fr] gap-2">
        <Input
          type="number"
          inputMode="numeric"
          min={1}
          aria-label="Цель, количество"
          placeholder="Цель"
          defaultValue={c.target_count ?? ''}
          className="h-8 px-2 text-sm"
          onBlur={(e) => {
            const n = Number(e.target.value)
            const target_count = e.target.value && n > 0 ? Math.round(n) : null
            if (target_count !== c.target_count)
              save(
                target_count === null
                  ? { target_count, unit: null, habit_id: null }
                  : { target_count },
              )
          }}
        />
        <Select
          aria-label="Единица"
          disabled={c.target_count === null}
          value={c.unit ?? ''}
          className="h-8 px-2 text-sm"
          onChange={(e) => save({ unit: e.target.value || null })}
        >
          <option value="">—</option>
          <option value="days">дней</option>
          <option value="count">раз</option>
        </Select>
        <Select
          aria-label="Считать по привычке"
          disabled={c.target_count === null}
          value={c.habit_id ?? ''}
          className="h-8 px-2 text-sm"
          onChange={(e) => save({ habit_id: e.target.value || null })}
        >
          <option value="">Вручную</option>
          {props.habits.map((h) => (
            <option key={h.id} value={h.id}>
              По привычке: {h.emoji} {h.name}
            </option>
          ))}
        </Select>
      </div>
    </div>
  )
}

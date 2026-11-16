import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { useCreateTask } from './queries'

/**
 * One-line task entry. Context (project, section, date) comes from the screen it sits on.
 * A trailing "p1".."p4" sets the priority, e.g. "Сдать отчёт p1".
 */
export function QuickAdd(props: {
  projectId: string
  sectionId?: string | null
  dueDate?: string | null
}) {
  const [title, setTitle] = useState('')
  const create = useCreateTask()

  function submit(event: FormEvent) {
    event.preventDefault()
    const match = title.trim().match(/^(.*?)(?:\s+p([1-4]))?$/i)
    const text = match?.[1]?.trim()
    if (!text) return
    create.mutate({
      id: crypto.randomUUID(),
      title: text,
      project_id: props.projectId,
      section_id: props.sectionId ?? null,
      due_date: props.dueDate ?? null,
      priority: match?.[2] ? Number(match[2]) : 4,
    })
    setTitle('')
  }

  return (
    <form onSubmit={submit} className="text-muted flex items-center gap-3 py-2">
      <Plus size={18} className="text-accent shrink-0" />
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Добавить задачу"
        enterKeyHint="done"
        className="text-fg placeholder:text-faint min-w-0 flex-1 bg-transparent outline-none"
      />
    </form>
  )
}

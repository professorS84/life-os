import { Archive, ArchiveRestore } from 'lucide-react'
import { useState } from 'react'
import type { Category, CategoryKind, CategoryPatch } from '@/data/finance'
import { Button, Input } from '@/ui/controls'
import { Page } from '@/ui/Page'
import { Sheet } from '@/ui/Sheet'
import { QueriesGate } from './parts'
import { useCategories, useCreateCategory, useUpdateCategory } from './queries'

const SECTIONS: Array<{ kind: CategoryKind; title: string }> = [
  { kind: 'expense', title: 'Расходы' },
  { kind: 'income', title: 'Доходы' },
]

/** Expense and income categories: add, rename, emoji, archive (no hard delete: history keeps them). */
export function CategoriesPage() {
  const categories = useCategories()
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <Page title="Категории">
      <QueriesGate queries={[categories]}>
        {() => {
          const list = categories.data ?? []
          const archived = list.filter((c) => c.archived)
          return (
            <div className="flex flex-col gap-6">
              {SECTIONS.map((section) => (
                <section key={section.kind}>
                  <h2 className="text-muted mb-1 px-1 text-xs font-medium uppercase">
                    {section.title}
                  </h2>
                  <ul className="bg-surface border-line divide-line divide-y rounded-lg border">
                    {list
                      .filter((c) => c.kind === section.kind && !c.archived)
                      .map((c) => (
                        <CategoryRow key={c.id} category={c} onOpen={setOpenId} />
                      ))}
                    <li>
                      <AddCategory kind={section.kind} all={list} />
                    </li>
                  </ul>
                </section>
              ))}
              {archived.length > 0 && (
                <details>
                  <summary className="text-muted cursor-pointer text-sm">
                    Архив ({archived.length})
                  </summary>
                  <ul className="bg-surface border-line divide-line mt-2 divide-y rounded-lg border opacity-70">
                    {archived.map((c) => (
                      <CategoryRow key={c.id} category={c} onOpen={setOpenId} />
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )
        }}
      </QueriesGate>
      <CategorySheet id={openId} onClose={() => setOpenId(null)} />
    </Page>
  )
}

function CategoryRow(props: { category: Category; onOpen: (id: string) => void }) {
  const c = props.category
  return (
    <li>
      <button
        type="button"
        onClick={() => props.onOpen(c.id)}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
      >
        <span className="w-6 text-center">{c.icon ?? ''}</span>
        <span className="flex-1 truncate">{c.name}</span>
        {c.archived && (
          <span className="text-faint text-xs">{c.kind === 'expense' ? 'расход' : 'доход'}</span>
        )}
      </button>
    </li>
  )
}

/** One-line creation, like QuickAdd: type a name, press Enter. */
function AddCategory(props: { kind: CategoryKind; all: Category[] }) {
  const create = useCreateCategory()
  const [name, setName] = useState('')
  return (
    <form
      className="px-2 py-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        const trimmed = name.trim()
        if (!trimmed) return
        create.mutate({
          id: crypto.randomUUID(),
          kind: props.kind,
          name: trimmed,
          icon: null,
          sort:
            Math.max(0, ...props.all.filter((c) => c.kind === props.kind).map((c) => c.sort)) + 1,
        })
        setName('')
      }}
    >
      <Input
        placeholder="+ Новая категория"
        aria-label="Новая категория"
        value={name}
        maxLength={100}
        enterKeyHint="done"
        onChange={(e) => setName(e.target.value)}
        className="border-transparent"
      />
    </form>
  )
}

function CategorySheet(props: { id: string | null; onClose: () => void }) {
  const category = useCategories().data?.find((c) => c.id === props.id)
  return (
    <Sheet open={category !== undefined} onClose={props.onClose}>
      {category && <CategoryForm key={category.id} category={category} onClose={props.onClose} />}
    </Sheet>
  )
}

/** No Save button: name and emoji commit on blur, archive writes at once. */
function CategoryForm({ category, onClose }: { category: Category; onClose: () => void }) {
  const update = useUpdateCategory()
  const save = (patch: CategoryPatch) => update.mutate({ id: category.id, patch })
  return (
    <div className="flex flex-col gap-3">
      <div className="text-muted text-xs">
        {category.kind === 'expense' ? 'Категория расходов' : 'Категория доходов'}
      </div>
      <div className="flex gap-2">
        <Input
          defaultValue={category.icon ?? ''}
          aria-label="Эмодзи"
          placeholder="🙂"
          maxLength={8}
          className="w-16 text-center"
          onBlur={(e) => {
            const icon = e.target.value.trim() || null
            if (icon !== category.icon) save({ icon })
          }}
        />
        <Input
          defaultValue={category.name}
          aria-label="Название"
          maxLength={100}
          onBlur={(e) => {
            const name = e.target.value.trim()
            if (name && name !== category.name) save({ name })
          }}
        />
      </div>
      <div className="flex justify-between pt-1">
        <Button onClick={() => save({ archived: !category.archived })}>
          {category.archived ? (
            <>
              <ArchiveRestore size={16} /> Вернуть
            </>
          ) : (
            <>
              <Archive size={16} /> В архив
            </>
          )}
        </Button>
        <Button variant="primary" onClick={onClose}>
          Готово
        </Button>
      </div>
    </div>
  )
}

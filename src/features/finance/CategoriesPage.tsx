import { Archive, ArchiveRestore, Check, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { Category, CategoryKind, CategoryPatch } from '@/data/finance'
import { cn } from '@/lib/cn'
import { toast } from '@/lib/toast'
import { Button, Input } from '@/ui/controls'
import { Page } from '@/ui/Page'
import { Sheet } from '@/ui/Sheet'
import { CATEGORY_COLORS, CATEGORY_ICONS, CategoryIcon, categoryColor } from './categoryLook'
import { QueriesGate } from './parts'
import {
  useCategories,
  useCategoryUsage,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from './queries'

const COLOR_NAMES: Record<(typeof CATEGORY_COLORS)[number], string> = {
  red: 'Красный',
  orange: 'Оранжевый',
  amber: 'Янтарный',
  lime: 'Салатовый',
  green: 'Зелёный',
  teal: 'Бирюзовый',
  cyan: 'Голубой',
  blue: 'Синий',
  violet: 'Фиолетовый',
  pink: 'Розовый',
  brown: 'Коричневый',
  gray: 'Серый',
}

const SECTIONS: Array<{ kind: CategoryKind; title: string }> = [
  { kind: 'expense', title: 'Расходы' },
  { kind: 'income', title: 'Доходы' },
]

/** Expense and income categories: add, rename, icon and color, archive or delete when unused. */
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
        <CategoryIcon category={c} size={30} />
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
          color: null,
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

/** No Save button: the name commits on blur; icon, color and archive write at once. */
function CategoryForm({ category, onClose }: { category: Category; onClose: () => void }) {
  const update = useUpdateCategory()
  const remove = useDeleteCategory()
  const usage = useCategoryUsage(category.id)
  const save = (patch: CategoryPatch) => update.mutate({ id: category.id, patch })

  // Deleting a used category would leave its operations without a category: archive instead.
  function onDelete() {
    const count = usage.data
    if (count === undefined) {
      toast('Проверяю, есть ли операции в категории. Попробуйте через секунду.')
      return
    }
    if (count > 0) {
      if (category.archived) {
        window.alert(
          `В категории ${count} операций. Удалить нельзя, история пропадёт. Она уже в архиве.`,
        )
        return
      }
      if (
        window.confirm(
          `В категории ${count} операций. Удалить нельзя, история пропадёт. Отправить категорию в архив?`,
        )
      )
        save({ archived: true })
      return
    }
    if (!window.confirm(`Удалить категорию «${category.name}»? Операций в ней нет.`)) return
    remove.mutate(category.id)
    onClose()
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="text-muted text-xs">
        {category.kind === 'expense' ? 'Категория расходов' : 'Категория доходов'}
      </div>
      <div className="flex items-center gap-2">
        <CategoryIcon category={category} size={40} />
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
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Цвет">
        {CATEGORY_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={category.color === color}
            aria-label={COLOR_NAMES[color]}
            onClick={() => save({ color })}
            className="flex size-8 items-center justify-center rounded-full"
            style={{ backgroundColor: categoryColor(color), color: 'var(--cat-fg)' }}
          >
            {category.color === color && <Check size={16} />}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-8 gap-1" role="radiogroup" aria-label="Иконка">
        {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={category.icon === key}
            aria-label={key}
            onClick={() => save({ icon: key })}
            className={cn(
              'flex aspect-square items-center justify-center rounded-md',
              category.icon === key ? 'bg-accent/15 text-fg ring-accent ring-1' : 'text-muted',
            )}
          >
            <Icon size={20} />
          </button>
        ))}
      </div>
      <div className="flex justify-between pt-1">
        <div className="flex gap-1">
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
          <Button variant="danger" onClick={onDelete}>
            <Trash2 size={16} /> Удалить
          </Button>
        </div>
        <Button variant="primary" onClick={onClose}>
          Готово
        </Button>
      </div>
    </div>
  )
}

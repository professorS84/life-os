import { cn } from '@/lib/cn'
import { setTheme, useTheme, type Theme } from '@/lib/theme'
import { Page } from '@/ui/Page'

const THEMES: Array<{ value: Theme; label: string }> = [
  { value: 'dark', label: 'Тёмная' },
  { value: 'light', label: 'Светлая' },
  { value: 'system', label: 'Как в системе' },
]

export function MorePage() {
  const theme = useTheme()
  return (
    <Page title="Ещё">
      <section className="border-line bg-surface rounded-lg border p-3">
        <div className="text-muted mb-2 text-xs">Тема</div>
        <div className="bg-raised flex rounded-md p-0.5">
          {THEMES.map((t) => (
            <button
              key={t.value}
              onClick={() => setTheme(t.value)}
              className={cn(
                'flex-1 rounded px-2 py-1.5 text-sm',
                theme === t.value ? 'bg-surface text-fg shadow-sm' : 'text-muted',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>
    </Page>
  )
}

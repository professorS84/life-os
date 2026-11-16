import { LogOut } from 'lucide-react'
import { signOut } from '@/data/auth'
import { cn } from '@/lib/cn'
import { setTheme, useTheme, type Theme } from '@/lib/theme'
import { toast } from '@/lib/toast'
import { Button } from '@/ui/controls'
import { Page } from '@/ui/Page'

const THEMES: Array<{ value: Theme; label: string }> = [
  { value: 'dark', label: 'Тёмная' },
  { value: 'light', label: 'Светлая' },
  { value: 'system', label: 'Как в системе' },
]

export function MorePage(props: { email: string }) {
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

      <section className="border-line bg-surface mt-3 flex items-center justify-between rounded-lg border p-3">
        <div className="min-w-0">
          <div className="text-muted text-xs">Аккаунт</div>
          <div className="truncate">{props.email}</div>
        </div>
        <Button
          variant="danger"
          onClick={() => signOut().catch(() => toast('Не удалось выйти', { tone: 'error' }))}
        >
          <LogOut size={16} /> Выйти
        </Button>
      </section>
    </Page>
  )
}

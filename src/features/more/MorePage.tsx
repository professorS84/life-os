import { useState } from 'react'
import { Download, LogOut } from 'lucide-react'
import { signOut } from '@/data/auth'
import { exportAllData } from '@/data/export'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/dates'
import { saveTextFile } from '@/lib/download'
import { setTheme, useTheme, type Theme } from '@/lib/theme'
import { toast } from '@/lib/toast'
import { Button } from '@/ui/controls'
import { Page } from '@/ui/Page'
import { NotificationsSection } from './Notifications'

const THEMES: Array<{ value: Theme; label: string }> = [
  { value: 'dark', label: 'Тёмная' },
  { value: 'light', label: 'Светлая' },
  { value: 'system', label: 'Как в системе' },
]

export function MorePage(props: { email: string }) {
  const theme = useTheme()
  const [exporting, setExporting] = useState(false)

  async function exportData() {
    setExporting(true)
    try {
      const data = await exportAllData()
      const total = Object.values(data.counts).reduce((sum, n) => sum + n, 0)
      const saved = await saveTextFile(
        `life-os-${todayISO()}.json`,
        JSON.stringify(data, null, 2),
        'application/json',
      )
      if (saved) toast(`Экспорт готов: ${total} записей`)
    } catch {
      toast('Не удалось выгрузить данные. Проверьте соединение и повторите.', { tone: 'error' })
    } finally {
      setExporting(false)
    }
  }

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

      <NotificationsSection />

      <section className="border-line bg-surface mt-3 flex items-center justify-between gap-3 rounded-lg border p-3">
        <div className="min-w-0">
          <div className="text-muted text-xs">Данные</div>
          <div className="text-muted text-xs">
            Все задачи, привычки, цели и финансы одним JSON-файлом. Без паролей и ключей.
          </div>
        </div>
        <Button className="shrink-0" onClick={exportData} disabled={exporting}>
          <Download size={16} /> {exporting ? 'Выгрузка…' : 'Экспорт'}
        </Button>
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

import { cn } from '@/lib/cn'
import { dismissToast, useToasts } from '@/lib/toast'

export function Toaster() {
  const toasts = useToasts()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cn(
            'bg-raised border-line pointer-events-auto flex items-center gap-4 rounded-lg border px-4 py-2.5 text-sm shadow-lg',
            t.tone === 'error' && 'text-danger',
          )}
        >
          {t.message}
          {t.action && (
            <button
              className="text-accent font-medium"
              onClick={() => {
                t.action?.run()
                dismissToast(t.id)
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

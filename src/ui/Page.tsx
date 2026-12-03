import type { ReactNode } from 'react'

/** Standard screen frame: title row + centered content column. */
export function Page(props: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-4 pb-24 md:px-8 md:pt-8">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">{props.title}</h1>
        <div className="flex items-center gap-1">{props.actions}</div>
      </header>
      {props.children}
    </div>
  )
}

/** Shared loading / empty / error states. Every data screen uses these three. */
export function Loading() {
  return <div className="text-muted py-10 text-center text-sm">Загрузка…</div>
}

export function Empty(props: { children: ReactNode }) {
  return <div className="text-muted py-10 text-center text-sm">{props.children}</div>
}

export function ErrorState(props: { error: unknown; onRetry?: () => void }) {
  const raw = props.error instanceof Error ? props.error.message : String(props.error)
  const isNetwork = /fetch|network|abort|timeout|load failed|offline|соединени/i.test(raw)
  return (
    <div className="py-10 text-center text-sm">
      <div className="text-danger">Не удалось загрузить данные</div>
      <div className="text-faint mt-1 text-xs">
        {isNetwork ? 'Нет связи с сервером. Проверьте интернет и повторите.' : raw}
      </div>
      {props.onRetry && (
        <button className="text-accent mt-3 underline" onClick={props.onRetry}>
          Повторить
        </button>
      )}
    </div>
  )
}

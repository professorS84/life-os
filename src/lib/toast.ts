import { useSyncExternalStore } from 'react'

export interface Toast {
  id: number
  message: string
  tone: 'info' | 'error'
  action?: { label: string; run: () => void }
}

let toasts: Toast[] = []
let nextId = 1
const listeners = new Set<() => void>()

function emit(next: Toast[]) {
  toasts = next
  listeners.forEach((l) => l())
}

export function dismissToast(id: number) {
  emit(toasts.filter((t) => t.id !== id))
}

/** Shows a short message at the bottom of the screen. `action` adds a button (e.g. undo). */
export function toast(message: string, options: Partial<Pick<Toast, 'tone' | 'action'>> = {}) {
  const id = nextId++
  emit([...toasts.slice(-2), { id, message, tone: options.tone ?? 'info', action: options.action }])
  window.setTimeout(() => dismissToast(id), 5000)
}

export function useToasts(): Toast[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => toasts,
  )
}

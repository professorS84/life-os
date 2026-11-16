import { useSyncExternalStore } from 'react'

export type Theme = 'dark' | 'light' | 'system'

const listeners = new Set<() => void>()
const media = window.matchMedia('(prefers-color-scheme: dark)')

function read(): Theme {
  const saved = localStorage.getItem('theme')
  return saved === 'light' || saved === 'system' ? saved : 'dark'
}

function apply(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && media.matches)
  document.documentElement.classList.toggle('dark', dark)
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#15161a' : '#f6f5f1')
}

media.addEventListener('change', () => apply(read()))
apply(read())

export function setTheme(theme: Theme) {
  localStorage.setItem('theme', theme)
  apply(theme)
  listeners.forEach((l) => l())
}

export function useTheme(): Theme {
  return useSyncExternalStore((cb) => {
    listeners.add(cb)
    return () => listeners.delete(cb)
  }, read)
}

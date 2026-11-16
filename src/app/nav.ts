import { CalendarDays, CheckSquare, Grid3x3, Menu, Wallet, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

/** Primary navigation: bottom tab bar on phones, sidebar on desktop. */
export const NAV: NavItem[] = [
  { to: '/tasks', label: 'Задачи', icon: CheckSquare },
  { to: '/habits', label: 'Привычки', icon: Grid3x3 },
  { to: '/finance', label: 'Финансы', icon: Wallet },
  { to: '/calendar', label: 'Календарь', icon: CalendarDays },
  { to: '/more', label: 'Ещё', icon: Menu },
]

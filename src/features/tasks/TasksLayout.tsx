import { NavLink, Outlet } from 'react-router'
import { cn } from '@/lib/cn'

const TABS = [
  { to: 'today', label: 'Сегодня' },
  { to: 'inbox', label: 'Входящие' },
  { to: 'upcoming', label: 'Предстоящее' },
  { to: 'projects', label: 'Проекты' },
]

export function TasksLayout() {
  return (
    <>
      <div className="bg-bg/95 border-line sticky top-0 z-10 border-b backdrop-blur">
        <div className="gutter-strip mx-auto flex max-w-3xl gap-1 overflow-x-auto py-2">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-3 py-1 text-sm whitespace-nowrap',
                  isActive ? 'bg-raised text-fg' : 'text-muted',
                )
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </div>
      </div>
      <Outlet />
    </>
  )
}

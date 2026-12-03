import { NavLink, Outlet, useLocation } from 'react-router'
import { cn } from '@/lib/cn'

const TABS = [
  { to: '/habits', label: 'Трекер', end: true },
  { to: '/habits/goals', label: 'Цели месяца', end: false },
]

/** Tabs of the habits module. The month query (`?m=`) is carried over between tabs. */
export function HabitsLayout() {
  const { search } = useLocation()
  return (
    <>
      <div className="bg-bg/95 border-line sticky top-0 z-20 border-b backdrop-blur">
        <div className="gutter-strip mx-auto flex max-w-3xl gap-1 overflow-x-auto py-2">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={{ pathname: tab.to, search }}
              end={tab.end}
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

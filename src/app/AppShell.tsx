import { NavLink, Outlet } from 'react-router'
import { cn } from '@/lib/cn'
import { NAV } from './nav'

export function AppShell() {
  return (
    <div className="flex h-full">
      <aside className="border-line bg-surface hidden w-52 shrink-0 flex-col gap-0.5 border-r p-3 md:flex">
        <div className="text-muted px-2 pt-1 pb-3 text-xs font-semibold tracking-widest uppercase">
          Life OS
        </div>
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-md px-2 py-1.5',
                isActive ? 'bg-raised text-fg' : 'text-muted hover:bg-raised/60 hover:text-fg',
              )
            }
          >
            <Icon size={17} />
            {label}
          </NavLink>
        ))}
      </aside>

      <div className="pt-safe flex min-h-0 min-w-0 flex-1 flex-col">
        <main className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
        <nav className="border-line bg-surface pb-safe flex shrink-0 border-t md:hidden">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center gap-0.5 pt-2 pb-1.5 text-[10.5px]',
                  isActive ? 'text-accent' : 'text-muted',
                )
              }
            >
              <Icon size={20} />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}

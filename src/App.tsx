import { useEffect } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from '@/app/AppShell'
import { LoginPage } from '@/features/auth/LoginPage'
import { useSessionUser } from '@/features/auth/session'
import { AccountsPage } from '@/features/finance/AccountsPage'
import { CategoriesPage } from '@/features/finance/CategoriesPage'
import { OperationsPage } from '@/features/finance/OperationsPage'
import { OverviewPage } from '@/features/finance/OverviewPage'
import { FinanceLayout } from '@/features/finance/parts'
import { GoalsPage } from '@/features/habits/GoalsPage'
import { HabitsLayout } from '@/features/habits/HabitsLayout'
import { HabitsPage } from '@/features/habits/HabitsPage'
import { MorePage } from '@/features/more/MorePage'
import { ComingSoon } from '@/features/placeholder/ComingSoon'
import {
  InboxPage,
  ProjectPage,
  ProjectsPage,
  TodayPage,
  UpcomingPage,
} from '@/features/tasks/screens'
import { TasksLayout } from '@/features/tasks/TasksLayout'
import { env } from '@/lib/env'
import { Toaster } from '@/ui/Toaster'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      // Let requests reach the service worker when offline: it answers reads from its cache.
      networkMode: 'offlineFirst',
    },
    // Writes are never retried: a write the server rejects rolls back once with an error toast
    // instead of looping. Offline, a write waits for the network (networkMode 'online').
    mutations: { retry: 0 },
  },
})

function Centered(props: { children: React.ReactNode }) {
  return (
    <div className="text-muted flex h-full items-center justify-center p-6 text-center text-sm">
      {props.children}
    </div>
  )
}

export function App() {
  const user = useSessionUser()

  // Sign-out empties the in-memory query cache; never show one account's data to another.
  // (The service-worker cache `supabase-rest` is cleared in src/data/auth.ts.)
  useEffect(() => {
    if (user === null) queryClient.clear()
  }, [user])

  if (!env) {
    return (
      <Centered>
        Приложение собрано без настроек Supabase. Заполните .env.local (см. docs/SETUP.md).
      </Centered>
    )
  }
  if (user === undefined) return <Centered>Загрузка…</Centered>
  if (user === null) return <LoginPage />

  return (
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Navigate to="/tasks/today" replace />} />
            <Route path="tasks" element={<TasksLayout />}>
              <Route index element={<Navigate to="today" replace />} />
              <Route path="today" element={<TodayPage />} />
              <Route path="inbox" element={<InboxPage />} />
              <Route path="upcoming" element={<UpcomingPage />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="project/:id" element={<ProjectPage />} />
            </Route>
            <Route path="habits" element={<HabitsLayout />}>
              <Route index element={<HabitsPage />} />
              <Route path="goals" element={<GoalsPage />} />
            </Route>
            <Route path="finance" element={<FinanceLayout />}>
              <Route index element={<OverviewPage />} />
              <Route path="operations" element={<OperationsPage />} />
              <Route path="accounts" element={<AccountsPage />} />
              <Route path="categories" element={<CategoriesPage />} />
            </Route>
            <Route path="calendar" element={<ComingSoon title="Календарь" />} />
            <Route path="more" element={<MorePage email={user.email} />} />
            <Route path="*" element={<Navigate to="/tasks/today" replace />} />
          </Route>
        </Routes>
      </HashRouter>
      <Toaster />
    </QueryClientProvider>
  )
}

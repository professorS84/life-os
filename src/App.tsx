import { HashRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from '@/app/AppShell'
import { MorePage } from '@/features/more/MorePage'
import { ComingSoon } from '@/features/placeholder/ComingSoon'

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/tasks" replace />} />
          <Route path="tasks/*" element={<ComingSoon title="Задачи" />} />
          <Route path="habits" element={<ComingSoon title="Привычки" />} />
          <Route path="finance" element={<ComingSoon title="Финансы" />} />
          <Route path="calendar" element={<ComingSoon title="Календарь" />} />
          <Route path="more" element={<MorePage />} />
          <Route path="*" element={<Navigate to="/tasks" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}

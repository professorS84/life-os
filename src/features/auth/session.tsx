import { useEffect, useState } from 'react'
import { getSessionUser, onSessionChange, type SessionUser } from '@/data/auth'

/** undefined = still loading, null = signed out. */
export function useSessionUser(): SessionUser | null | undefined {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined)
  useEffect(() => {
    let active = true
    getSessionUser().then((u) => active && setUser(u))
    const unsubscribe = onSessionChange((u) => setUser(u))
    return () => {
      active = false
      unsubscribe()
    }
  }, [])
  return user
}

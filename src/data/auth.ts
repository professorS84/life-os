import { supabase } from './client'

/** Name of the service-worker cache of Supabase REST reads. Must match `cacheName` in vite.config.ts. */
const API_CACHE = 'supabase-rest'

/** Drops cached API responses so the next person (or account) on this device never sees them. */
async function clearApiCache(): Promise<void> {
  try {
    await caches.delete(API_CACHE)
  } catch {
    // Cache API unavailable (private mode, old browser): nothing to clear.
  }
}

export interface SessionUser {
  id: string
  email: string
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const { data } = await supabase.auth.getSession()
  const user = data.session?.user
  return user ? { id: user.id, email: user.email ?? '' } : null
}

/** Calls back on sign-in / sign-out / token refresh. Returns an unsubscribe function. */
export function onSessionChange(callback: (user: SessionUser | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    // Also covers sessions that end without the sign-out button (expired, revoked elsewhere).
    if (event === 'SIGNED_OUT') void clearApiCache()
    const user = session?.user
    callback(user ? { id: user.id, email: user.email ?? '' } : null)
  })
  return () => data.subscription.unsubscribe()
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw new Error(error.message)
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  await clearApiCache()
  if (error) throw new Error(error.message)
}

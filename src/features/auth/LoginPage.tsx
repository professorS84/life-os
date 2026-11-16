import { useState, type FormEvent } from 'react'
import { signIn } from '@/data/auth'
import { Button, Input } from '@/ui/controls'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email.trim(), password)
    } catch {
      setError('Неверная почта или пароль')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full items-center justify-center p-6">
      <form onSubmit={submit} className="flex w-full max-w-xs flex-col gap-3">
        <div className="mb-2">
          <div className="text-muted text-xs font-semibold tracking-widest uppercase">Life OS</div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Вход</h1>
        </div>
        <Input
          type="email"
          autoComplete="username"
          placeholder="Почта"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Input
          type="password"
          autoComplete="current-password"
          placeholder="Пароль"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <div className="text-danger text-sm">{error}</div>}
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? 'Входим…' : 'Войти'}
        </Button>
      </form>
    </div>
  )
}

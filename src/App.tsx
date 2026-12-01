import { useState, type FormEvent } from 'react'
import { login, logout, type AuthResponse } from './api'

export default function App() {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [session, setSession] = useState<AuthResponse | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      setSession(await login(identifier, password))
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prijava nije uspjela.')
    } finally {
      setLoading(false)
    }
  }

  async function handleLogout() {
    if (session) await logout(session.refreshToken).catch(() => {})
    setSession(null)
  }

  if (session) {
    const { user } = session
    return (
      <main className="card">
        <h1>Dobrodošli, {user.fullName}!</h1>
        <p>Uspješno ste prijavljeni.</p>
        <dl>
          {user.email && (<><dt>Email</dt><dd>{user.email}</dd></>)}
          {user.phone && (<><dt>Telefon</dt><dd>{user.phone}</dd></>)}
          <dt>Token vrijedi</dt><dd>{Math.round(session.expiresIn / 60)} min</dd>
        </dl>
        <button onClick={handleLogout}>Odjava</button>
      </main>
    )
  }

  return (
    <main className="card">
      <h1>Prijava</h1>
      <form onSubmit={handleSubmit}>
        <label>
          Email ili telefon
          <input
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label>
          Lozinka
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? 'Prijava…' : 'Prijavi se'}
        </button>
      </form>
    </main>
  )
}

import { useState, type FormEvent } from 'react'
import { login, logout, type AuthResponse } from './api'
import RegisterForm from './RegisterForm'

export default function App() {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [session, setSession] = useState<AuthResponse | null>(null)
  const [view, setView] = useState<'login' | 'register'>('login')
  const [notice, setNotice] = useState('')

  function showView(next: 'login' | 'register') {
    setError('')
    setNotice('')
    setView(next)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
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

  if (view === 'register') {
    return (
      <RegisterForm
        onShowLogin={() => showView('login')}
        onRegistered={(id) => {
          showView('login')
          setIdentifier(id)
          setNotice('Račun je kreiran. Sada se možete prijaviti.')
        }}
      />
    )
  }

  return (
    <main className="card">
      <h1>Prijava</h1>
      {notice && <p className="notice">{notice}</p>}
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
      <p className="switch">
        Nemate račun?{' '}
        <button type="button" className="link" onClick={() => showView('register')}>Registrirajte se.</button>
      </p>
    </main>
  )
}

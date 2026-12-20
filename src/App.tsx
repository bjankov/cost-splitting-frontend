// IZMJENA POSTOJEĆE DATOTEKE (Developer 1 - Auth/UI): zamijeni cijeli sadržaj.
//
// Što je novo: nakon prijave više se ne prikazuje samo "Uspješno ste prijavljeni", nego
// {@link Dashboard} s modulima aplikacije. Sesija (tokeni) sada živi u api.ts (zbog
// automatskog osvježavanja tokena), a ovdje ostaje samo da znamo JE LI korisnik prijavljen
// i tko je. Prijava i registracija rade isto kao prije.
import { useState, type FormEvent } from 'react'
import { login, logout, type User } from './api'
import Dashboard from './Dashboard'
import RegisterForm from './RegisterForm'

export default function App() {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [user, setUser] = useState<User | null>(null)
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
      const session = await login(identifier, password)
      setUser(session.user)
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Prijava nije uspjela.')
    } finally {
      setLoading(false)
    }
  }

  async function handleLogout() {
    await logout()
    setUser(null)
  }

  if (user) {
    return <Dashboard user={user} onLogout={() => void handleLogout()} />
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

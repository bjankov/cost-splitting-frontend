import { useState, type FormEvent } from 'react'
import { register } from './api'

type Props = {
  onRegistered: (identifier: string) => void
  onShowLogin: () => void
}

export default function RegisterForm({ onRegistered, onShowLogin }: Props) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [passwordRepeat, setPasswordRepeat] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!email.trim() && !phone.trim()) {
      setError('Unesite email ili broj telefona.')
      return
    }
    if (password !== passwordRepeat) {
      setError('Lozinke se ne podudaraju.')
      return
    }
    setLoading(true)
    try {
      await register({
        fullName,
        email: email.trim() || null,
        phone: phone.trim() || null,
        password,
      })
      onRegistered(email.trim() || phone.trim())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registracija nije uspjela.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="card">
      <h1>Registracija</h1>
      <form onSubmit={handleSubmit}>
        <label>
          Ime i prezime
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" required />
        </label>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label>
          Telefon
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="+385912345678" />
        </label>
        <label>
          Lozinka
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
        </label>
        <label>
          Ponovite lozinku
          <input type="password" value={passwordRepeat} onChange={(e) => setPasswordRepeat(e.target.value)} autoComplete="new-password" required />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? 'Registracija…' : 'Registriraj se'}
        </button>
      </form>
      <p className="switch">
        Već imate račun?{' '}
        <button type="button" className="link" onClick={onShowLogin}>Prijavite se.</button>
      </p>
    </main>
  )
}

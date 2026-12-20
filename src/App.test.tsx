// UNIT test (Dev 1): App. MOCKAJU se ./api te djeca Dashboard i RegisterForm: ovdje se provjerava samo
// logika App-a (prebacivanje prikaza, prijava, odjava), a ne ono što djeca iscrtavaju.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { login, logout } from './api'
import App from './App'

vi.mock('./api', () => ({ login: vi.fn(), logout: vi.fn() }))
vi.mock('./Dashboard', () => ({
  default: ({ user, onLogout }: { user: { fullName: string }; onLogout: () => void }) => (
    <div>
      <span>Dashboard za {user.fullName}</span>
      <button onClick={onLogout}>mock-odjava</button>
    </div>
  ),
}))
vi.mock('./RegisterForm', () => ({
  default: ({ onRegistered, onShowLogin }: { onRegistered: (id: string) => void; onShowLogin: () => void }) => (
    <div>
      <span>Forma za registraciju</span>
      <button onClick={() => onRegistered('ana@example.com')}>mock-registrirano</button>
      <button onClick={onShowLogin}>mock-natrag</button>
    </div>
  ),
}))

const session = { accessToken: 'a', refreshToken: 'r', tokenType: 'Bearer', expiresIn: 900, user: { id: '1', email: 'ana@example.com', phone: null, fullName: 'Ana' } }

async function fillLogin(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Email ili telefon'), 'ana@example.com')
  await user.type(screen.getByLabelText('Lozinka'), 'tajna123')
  await user.click(screen.getByRole('button', { name: 'Prijavi se' }))
}

describe('App', () => {
  it('uspješna prijava prikazuje Dashboard', async () => {
    vi.mocked(login).mockResolvedValueOnce(session)
    const user = userEvent.setup()
    render(<App />)

    await fillLogin(user)

    expect(login).toHaveBeenCalledWith('ana@example.com', 'tajna123')
    expect(await screen.findByText('Dashboard za Ana')).toBeInTheDocument()
  })

  it('neuspjela prijava prikazuje poruku greške', async () => {
    vi.mocked(login).mockRejectedValueOnce(new Error('Neispravni podaci za prijavu.'))
    const user = userEvent.setup()
    render(<App />)

    await fillLogin(user)

    expect(await screen.findByText('Neispravni podaci za prijavu.')).toBeInTheDocument()
  })

  it('greška koja nije Error daje zadanu poruku', async () => {
    vi.mocked(login).mockRejectedValueOnce(42)
    const user = userEvent.setup()
    render(<App />)

    await fillLogin(user)

    expect(await screen.findByText('Prijava nije uspjela.')).toBeInTheDocument()
  })

  it('odjava poziva logout i vraća na prijavu', async () => {
    vi.mocked(login).mockResolvedValueOnce(session)
    const user = userEvent.setup()
    render(<App />)
    await fillLogin(user)

    await user.click(await screen.findByRole('button', { name: 'mock-odjava' }))

    expect(logout).toHaveBeenCalledOnce()
    expect(await screen.findByRole('heading', { name: 'Prijava' })).toBeInTheDocument()
  })

  it('prebacuje između prijave i registracije', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Registrirajte se.' }))
    expect(screen.getByText('Forma za registraciju')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'mock-natrag' }))
    expect(screen.getByRole('heading', { name: 'Prijava' })).toBeInTheDocument()
  })

  it('nakon registracije vraća na prijavu s predpopunjenim identifikatorom i porukom', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Registrirajte se.' }))

    await user.click(screen.getByRole('button', { name: 'mock-registrirano' }))

    expect(screen.getByText('Račun je kreiran. Sada se možete prijaviti.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email ili telefon')).toHaveValue('ana@example.com')
  })

  it('tijekom prijave gumb je onemogućen', async () => {
    let resolve!: (v: typeof session) => void
    vi.mocked(login).mockReturnValueOnce(new Promise((r) => (resolve = r)))
    const user = userEvent.setup()
    render(<App />)

    await fillLogin(user)

    expect(screen.getByRole('button', { name: 'Prijava…' })).toBeDisabled()
    resolve(session)
  })
})

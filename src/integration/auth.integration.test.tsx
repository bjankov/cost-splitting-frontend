// INTEGRACIJSKI test (Dev 1): registracija, prijava, odjava i obnova tokena kroz PRAVU aplikaciju.
// Nema nijednog vi.mock-a: App, Dashboard, RegisterForm i api.ts rade stvarni kod, a mreža je FakeBackend.
// api.ts čuva sesiju u modulu, pa se za svaki test učitava ispočetka (vi.resetModules).
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeBackend } from '../test/fakeBackend'

let backend: FakeBackend

async function renderApp() {
  vi.resetModules()
  const { default: App } = await import('../App')
  render(<App />)
  return userEvent.setup()
}

async function login(u: ReturnType<typeof userEvent.setup>, id: string, password: string) {
  await u.type(screen.getByLabelText('Email ili telefon'), id)
  await u.type(screen.getByLabelText('Lozinka'), password)
  await u.click(screen.getByRole('button', { name: 'Prijavi se' }))
}

beforeEach(() => {
  backend = new FakeBackend()
  vi.stubGlobal('fetch', backend.fetch)
})

describe('prijava i registracija (cijela aplikacija)', () => {
  it('registracija -> prijava -> dashboard -> odjava', async () => {
    const u = await renderApp()

    await u.click(screen.getByRole('button', { name: 'Registrirajte se.' }))
    await u.type(screen.getByLabelText('Ime i prezime'), 'Ana Anić')
    await u.type(screen.getByLabelText('Email'), 'ana@example.com')
    await u.type(screen.getByLabelText('Lozinka'), 'Lozinka123')
    await u.type(screen.getByLabelText('Ponovite lozinku'), 'Lozinka123')
    await u.click(screen.getByRole('button', { name: 'Registriraj se' }))

    expect(await screen.findByText('Račun je kreiran. Sada se možete prijaviti.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email ili telefon')).toHaveValue('ana@example.com')
    expect(backend.users).toHaveLength(1)

    await u.type(screen.getByLabelText('Lozinka'), 'Lozinka123')
    await u.click(screen.getByRole('button', { name: 'Prijavi se' }))
    expect(await screen.findByRole('heading', { name: 'Dobrodošli, Ana Anić' })).toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'Odjava' }))
    expect(await screen.findByRole('heading', { name: 'Prijava' })).toBeInTheDocument()
  })

  it('pogrešna lozinka prikazuje poruku backenda', async () => {
    backend.seedUser('Ana Anić', 'ana@example.com')
    const u = await renderApp()

    await login(u, 'ana@example.com', 'kriva-lozinka')

    expect(await screen.findByText('Neispravni podaci za prijavu.')).toBeInTheDocument()
  })

  it('registracija već postojećeg emaila prikazuje 409 poruku backenda', async () => {
    backend.seedUser('Ana Anić', 'ana@example.com')
    const u = await renderApp()
    await u.click(screen.getByRole('button', { name: 'Registrirajte se.' }))
    await u.type(screen.getByLabelText('Ime i prezime'), 'Druga Ana')
    await u.type(screen.getByLabelText('Email'), 'ana@example.com')
    await u.type(screen.getByLabelText('Lozinka'), 'Lozinka123')
    await u.type(screen.getByLabelText('Ponovite lozinku'), 'Lozinka123')

    await u.click(screen.getByRole('button', { name: 'Registriraj se' }))

    expect(await screen.findByText('Račun s ovim emailom već postoji.')).toBeInTheDocument()
  })

  it('istekao access token se tiho obnavlja refreshom i radnja uspijeva', async () => {
    backend.seedUser('Ana Anić', 'ana@example.com')
    const u = await renderApp()
    await login(u, 'ana@example.com', 'Lozinka123')
    await screen.findByRole('heading', { name: 'Dobrodošli, Ana Anić' })
    await screen.findByText('Još nemate grupa. Kreirajte prvu iznad.')

    backend.expireAccessTokens()
    await u.type(screen.getByLabelText('Nova grupa'), 'Put na more')
    await u.click(screen.getByRole('button', { name: 'Kreiraj' }))

    expect(await screen.findByRole('heading', { name: 'Put na more' })).toBeInTheDocument()
    expect(backend.refreshCalls).toBeGreaterThanOrEqual(1)
  })

  it('ako je i refresh token nevažeći, prikazuje se poruka o isteku sesije', async () => {
    backend.seedUser('Ana Anić', 'ana@example.com')
    const u = await renderApp()
    await login(u, 'ana@example.com', 'Lozinka123')
    await screen.findByText('Još nemate grupa. Kreirajte prvu iznad.')

    backend.expireAccessTokens()
    backend.users.length = 0 // korisnik više ne postoji pa refresh ne uspijeva
    await u.type(screen.getByLabelText('Nova grupa'), 'Put')
    await u.click(screen.getByRole('button', { name: 'Kreiraj' }))

    expect(await screen.findByText('Sesija je istekla. Prijavite se ponovno.')).toBeInTheDocument()
  })
})

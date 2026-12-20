// INTEGRACIJSKI test (Dev 2, 3, 4): cijeli korisnički put kroz PRAVU aplikaciju, bez ijednog vi.mock-a.
// Pokriva sve module: grupe, troškovi (skica -> potvrda -> podmirenje, kopija), salda, obavijesti i kalkulator.
// Mreža je FakeBackend (vidi src/test/fakeBackend.ts).
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeBackend } from '../test/fakeBackend'

let backend: FakeBackend
type U = ReturnType<typeof userEvent.setup>

async function renderApp() {
  vi.resetModules()
  const { default: App } = await import('../App')
  render(<App />)
  return userEvent.setup()
}

async function login(u: U, email: string) {
  // App nakon odjave zadržava prethodno upisani email, pa se polje prvo briše
  await u.clear(screen.getByLabelText('Email ili telefon'))
  await u.type(screen.getByLabelText('Email ili telefon'), email)
  await u.clear(screen.getByLabelText('Lozinka'))
  await u.type(screen.getByLabelText('Lozinka'), 'Lozinka123')
  await u.click(screen.getByRole('button', { name: 'Prijavi se' }))
  await screen.findByRole('heading', { name: /Dobrodošli/ })
}

async function logout(u: U) {
  await u.click(screen.getByRole('button', { name: 'Odjava' }))
  await screen.findByRole('heading', { name: 'Prijava' })
}

async function createGroupWithIvo(u: U) {
  await u.type(await screen.findByLabelText('Nova grupa'), 'Put na more')
  await u.click(screen.getByRole('button', { name: 'Kreiraj' }))
  await screen.findByRole('heading', { name: 'Put na more' })
  await u.type(screen.getByLabelText(/Dodaj člana/), 'ivo@example.com')
  await u.click(screen.getByRole('button', { name: 'Dodaj' }))
  await screen.findByText('Ana Anić, Ivo Ivić')
}

async function addDinner(u: U) {
  await u.click(screen.getByRole('button', { name: 'Novi trošak' }))
  await u.type(screen.getByLabelText('Opis'), 'Večera')
  await u.type(screen.getByLabelText('Naziv'), 'Pizza')
  await u.type(screen.getByLabelText('Kategorija (neobavezno)'), 'Hrana')
  await u.type(screen.getByLabelText('Iznos (EUR)'), '30,00')
  await u.click(screen.getByRole('button', { name: 'Dodaj stavku' }))
  await u.type(screen.getAllByLabelText('Naziv')[1], 'Pivo')
  await u.type(screen.getAllByLabelText('Iznos (EUR)')[1], '32,00')
  await u.click(screen.getByRole('button', { name: 'Spremi kao skicu' }))
  await screen.findByText('Skica')
}

beforeEach(() => {
  backend = new FakeBackend()
  backend.seedUser('Ana Anić', 'ana@example.com')
  backend.seedUser('Ivo Ivić', 'ivo@example.com')
  vi.stubGlobal('fetch', backend.fetch)
})

describe('korisnički put kroz cijelu aplikaciju', () => {
  it('grupa -> član -> trošak -> potvrda -> salda -> kopija -> podmirenje -> obavijesti drugog korisnika', async () => {
    const u = await renderApp()
    await login(u, 'ana@example.com')
    await createGroupWithIvo(u)

    // trošak sa stavkama: Composite stablo se vidi kao kategorija + stavke, ukupno 62,00
    await addDinner(u)
    expect(screen.getByText('Hrana')).toBeInTheDocument()
    expect(screen.getByText('Pizza')).toBeInTheDocument()
    expect(screen.getByText('Pivo')).toBeInTheDocument()
    expect(screen.getByText('62,00 EUR')).toBeInTheDocument()

    // potvrda: skica -> potvrđen, podjela 31,00 svakome i saldo "Ivo plaća Ani"
    await u.click(screen.getByRole('button', { name: 'Potvrdi' }))
    expect(await screen.findByText('Potvrđen')).toBeInTheDocument()
    expect(await screen.findByText('Ivo Ivić plaća Ana Anić')).toBeInTheDocument()
    expect(screen.getByText(/Ana Anić 31,00 EUR · Ivo Ivić 31,00 EUR/)).toBeInTheDocument()

    // kopija je nova skica
    await u.click(screen.getByRole('button', { name: 'Ponovi' }))
    expect(await screen.findByText('Večera (kopija)')).toBeInTheDocument()

    // podmirenje svega: salda se prazne
    await u.click(screen.getByRole('button', { name: 'Označi sve kao podmireno' }))
    expect(await screen.findByText('Nema nepodmirenih dugova.')).toBeInTheDocument()
    expect(screen.getByText('Podmiren')).toBeInTheDocument()

    // drugi korisnik vidi obavijesti o svemu što je Ana napravila; Ana sama nije dobila nijednu
    await logout(u)
    await login(u, 'ivo@example.com')
    await u.click(screen.getByRole('button', { name: 'Obavijesti' }))
    expect(await screen.findByText(/Ana Anić je dodao\/la trošak „Večera”/)).toBeInTheDocument()
    expect(screen.getByText(/potvrdio\/la trošak/)).toBeInTheDocument()
    expect(screen.getByText(/podmirio\/la trošak/)).toBeInTheDocument()

    const unread = screen.getAllByRole('button', { name: 'Pročitano' })
    await u.click(unread[0])
    expect(screen.getAllByRole('button', { name: 'Pročitano' })).toHaveLength(unread.length - 1)
    expect(backend.notifications.filter((n) => n.userId === backend.users[0].id)).toHaveLength(0)
  })

  it('član (ne vlasnik) vidi grupu i trošak, ali nema formu za dodavanje članova', async () => {
    const ana = backend.users[0]
    const ivo = backend.users[1]
    backend.groups.push({ id: 'g-x', name: 'Zajednička', ownerId: ana.id, memberIds: [ana.id, ivo.id] })
    const u = await renderApp()
    await login(u, 'ivo@example.com')

    await u.click(await screen.findByRole('button', { name: 'Otvori' }))

    expect(await screen.findByRole('heading', { name: 'Zajednička' })).toBeInTheDocument()
    expect(screen.queryByLabelText(/Dodaj člana/)).not.toBeInTheDocument()
  })

  it('dodavanje nepostojećeg korisnika prikazuje 404 poruku backenda', async () => {
    const u = await renderApp()
    await login(u, 'ana@example.com')
    await u.type(await screen.findByLabelText('Nova grupa'), 'Put')
    await u.click(screen.getByRole('button', { name: 'Kreiraj' }))
    await screen.findByRole('heading', { name: 'Put' })

    await u.type(screen.getByLabelText(/Dodaj člana/), 'nitko@example.com')
    await u.click(screen.getByRole('button', { name: 'Dodaj' }))

    expect(await screen.findByText('Korisnik s tim emailom nije registriran.')).toBeInTheDocument()
  })

  it('nedopušten prijelaz stanja (409) se prikazuje: trošak je u međuvremenu već potvrđen', async () => {
    const u = await renderApp()
    await login(u, 'ana@example.com')
    await createGroupWithIvo(u)
    await addDinner(u)

    backend.expenses[0].status = 'CONFIRMED' // netko drugi ga je potvrdio dok je ekran ostao star
    await u.click(screen.getByRole('button', { name: 'Potvrdi' }))

    expect(await screen.findByText('Trošak je već potvrđen.')).toBeInTheDocument()
  })

  it('kalkulator podjele: iznos se dijeli na sudionike, a preostali cent ide prvome', async () => {
    const u = await renderApp()
    await login(u, 'ana@example.com')

    await u.click(screen.getByRole('button', { name: 'Kalkulator podjele' }))
    await u.type(screen.getByLabelText('Ukupni iznos (EUR)'), '100')
    await u.click(screen.getByRole('button', { name: 'Dodaj osobu' }))
    await u.click(screen.getByRole('button', { name: 'Izračunaj' }))

    const rows = within(await screen.findByRole('table')).getAllByRole('row')
    expect(rows[1]).toHaveTextContent('33,34')
    expect(rows[2]).toHaveTextContent('33,33')
    expect(rows[3]).toHaveTextContent('33,33')
  })
})

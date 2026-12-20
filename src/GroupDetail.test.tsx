// UNIT test (Dev 3): GroupDetail. MOCKAJU se ./api (authed) i sva djeca (ExpenseCard, ExpenseForm, SettlementPanel):
// provjerava se samo orkestracija (učitavanje, prava vlasnika, otvaranje forme, osvježavanje nakon promjene).
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { authed } from './api'
import GroupDetail from './GroupDetail'
import { ANA, IVO, expense, group } from './test/fixtures'

vi.mock('./api', () => ({ authed: vi.fn() }))
vi.mock('./ExpenseCard', () => ({
  default: ({ expense, names, onChanged }: { expense: { description: string; payerId: string }; names: Map<string, string>; onChanged: () => void }) => (
    <div>
      trošak:{expense.description}|{names.get(expense.payerId)}
      <button onClick={onChanged}>mock-promjena</button>
    </div>
  ),
}))
vi.mock('./ExpenseForm', () => ({
  default: ({ onCreated, onCancel }: { onCreated: () => void; onCancel: () => void }) => (
    <div>
      mock-forma
      <button onClick={onCreated}>mock-spremi</button>
      <button onClick={onCancel}>mock-odustani</button>
    </div>
  ),
}))
vi.mock('./SettlementPanel', () => ({
  default: ({ version, onSettled }: { version: number; onSettled: () => void }) => (
    <div>
      mock-salda v{version}
      <button onClick={onSettled}>mock-podmiri</button>
    </div>
  ),
}))

function backend(expenses = [expense()]) {
  vi.mocked(authed).mockImplementation((async (method: string, path: string) => {
    if (method === 'GET' && path === '/api/groups/g-1') return group
    if (method === 'GET' && path === '/api/groups/g-1/expenses') return expenses
    return undefined
  }) as never)
}

function setup(currentUserId = ANA.userId, onBack = vi.fn()) {
  render(<GroupDetail groupId="g-1" currentUserId={currentUserId} onBack={onBack} />)
  return { onBack, u: userEvent.setup() }
}

describe('GroupDetail', () => {
  it('učitava grupu i troškove te prikazuje naziv, članove i trošak s imenom platitelja', async () => {
    backend()
    setup()

    expect(await screen.findByRole('heading', { name: 'Put na more' })).toBeInTheDocument()
    expect(screen.getByText('Ana Anić, Ivo Ivić')).toBeInTheDocument()
    expect(screen.getByText('trošak:Večera|Ana Anić')).toBeInTheDocument()
    expect(screen.getByText('mock-salda v0')).toBeInTheDocument()
  })

  it('tijekom učitavanja prikazuje poruku, a "Natrag" radi', async () => {
    vi.mocked(authed).mockReturnValue(new Promise(() => {})) // zahtjev nikad ne završi
    const { u, onBack } = setup()
    expect(screen.getByText('Učitavanje…')).toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'Natrag' }))

    expect(onBack).toHaveBeenCalledOnce()
  })

  it('greška učitavanja prikazuje poruku (Error i ne-Error)', async () => {
    vi.mocked(authed).mockRejectedValue(new Error('Niste član ove grupe.'))
    setup()
    expect(await screen.findByText('Niste član ove grupe.')).toBeInTheDocument()
  })

  it('ne-Error greška učitavanja daje zadanu poruku', async () => {
    vi.mocked(authed).mockRejectedValue('x')
    setup()
    expect(await screen.findByText('Učitavanje nije uspjelo.')).toBeInTheDocument()
  })

  it('bez troškova prikazuje poruku', async () => {
    backend([])
    setup()
    expect(await screen.findByText('Još nema troškova.')).toBeInTheDocument()
  })

  it('vlasnik vidi formu za dodavanje člana, ostali ne', async () => {
    backend()
    setup(IVO.userId)
    await screen.findByRole('heading', { name: 'Put na more' })
    expect(screen.queryByLabelText(/Dodaj člana/)).not.toBeInTheDocument()
  })

  it('vlasnik dodaje člana po emailu i popis se osvježava', async () => {
    backend()
    const { u } = setup()
    await u.type(await screen.findByLabelText(/Dodaj člana/), 'tea@example.com')

    await u.click(screen.getByRole('button', { name: 'Dodaj' }))

    expect(authed).toHaveBeenCalledWith('POST', '/api/groups/g-1/members', { email: 'tea@example.com' })
    await vi.waitFor(() => expect(vi.mocked(authed).mock.calls.filter((c) => c[1] === '/api/groups/g-1').length).toBe(2))
  })

  it('greška pri dodavanju člana prikazuje poruku (Error i ne-Error)', async () => {
    backend()
    const { u } = setup()
    await u.type(await screen.findByLabelText(/Dodaj člana/), 'x@y.hr')
    vi.mocked(authed).mockRejectedValueOnce(new Error('Korisnik s tim emailom nije registriran.'))
    await u.click(screen.getByRole('button', { name: 'Dodaj' }))
    expect(await screen.findByText('Korisnik s tim emailom nije registriran.')).toBeInTheDocument()

    vi.mocked(authed).mockRejectedValueOnce('x')
    await u.click(screen.getByRole('button', { name: 'Dodaj' }))
    expect(await screen.findByText('Član nije dodan.')).toBeInTheDocument()
  })

  it('"Novi trošak" otvara formu, "Odustani" je zatvara, a spremanje ponovno učitava i diže version', async () => {
    backend()
    const { u } = setup()
    await u.click(await screen.findByRole('button', { name: 'Novi trošak' }))
    expect(screen.getByText('mock-forma')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Novi trošak' })).not.toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'mock-odustani' }))
    expect(screen.queryByText('mock-forma')).not.toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'Novi trošak' }))
    await u.click(screen.getByRole('button', { name: 'mock-spremi' }))
    expect(await screen.findByText('mock-salda v1')).toBeInTheDocument()
    expect(screen.queryByText('mock-forma')).not.toBeInTheDocument()
  })

  it('promjena troška ili podmirenje osvježava podatke i diže version', async () => {
    backend()
    const { u } = setup()
    await u.click(await screen.findByRole('button', { name: 'mock-promjena' }))
    expect(await screen.findByText('mock-salda v1')).toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'mock-podmiri' }))
    expect(await screen.findByText('mock-salda v2')).toBeInTheDocument()
  })
})

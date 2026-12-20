// UNIT test (Dev 3): GroupsPanel. MOCKAJU se ./api (authed) i dijete GroupDetail.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { authed } from './api'
import GroupsPanel from './GroupsPanel'

vi.mock('./api', () => ({ authed: vi.fn() }))
vi.mock('./GroupDetail', () => ({
  default: ({ groupId, currentUserId, onBack }: { groupId: string; currentUserId: string; onBack: () => void }) => (
    <div>
      detalji:{groupId}:{currentUserId}
      <button onClick={onBack}>mock-natrag</button>
    </div>
  ),
}))

const groups = [{ id: 'g-1', name: 'Put na more' }]

describe('GroupsPanel', () => {
  it('prikazuje grupe korisnika', async () => {
    vi.mocked(authed).mockResolvedValueOnce(groups as never)
    render(<GroupsPanel currentUserId="u-1" />)

    expect(screen.getByText('Učitavanje…')).toBeInTheDocument()
    expect(await screen.findByText('Put na more')).toBeInTheDocument()
    expect(authed).toHaveBeenCalledWith('GET', '/api/groups')
  })

  it('bez grupa prikazuje poticaj za kreiranje', async () => {
    vi.mocked(authed).mockResolvedValueOnce([] as never)
    render(<GroupsPanel currentUserId="u-1" />)

    expect(await screen.findByText('Još nemate grupa. Kreirajte prvu iznad.')).toBeInTheDocument()
  })

  it('greška učitavanja prikazuje poruku (Error i ne-Error)', async () => {
    vi.mocked(authed).mockRejectedValueOnce(new Error('Niste prijavljeni.'))
    render(<GroupsPanel currentUserId="u-1" />)
    expect(await screen.findByText('Niste prijavljeni.')).toBeInTheDocument()
  })

  it('ne-Error greška učitavanja daje zadanu poruku', async () => {
    vi.mocked(authed).mockRejectedValueOnce(1)
    render(<GroupsPanel currentUserId="u-1" />)
    expect(await screen.findByText('Učitavanje nije uspjelo.')).toBeInTheDocument()
  })

  it('kreiranje grupe šalje naziv, osvježava popis i otvara detalje nove grupe', async () => {
    vi.mocked(authed)
      .mockResolvedValueOnce([] as never)
      .mockResolvedValueOnce({ id: 'g-9', name: 'Nova' } as never)
      .mockResolvedValueOnce([{ id: 'g-9', name: 'Nova' }] as never)
    const u = userEvent.setup()
    render(<GroupsPanel currentUserId="u-1" />)
    await screen.findByText(/Još nemate grupa/)

    await u.type(screen.getByLabelText('Nova grupa'), 'Nova')
    await u.click(screen.getByRole('button', { name: 'Kreiraj' }))

    expect(authed).toHaveBeenCalledWith('POST', '/api/groups', { name: 'Nova' })
    expect(await screen.findByText('detalji:g-9:u-1')).toBeInTheDocument()
  })

  it('greška pri kreiranju prikazuje poruku (Error i ne-Error)', async () => {
    vi.mocked(authed).mockResolvedValueOnce([] as never).mockRejectedValueOnce(new Error('Naziv je predug.'))
    const u = userEvent.setup()
    render(<GroupsPanel currentUserId="u-1" />)
    await screen.findByText(/Još nemate grupa/)
    await u.type(screen.getByLabelText('Nova grupa'), 'x')
    await u.click(screen.getByRole('button', { name: 'Kreiraj' }))
    expect(await screen.findByText('Naziv je predug.')).toBeInTheDocument()

    vi.mocked(authed).mockRejectedValueOnce('x')
    await u.click(screen.getByRole('button', { name: 'Kreiraj' }))
    expect(await screen.findByText('Grupa nije kreirana.')).toBeInTheDocument()
  })

  it('"Otvori" prikazuje detalje, a "Natrag" vraća na popis', async () => {
    vi.mocked(authed).mockResolvedValueOnce(groups as never)
    const u = userEvent.setup()
    render(<GroupsPanel currentUserId="u-1" />)

    await u.click(await screen.findByRole('button', { name: 'Otvori' }))
    expect(screen.getByText('detalji:g-1:u-1')).toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'mock-natrag' }))
    expect(screen.getByRole('heading', { name: 'Vaše grupe' })).toBeInTheDocument()
  })
})

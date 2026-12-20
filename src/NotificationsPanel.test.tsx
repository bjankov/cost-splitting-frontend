// UNIT test (Dev 4): NotificationsPanel. MOCKA SE ./api (authed).
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { authed } from './api'
import NotificationsPanel from './NotificationsPanel'

vi.mock('./api', () => ({ authed: vi.fn() }))

const items = [
  { id: 'n1', message: 'Ana je potvrdio/la trošak „Večera”.', read: false, createdAt: '2026-12-01T10:00:00Z' },
  { id: 'n2', message: 'Stara obavijest.', read: true, createdAt: '2026-11-30T10:00:00Z' },
]

describe('NotificationsPanel', () => {
  it('prikazuje učitavanje, pa obavijesti; nepročitana ima gumb, pročitana nema', async () => {
    vi.mocked(authed).mockResolvedValueOnce(items as never)
    render(<NotificationsPanel />)
    expect(screen.getByText('Učitavanje…')).toBeInTheDocument()

    expect(await screen.findByText(/potvrdio\/la trošak/)).toBeInTheDocument()
    expect(authed).toHaveBeenCalledWith('GET', '/api/notifications')
    expect(screen.getAllByRole('button', { name: 'Pročitano' })).toHaveLength(1)
    expect(screen.getByText('Stara obavijest.').closest('li')).toHaveClass('read')
  })

  it('prazan popis prikazuje poruku', async () => {
    vi.mocked(authed).mockResolvedValueOnce([] as never)
    render(<NotificationsPanel />)

    expect(await screen.findByText('Nema obavijesti.')).toBeInTheDocument()
  })

  it('greška učitavanja prikazuje poruku (Error i ne-Error)', async () => {
    vi.mocked(authed).mockRejectedValueOnce(new Error('Mreža nedostupna.'))
    render(<NotificationsPanel />)
    expect(await screen.findByText('Mreža nedostupna.')).toBeInTheDocument()
  })

  it('greška koja nije Error daje zadanu poruku', async () => {
    vi.mocked(authed).mockRejectedValueOnce('x')
    render(<NotificationsPanel />)
    expect(await screen.findByText('Učitavanje nije uspjelo.')).toBeInTheDocument()
  })

  it('"Pročitano" šalje zahtjev i označava obavijest bez ponovnog učitavanja', async () => {
    vi.mocked(authed).mockResolvedValueOnce(items as never).mockResolvedValueOnce(undefined as never)
    const u = userEvent.setup()
    render(<NotificationsPanel />)

    await u.click(await screen.findByRole('button', { name: 'Pročitano' }))

    expect(authed).toHaveBeenLastCalledWith('POST', '/api/notifications/n1/read')
    expect(screen.queryByRole('button', { name: 'Pročitano' })).not.toBeInTheDocument()
  })

  it('greška pri označavanju prikazuje poruku', async () => {
    vi.mocked(authed).mockResolvedValueOnce(items as never).mockRejectedValueOnce(new Error('Obavijest nije pronađena.'))
    const u = userEvent.setup()
    render(<NotificationsPanel />)

    await u.click(await screen.findByRole('button', { name: 'Pročitano' }))

    expect(await screen.findByText('Obavijest nije pronađena.')).toBeInTheDocument()
  })

  it('greška koja nije Error pri označavanju daje zadanu poruku', async () => {
    vi.mocked(authed).mockResolvedValueOnce(items as never).mockRejectedValueOnce('x')
    const u = userEvent.setup()
    render(<NotificationsPanel />)

    await u.click(await screen.findByRole('button', { name: 'Pročitano' }))

    expect(await screen.findByText('Oznaka nije uspjela.')).toBeInTheDocument()
  })

  it('"Osvježi" ponovno dohvaća popis', async () => {
    vi.mocked(authed).mockResolvedValueOnce([] as never).mockResolvedValueOnce(items as never)
    const u = userEvent.setup()
    render(<NotificationsPanel />)
    await screen.findByText('Nema obavijesti.')

    await u.click(screen.getByRole('button', { name: 'Osvježi' }))

    expect(await screen.findByText('Stara obavijest.')).toBeInTheDocument()
  })
})

// UNIT test (Dev 1): Dashboard. MOCKAJU se sva tri panela (GroupsPanel, SplitCalculator, NotificationsPanel),
// pa se provjerava samo navigacija po karticama i odjava.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import Dashboard from './Dashboard'

vi.mock('./GroupsPanel', () => ({ default: ({ currentUserId }: { currentUserId: string }) => <div>panel-grupe:{currentUserId}</div> }))
vi.mock('./SplitCalculator', () => ({ default: () => <div>panel-kalkulator</div> }))
vi.mock('./NotificationsPanel', () => ({ default: () => <div>panel-obavijesti</div> }))

const user = { id: 'u-1', email: 'ana@example.com', phone: null, fullName: 'Ana Anić' }

describe('Dashboard', () => {
  it('prikazuje pozdrav i panel grupa kao zadani, uz ID korisnika', () => {
    render(<Dashboard user={user} onLogout={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Dobrodošli, Ana Anić' })).toBeInTheDocument()
    expect(screen.getByText('panel-grupe:u-1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Grupe' })).toHaveAttribute('aria-current', 'page')
  })

  it('prebacuje panele klikom na kartice', async () => {
    const u = userEvent.setup()
    render(<Dashboard user={user} onLogout={vi.fn()} />)

    await u.click(screen.getByRole('button', { name: 'Kalkulator podjele' }))
    expect(screen.getByText('panel-kalkulator')).toBeInTheDocument()
    expect(screen.queryByText('panel-grupe:u-1')).not.toBeInTheDocument()

    await u.click(screen.getByRole('button', { name: 'Obavijesti' }))
    expect(screen.getByText('panel-obavijesti')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Obavijesti' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Grupe' })).not.toHaveAttribute('aria-current')
  })

  it('gumb Odjava poziva onLogout', async () => {
    const onLogout = vi.fn()
    render(<Dashboard user={user} onLogout={onLogout} />)

    await userEvent.setup().click(screen.getByRole('button', { name: 'Odjava' }))

    expect(onLogout).toHaveBeenCalledOnce()
  })
})

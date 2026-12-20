// UNIT test (Dev 4): SettlementPanel. MOCKA SE ./api (authed); komponenta prikazuje izvještaj Facade-a.
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { authed } from './api'
import SettlementPanel from './SettlementPanel'
import { report } from './test/fixtures'

vi.mock('./api', () => ({ authed: vi.fn() }))

describe('SettlementPanel', () => {
  it('prikazuje salda (pozitivno/negativno/nula) i predložene uplate', async () => {
    vi.mocked(authed).mockResolvedValueOnce({
      ...report,
      balances: [...report.balances, { userId: 'u-tea', fullName: 'Tea', netCents: 0 }],
    } as never)
    render(<SettlementPanel groupId="g-1" version={0} onSettled={vi.fn()} />)

    expect(await screen.findByText('Ana Anić')).toBeInTheDocument()
    expect(authed).toHaveBeenCalledWith('GET', '/api/groups/g-1/settlement')
    const table = within(screen.getByRole('table'))
    const cell = (name: string) => table.getByText(name).nextElementSibling
    expect(cell('Ana Anić')).toHaveClass('plus')
    expect(cell('Ivo Ivić')).toHaveClass('minus')
    expect(cell('Tea')).not.toHaveClass('plus')
    expect(cell('Tea')).not.toHaveClass('minus')
    expect(screen.getByText('Ivo Ivić plaća Ana Anić')).toBeInTheDocument()
  })

  it('bez uplata prikazuje poruku i nema gumba za podmirenje', async () => {
    vi.mocked(authed).mockResolvedValueOnce({ balances: [], transfers: [], confirmedTotalCents: 0 } as never)
    render(<SettlementPanel groupId="g-1" version={0} onSettled={vi.fn()} />)

    expect(await screen.findByText('Nema nepodmirenih dugova.')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('greška učitavanja prikazuje poruku (Error i ne-Error)', async () => {
    vi.mocked(authed).mockRejectedValueOnce(new Error('Niste član ove grupe.'))
    render(<SettlementPanel groupId="g-1" version={0} onSettled={vi.fn()} />)
    expect(await screen.findByText('Niste član ove grupe.')).toBeInTheDocument()
  })

  it('ne-Error greška učitavanja daje zadanu poruku', async () => {
    vi.mocked(authed).mockRejectedValueOnce('x')
    render(<SettlementPanel groupId="g-1" version={0} onSettled={vi.fn()} />)
    expect(await screen.findByText('Salda nisu učitana.')).toBeInTheDocument()
  })

  it('"Označi sve kao podmireno" šalje zahtjev i javlja roditelju', async () => {
    vi.mocked(authed).mockResolvedValueOnce(report as never).mockResolvedValueOnce({ settled: 1 } as never)
    const onSettled = vi.fn().mockResolvedValue(undefined)
    const u = userEvent.setup()
    render(<SettlementPanel groupId="g-1" version={0} onSettled={onSettled} />)

    await u.click(await screen.findByRole('button', { name: 'Označi sve kao podmireno' }))

    expect(authed).toHaveBeenLastCalledWith('POST', '/api/groups/g-1/settlement/settle-all')
    expect(onSettled).toHaveBeenCalledOnce()
  })

  it('greška pri podmirenju prikazuje poruku (Error i ne-Error)', async () => {
    vi.mocked(authed).mockResolvedValueOnce(report as never).mockRejectedValueOnce(new Error('Neispravno stanje.'))
    const u = userEvent.setup()
    render(<SettlementPanel groupId="g-1" version={0} onSettled={vi.fn()} />)
    await u.click(await screen.findByRole('button', { name: 'Označi sve kao podmireno' }))
    expect(await screen.findByText('Neispravno stanje.')).toBeInTheDocument()

    vi.mocked(authed).mockRejectedValueOnce('x')
    await u.click(screen.getByRole('button', { name: 'Označi sve kao podmireno' }))
    expect(await screen.findByText('Podmirenje nije uspjelo.')).toBeInTheDocument()
  })

  it('promjena "version" ponovno dohvaća salda', async () => {
    vi.mocked(authed).mockResolvedValue(report as never)
    const { rerender } = render(<SettlementPanel groupId="g-1" version={0} onSettled={vi.fn()} />)
    await screen.findByText('Ana Anić')

    rerender(<SettlementPanel groupId="g-1" version={1} onSettled={vi.fn()} />)

    await vi.waitFor(() => expect(authed).toHaveBeenCalledTimes(2))
  })
})

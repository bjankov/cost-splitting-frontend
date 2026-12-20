// UNIT test (Dev 3): ExpenseCard. MOCKA SE ./api (authed). Provjerava se: rekurzivno crtanje Composite stabla,
// gumbi po statusu (State) i pozivi prema backendu.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { authed } from './api'
import ExpenseCard from './ExpenseCard'
import { ANA, IVO, expense } from './test/fixtures'

vi.mock('./api', () => ({ authed: vi.fn() }))

const names = new Map([[ANA.userId, ANA.fullName], [IVO.userId, IVO.fullName]])

function setup(e = expense()) {
  const onChanged = vi.fn().mockResolvedValue(undefined)
  render(<ExpenseCard expense={e} names={names} onChanged={onChanged} />)
  return { onChanged, u: userEvent.setup() }
}

describe('ExpenseCard', () => {
  it('prikazuje opis, platitelja, status i cijelo stablo računa (kategorije i stavke)', () => {
    setup()

    expect(screen.getByText('Večera')).toBeInTheDocument()
    expect(screen.getByText(/platio\/la: Ana Anić/)).toBeInTheDocument()
    expect(screen.getByText('Skica')).toBeInTheDocument()
    for (const label of ['Račun', 'Hrana', 'Pizza', 'Tjestenina', 'Pivo']) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
    expect(screen.getByText('Pizza').closest('li')).toHaveClass('bill-leaf')
    expect(screen.getByText('Hrana').closest('li')).toHaveClass('bill-node')
    expect(screen.getByText('62,00 EUR')).toBeInTheDocument()
  })

  it('skica nudi "Potvrdi" i "Ponovi", ali ne "Podmiri"', () => {
    setup(expense({ status: 'DRAFT' }))

    expect(screen.getByRole('button', { name: 'Potvrdi' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Podmiri' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ponovi' })).toBeInTheDocument()
  })

  it('potvrđen trošak nudi "Podmiri" i prikazuje podjelu s imenima (nepoznat = ?)', () => {
    setup(expense({
      status: 'CONFIRMED',
      shares: [{ participantId: ANA.userId, amountCents: 3100 }, { participantId: 'u-nepoznat', amountCents: 3100 }],
    }))

    expect(screen.getByText('Potvrđen')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Podmiri' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Potvrdi' })).not.toBeInTheDocument()
    expect(screen.getByText(/Ana Anić 31,00 EUR · \? 31,00 EUR/)).toBeInTheDocument()
  })

  it('podmiren trošak ima samo "Ponovi"', () => {
    setup(expense({ status: 'SETTLED' }))

    expect(screen.getByText('Podmiren')).toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })

  it('nepoznat platitelj se prikazuje kao "?"', () => {
    setup(expense({ payerId: 'nitko' }))
    expect(screen.getByText(/platio\/la: \?/)).toBeInTheDocument()
  })

  it.each([
    ['Potvrdi', 'DRAFT', '/api/expenses/e-1/confirm'],
    ['Podmiri', 'CONFIRMED', '/api/expenses/e-1/settle'],
    ['Ponovi', 'DRAFT', '/api/expenses/e-1/duplicate'],
  ] as const)('"%s" šalje POST na pravi URL i osvježava roditelja', async (label, status, url) => {
    vi.mocked(authed).mockResolvedValueOnce(undefined as never)
    const { u, onChanged } = setup(expense({ status }))

    await u.click(screen.getByRole('button', { name: label }))

    expect(authed).toHaveBeenCalledWith('POST', url)
    expect(onChanged).toHaveBeenCalledOnce()
  })

  it('greška poslužitelja (npr. 409 nedopušten prijelaz) prikazuje se korisniku', async () => {
    vi.mocked(authed).mockRejectedValueOnce(new Error('Trošak je već potvrđen.'))
    const { u, onChanged } = setup()

    await u.click(screen.getByRole('button', { name: 'Potvrdi' }))

    expect(await screen.findByText('Trošak je već potvrđen.')).toBeInTheDocument()
    expect(onChanged).not.toHaveBeenCalled()
  })

  it('greška koja nije Error daje zadanu poruku', async () => {
    vi.mocked(authed).mockRejectedValueOnce('x')
    const { u } = setup()

    await u.click(screen.getByRole('button', { name: 'Potvrdi' }))

    expect(await screen.findByText('Radnja nije uspjela.')).toBeInTheDocument()
  })

  it('tijekom zahtjeva gumbi su onemogućeni', async () => {
    let resolve!: () => void
    vi.mocked(authed).mockReturnValueOnce(new Promise<never>((r) => (resolve = r as never)))
    const { u } = setup()

    await u.click(screen.getByRole('button', { name: 'Potvrdi' }))

    expect(screen.getByRole('button', { name: 'Potvrdi' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Ponovi' })).toBeDisabled()
    resolve()
  })
})

// UNIT test (Dev 2): SplitCalculator. MOCKA SE ./api (authed): backend se ne zove, a test provjerava
// što komponenta ŠALJE (payload po načinu podjele) i kako prikazuje ODGOVOR.
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { authed } from './api'
import SplitCalculator from './SplitCalculator'

vi.mock('./api', () => ({ authed: vi.fn() }))

type Body = { totalCents: number; mode: string; participants: { id: string; value: number }[] }

// Lažni poslužitelj: svakome vrati 100 centi više od unesene vrijednosti, da se vidi spajanje po ID-u.
function echoShares() {
  vi.mocked(authed).mockImplementation(async (_m: string, _p: string, body?: unknown) =>
    (body as Body).participants.map((p, i) => ({ participantId: p.id, amountCents: 1000 + i * 100 })) as never,
  )
}

const lastBody = () => vi.mocked(authed).mock.calls.at(-1)![2] as Body

async function fillTotal(u: ReturnType<typeof userEvent.setup>, value: string) {
  await u.type(screen.getByLabelText('Ukupni iznos (EUR)'), value)
}

describe('SplitCalculator', () => {
  it('EQUAL: šalje iznos u centima i vrijednosti 0, a rezultat prikazuje po imenu', async () => {
    echoShares()
    const u = userEvent.setup()
    render(<SplitCalculator />)
    await fillTotal(u, '21,00')

    await u.click(screen.getByRole('button', { name: 'Izračunaj' }))

    expect(authed).toHaveBeenCalledWith('POST', '/api/split/calculate', expect.anything())
    expect(lastBody().totalCents).toBe(2100)
    expect(lastBody().mode).toBe('EQUAL')
    expect(lastBody().participants.map((p) => p.value)).toEqual([0, 0])
    const rows = within(await screen.findByRole('table')).getAllByRole('row')
    expect(rows[1]).toHaveTextContent('Osoba 1')
    expect(rows[1]).toHaveTextContent('10,00')
    expect(rows[2]).toHaveTextContent('11,00')
  })

  it('neispravan ukupni iznos daje poruku i ne zove poslužitelj', async () => {
    const u = userEvent.setup()
    render(<SplitCalculator />)
    await fillTotal(u, 'abc')

    await u.click(screen.getByRole('button', { name: 'Izračunaj' }))

    expect(screen.getByText('Unesite ispravan ukupni iznos.')).toBeInTheDocument()
    expect(authed).not.toHaveBeenCalled()
  })

  it('RATIO: prikazuje polja "Težina" i šalje težine kao brojeve', async () => {
    echoShares()
    const u = userEvent.setup()
    render(<SplitCalculator />)
    await fillTotal(u, '10')
    await u.selectOptions(screen.getByLabelText('Način podjele'), 'RATIO')
    const weights = screen.getAllByLabelText('Težina')
    await u.type(weights[0], '1')
    await u.type(weights[1], 'x') // nenumeričko = 0

    await u.click(screen.getByRole('button', { name: 'Izračunaj' }))

    expect(lastBody().mode).toBe('RATIO')
    expect(lastBody().participants.map((p) => p.value)).toEqual([1, 0])
    expect(screen.getByText(/težine/)).toBeInTheDocument()
  })

  it('EXACT: iznose pretvara u cente, a neispravan iznos u 0', async () => {
    echoShares()
    const u = userEvent.setup()
    render(<SplitCalculator />)
    await fillTotal(u, '10')
    await u.selectOptions(screen.getByLabelText('Način podjele'), 'EXACT')
    const amounts = screen.getAllByLabelText('Iznos (EUR)')
    await u.type(amounts[0], '4,50')

    await u.click(screen.getByRole('button', { name: 'Izračunaj' }))

    expect(lastBody().participants.map((p) => p.value)).toEqual([450, 0])
    expect(screen.getByText(/točan iznos/)).toBeInTheDocument()
  })

  it('dodaje i uklanja sudionike; zadnjeg nije moguće ukloniti', async () => {
    const u = userEvent.setup()
    render(<SplitCalculator />)

    await u.click(screen.getByRole('button', { name: 'Dodaj osobu' }))
    expect(screen.getAllByLabelText('Ime')).toHaveLength(3)
    expect(screen.getAllByLabelText('Ime')[2]).toHaveValue('Osoba 3')

    await u.click(screen.getByRole('button', { name: 'Ukloni sudionika 1' }))
    await u.click(screen.getByRole('button', { name: 'Ukloni sudionika 1' }))
    expect(screen.getAllByLabelText('Ime')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Ukloni sudionika 1' })).toBeDisabled()
  })

  it('uređuje ime, a prazno ime u rezultatu prikazuje "(bez imena)"', async () => {
    echoShares()
    const u = userEvent.setup()
    render(<SplitCalculator />)
    await fillTotal(u, '10')
    await u.clear(screen.getAllByLabelText('Ime')[0])

    await u.click(screen.getByRole('button', { name: 'Izračunaj' }))

    expect(await screen.findByText('(bez imena)')).toBeInTheDocument()
  })

  it('prikazuje grešku poslužitelja (Error i ne-Error)', async () => {
    const u = userEvent.setup()
    render(<SplitCalculator />)
    await fillTotal(u, '10')

    vi.mocked(authed).mockRejectedValueOnce(new Error('Zbroj ne odgovara.'))
    await u.click(screen.getByRole('button', { name: 'Izračunaj' }))
    expect(await screen.findByText('Zbroj ne odgovara.')).toBeInTheDocument()

    vi.mocked(authed).mockRejectedValueOnce('nešto')
    await u.click(screen.getByRole('button', { name: 'Izračunaj' }))
    expect(await screen.findByText('Izračun nije uspio.')).toBeInTheDocument()
  })

  it('sudionik kojeg nema u odgovoru dobiva iznos 0,00', async () => {
    vi.mocked(authed).mockResolvedValueOnce([] as never)
    const u = userEvent.setup()
    render(<SplitCalculator />)
    await fillTotal(u, '10')

    await u.click(screen.getByRole('button', { name: 'Izračunaj' }))

    expect(await screen.findAllByText('0,00 EUR')).toHaveLength(2)
  })
})

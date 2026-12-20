// UNIT test (Dev 3): ExpenseForm. MOCKA SE ./api (authed). Provjerava se što se ŠALJE za svaki način podjele
// i validacija prije slanja.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { authed } from './api'
import ExpenseForm from './ExpenseForm'
import { ANA, IVO, group } from './test/fixtures'

vi.mock('./api', () => ({ authed: vi.fn() }))

function setup() {
  const onCreated = vi.fn().mockResolvedValue(undefined)
  const onCancel = vi.fn()
  render(<ExpenseForm groupId="g-1" members={group.members} onCreated={onCreated} onCancel={onCancel} />)
  return { onCreated, onCancel, u: userEvent.setup() }
}

type Payload = {
  description: string
  splitMode: string
  items: { name: string; category: string; amountCents: number }[]
  participants: { userId: string; value: number }[]
}
const payload = () => vi.mocked(authed).mock.calls.at(-1)![2] as Payload

async function fillBasic(u: ReturnType<typeof userEvent.setup>) {
  await u.type(screen.getByLabelText('Opis'), 'Večera')
  await u.type(screen.getByLabelText('Naziv'), 'Pizza')
  await u.type(screen.getByLabelText('Iznos (EUR)'), '30,00')
}

describe('ExpenseForm', () => {
  it('EQUAL: šalje stavke u centima i sve članove s vrijednošću 0, pa javlja roditelju', async () => {
    vi.mocked(authed).mockResolvedValueOnce(undefined as never)
    const { u, onCreated } = setup()
    await fillBasic(u)
    await u.type(screen.getByLabelText('Kategorija (neobavezno)'), 'Hrana')

    await u.click(screen.getByRole('button', { name: 'Spremi kao skicu' }))

    expect(authed).toHaveBeenCalledWith('POST', '/api/groups/g-1/expenses', expect.anything())
    expect(payload()).toEqual({
      description: 'Večera',
      splitMode: 'EQUAL',
      items: [{ name: 'Pizza', category: 'Hrana', amountCents: 3000 }],
      participants: [{ userId: ANA.userId, value: 0 }, { userId: IVO.userId, value: 0 }],
    })
    expect(onCreated).toHaveBeenCalledOnce()
  })

  it('neispravan iznos stavke daje poruku s nazivom i ne šalje', async () => {
    const { u } = setup()
    await u.type(screen.getByLabelText('Opis'), 'x')
    await u.type(screen.getByLabelText('Naziv'), 'Pizza')
    await u.type(screen.getByLabelText('Iznos (EUR)'), 'abc')

    await u.click(screen.getByRole('button', { name: 'Spremi kao skicu' }))

    expect(screen.getByText('Neispravan iznos stavke "Pizza".')).toBeInTheDocument()
    expect(authed).not.toHaveBeenCalled()
  })

  it('bez označenog sudionika daje poruku', async () => {
    const { u } = setup()
    await fillBasic(u)
    await u.click(screen.getByRole('checkbox', { name: ANA.fullName }))
    await u.click(screen.getByRole('checkbox', { name: IVO.fullName }))

    await u.click(screen.getByRole('button', { name: 'Spremi kao skicu' }))

    expect(screen.getByText('Odaberite barem jednog sudionika.')).toBeInTheDocument()
    expect(authed).not.toHaveBeenCalled()
  })

  it('ponovno označavanje sudionika vraća ga u podjelu', async () => {
    vi.mocked(authed).mockResolvedValueOnce(undefined as never)
    const { u } = setup()
    await fillBasic(u)
    await u.click(screen.getByRole('checkbox', { name: IVO.fullName }))
    await u.click(screen.getByRole('checkbox', { name: IVO.fullName }))

    await u.click(screen.getByRole('button', { name: 'Spremi kao skicu' }))

    expect(payload().participants).toHaveLength(2)
  })

  it('RATIO: prikazuje polja za težine i šalje ih kao brojeve (nenumeričko = 0)', async () => {
    vi.mocked(authed).mockResolvedValueOnce(undefined as never)
    const { u } = setup()
    await fillBasic(u)
    await u.selectOptions(screen.getByLabelText('Način podjele'), 'RATIO')
    await u.type(screen.getByLabelText('Težina za Ana Anić'), '2')
    await u.type(screen.getByLabelText('Težina za Ivo Ivić'), 'x')

    await u.click(screen.getByRole('button', { name: 'Spremi kao skicu' }))

    expect(payload().splitMode).toBe('RATIO')
    expect(payload().participants.map((p) => p.value)).toEqual([2, 0])
  })

  it('EXACT: pretvara iznose u cente', async () => {
    vi.mocked(authed).mockResolvedValueOnce(undefined as never)
    const { u } = setup()
    await fillBasic(u)
    await u.selectOptions(screen.getByLabelText('Način podjele'), 'EXACT')
    await u.type(screen.getByLabelText('Iznos za Ana Anić'), '10,50')

    await u.click(screen.getByRole('button', { name: 'Spremi kao skicu' }))

    expect(payload().participants.map((p) => p.value)).toEqual([1050, 0])
  })

  it('dodaje i uklanja stavke; zadnju nije moguće ukloniti', async () => {
    const { u } = setup()

    await u.click(screen.getByRole('button', { name: 'Dodaj stavku' }))
    expect(screen.getAllByLabelText('Naziv')).toHaveLength(2)

    await u.click(screen.getAllByRole('button', { name: 'Ukloni' })[0])
    expect(screen.getAllByLabelText('Naziv')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Ukloni' })).toBeDisabled()
  })

  it('greška poslužitelja prikazuje poruku, a roditelj nije obaviješten (Error i ne-Error)', async () => {
    vi.mocked(authed).mockRejectedValueOnce(new Error('Zbroj ne odgovara.'))
    const { u, onCreated } = setup()
    await fillBasic(u)
    await u.click(screen.getByRole('button', { name: 'Spremi kao skicu' }))
    expect(await screen.findByText('Zbroj ne odgovara.')).toBeInTheDocument()

    vi.mocked(authed).mockRejectedValueOnce('x')
    await u.click(screen.getByRole('button', { name: 'Spremi kao skicu' }))
    expect(await screen.findByText('Trošak nije spremljen.')).toBeInTheDocument()
    expect(onCreated).not.toHaveBeenCalled()
  })

  it('tijekom spremanja gumb prikazuje "Spremanje…" i onemogućen je', async () => {
    let resolve!: () => void
    vi.mocked(authed).mockReturnValueOnce(new Promise<never>((r) => (resolve = r as never)))
    const { u } = setup()
    await fillBasic(u)

    await u.click(screen.getByRole('button', { name: 'Spremi kao skicu' }))

    expect(screen.getByRole('button', { name: 'Spremanje…' })).toBeDisabled()
    resolve()
  })

  it('"Odustani" poziva onCancel', async () => {
    const { u, onCancel } = setup()

    await u.click(screen.getByRole('button', { name: 'Odustani' }))

    expect(onCancel).toHaveBeenCalledOnce()
  })
})

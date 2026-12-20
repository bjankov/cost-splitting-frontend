// UNIT test (Dev 1): RegisterForm. MOCKA SE modul ./api (sloj prema poslužitelju), pa test provjerava
// samo ponašanje obrasca: validaciju, stanje učitavanja i pozive prema roditelju.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { register } from './api'
import RegisterForm from './RegisterForm'

vi.mock('./api', () => ({ register: vi.fn() }))

function setup() {
  const onRegistered = vi.fn()
  const onShowLogin = vi.fn()
  render(<RegisterForm onRegistered={onRegistered} onShowLogin={onShowLogin} />)
  return { onRegistered, onShowLogin, user: userEvent.setup() }
}

async function fillRequired(user: ReturnType<typeof userEvent.setup>, repeat = 'tajna12345') {
  await user.type(screen.getByLabelText('Ime i prezime'), 'Ana Anić')
  await user.type(screen.getByLabelText('Lozinka'), 'tajna12345')
  await user.type(screen.getByLabelText('Ponovite lozinku'), repeat)
}

describe('RegisterForm', () => {
  it('traži email ili telefon', async () => {
    const { user } = setup()
    await fillRequired(user)

    await user.click(screen.getByRole('button', { name: 'Registriraj se' }))

    expect(screen.getByText('Unesite email ili broj telefona.')).toBeInTheDocument()
    expect(register).not.toHaveBeenCalled()
  })

  it('javlja da se lozinke ne podudaraju', async () => {
    const { user } = setup()
    await user.type(screen.getByLabelText('Email'), 'ana@example.com')
    await fillRequired(user, 'druga-lozinka')

    await user.click(screen.getByRole('button', { name: 'Registriraj se' }))

    expect(screen.getByText('Lozinke se ne podudaraju.')).toBeInTheDocument()
    expect(register).not.toHaveBeenCalled()
  })

  it('šalje podatke s obrezanim emailom i null telefonom, pa javlja roditelju identifikator', async () => {
    vi.mocked(register).mockResolvedValueOnce({ id: '1', email: 'ana@example.com', phone: null, fullName: 'Ana Anić' })
    const { user, onRegistered } = setup()
    await user.type(screen.getByLabelText('Email'), '  ana@example.com  ')
    await fillRequired(user)

    await user.click(screen.getByRole('button', { name: 'Registriraj se' }))

    expect(register).toHaveBeenCalledWith({
      fullName: 'Ana Anić',
      email: 'ana@example.com',
      phone: null,
      password: 'tajna12345',
    })
    expect(onRegistered).toHaveBeenCalledWith('ana@example.com')
  })

  it('registracija samo telefonom javlja telefon kao identifikator', async () => {
    vi.mocked(register).mockResolvedValueOnce({ id: '1', email: null, phone: '+385912345678', fullName: 'Ana' })
    const { user, onRegistered } = setup()
    await user.type(screen.getByLabelText('Telefon'), '+385912345678')
    await fillRequired(user)

    await user.click(screen.getByRole('button', { name: 'Registriraj se' }))

    expect(register).toHaveBeenCalledWith(expect.objectContaining({ email: null, phone: '+385912345678' }))
    expect(onRegistered).toHaveBeenCalledWith('+385912345678')
  })

  it('prikazuje poruku greške poslužitelja i ne javlja roditelju', async () => {
    vi.mocked(register).mockRejectedValueOnce(new Error('Račun s ovim emailom već postoji.'))
    const { user, onRegistered } = setup()
    await user.type(screen.getByLabelText('Email'), 'ana@example.com')
    await fillRequired(user)

    await user.click(screen.getByRole('button', { name: 'Registriraj se' }))

    expect(await screen.findByText('Račun s ovim emailom već postoji.')).toBeInTheDocument()
    expect(onRegistered).not.toHaveBeenCalled()
  })

  it('za grešku koja nije Error prikazuje zadanu poruku', async () => {
    vi.mocked(register).mockRejectedValueOnce('nešto')
    const { user } = setup()
    await user.type(screen.getByLabelText('Email'), 'ana@example.com')
    await fillRequired(user)

    await user.click(screen.getByRole('button', { name: 'Registriraj se' }))

    expect(await screen.findByText('Registracija nije uspjela.')).toBeInTheDocument()
  })

  it('tijekom slanja onemogućuje gumb i mijenja tekst', async () => {
    let resolve!: (v: never) => void
    vi.mocked(register).mockReturnValueOnce(new Promise((r) => (resolve = r as never)))
    const { user } = setup()
    await user.type(screen.getByLabelText('Email'), 'ana@example.com')
    await fillRequired(user)

    await user.click(screen.getByRole('button', { name: 'Registriraj se' }))

    expect(screen.getByRole('button', { name: 'Registracija…' })).toBeDisabled()
    resolve(undefined as never)
  })

  it('link "Prijavite se." poziva onShowLogin', async () => {
    const { user, onShowLogin } = setup()

    await user.click(screen.getByRole('button', { name: 'Prijavite se.' }))

    expect(onShowLogin).toHaveBeenCalledOnce()
  })
})

// UNIT test (Dev 1): api.ts u izolaciji. Jedino što se mocka je globalni fetch (granica prema mreži);
// modul ima stanje (sesiju), pa se za svaki test učitava ISPOČETKA (vi.resetModules + dinamički import).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const user = { id: 'u1', email: 'ana@example.com', phone: null, fullName: 'Ana' }
const session = (suffix = '1') => ({
  accessToken: `access-${suffix}`,
  refreshToken: `refresh-${suffix}`,
  tokenType: 'Bearer',
  expiresIn: 900,
  user,
})

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

let fetchMock: ReturnType<typeof vi.fn>

async function loadApi() {
  vi.resetModules()
  return import('./api')
}

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

describe('login / register', () => {
  it('login ssprema sesiju i šalje JSON na /api/auth/login', async () => {
    const api = await loadApi()
    fetchMock.mockResolvedValueOnce(json(session()))

    const result = await api.login('ana@example.com', 'tajna123')

    expect(result.accessToken).toBe('access-1')
    expect(api.getSession()).toEqual(session())
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/auth/login')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({ identifier: 'ana@example.com', password: 'tajna123' })
  })

  it('neuspjela prijava baca grešku s porukom poslužitelja', async () => {
    const api = await loadApi()
    fetchMock.mockResolvedValueOnce(json({ code: 'INVALID_CREDENTIALS', message: 'Neispravni podaci za prijavu.' }, 401))

    await expect(api.login('x', 'y')).rejects.toThrow('Neispravni podaci za prijavu.')
    expect(api.getSession()).toBeNull()
  })

  it('poruke po poljima se spajaju u jednu', async () => {
    const api = await loadApi()
    fetchMock.mockResolvedValueOnce(json({ code: 'VALIDATION', message: 'x', fieldErrors: { a: 'Prvo.', b: 'Drugo.' } }, 422))

    await expect(api.login('x', 'y')).rejects.toThrow('Prvo. Drugo.')
  })

  it('odgovor koji nije JSON daje generičku poruku sa statusom', async () => {
    const api = await loadApi()
    fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 500 }))

    await expect(api.login('x', 'y')).rejects.toThrow('Greška 500')
  })

  it('JSON bez poruke daje generičku poruku sa statusom', async () => {
    const api = await loadApi()
    fetchMock.mockResolvedValueOnce(json({ code: 'X' }, 503))

    await expect(api.login('x', 'y')).rejects.toThrow('Greška 503')
  })

  it('register vraća kreiranog korisnika', async () => {
    const api = await loadApi()
    fetchMock.mockResolvedValueOnce(json(user, 201))

    const created = await api.register({ fullName: 'Ana', email: 'ana@example.com', phone: null, password: 'tajna123' })

    expect(created).toEqual(user)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/auth/register')
  })
})

describe('authed', () => {
  it('bez sesije baca grešku i ne zove mrežu', async () => {
    const api = await loadApi()

    await expect(api.authed('GET', '/api/groups')).rejects.toThrow('Niste prijavljeni.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('GET šalje Bearer token bez Content-Type i vraća JSON', async () => {
    const api = await loadApi()
    fetchMock.mockResolvedValueOnce(json(session())).mockResolvedValueOnce(json([{ id: 'g' }]))
    await api.login('a', 'b')

    const result = await api.authed('GET', '/api/groups')

    expect(result).toEqual([{ id: 'g' }])
    const init = fetchMock.mock.calls[1][1]
    expect(init.headers.Authorization).toBe('Bearer access-1')
    expect(init.headers['Content-Type']).toBeUndefined()
    expect(init.body).toBeUndefined()
  })

  it('POST s tijelom šalje Content-Type i JSON', async () => {
    const api = await loadApi()
    fetchMock.mockResolvedValueOnce(json(session())).mockResolvedValueOnce(json({ id: 'g' }, 201))
    await api.login('a', 'b')

    await api.authed('POST', '/api/groups', { name: 'Put' })

    const init = fetchMock.mock.calls[1][1]
    expect(init.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(init.body)).toEqual({ name: 'Put' })
  })

  it('204 vraća undefined', async () => {
    const api = await loadApi()
    fetchMock.mockResolvedValueOnce(json(session())).mockResolvedValueOnce(new Response(null, { status: 204 }))
    await api.login('a', 'b')

    await expect(api.authed('POST', '/api/x')).resolves.toBeUndefined()
  })

  it('greška poslužitelja (npr. 403) baca poruku', async () => {
    const api = await loadApi()
    fetchMock.mockResolvedValueOnce(json(session())).mockResolvedValueOnce(json({ code: 'NOT_A_MEMBER', message: 'Niste član ove grupe.' }, 403))
    await api.login('a', 'b')

    await expect(api.authed('GET', '/api/groups/1')).rejects.toThrow('Niste član ove grupe.')
  })

  it('na 401 jednom osvježi token i ponovi zahtjev s novim tokenom', async () => {
    const api = await loadApi()
    fetchMock
      .mockResolvedValueOnce(json(session('1')))
      .mockResolvedValueOnce(json({ message: 'istekao' }, 401))
      .mockResolvedValueOnce(json(session('2')))
      .mockResolvedValueOnce(json([{ id: 'g' }]))
    await api.login('a', 'b')

    const result = await api.authed('GET', '/api/groups')

    expect(result).toEqual([{ id: 'g' }])
    expect(fetchMock.mock.calls[2][0]).toBe('/api/auth/refresh')
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ refreshToken: 'refresh-1' })
    expect(fetchMock.mock.calls[3][1].headers.Authorization).toBe('Bearer access-2')
    expect(api.getSession()?.refreshToken).toBe('refresh-2')
  })

  it('ako osvježavanje ne uspije, sesija se briše i javlja se istek sesije', async () => {
    const api = await loadApi()
    fetchMock
      .mockResolvedValueOnce(json(session()))
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(json({ message: 'nevažeći' }, 401))
    await api.login('a', 'b')

    await expect(api.authed('GET', '/api/groups')).rejects.toThrow('Sesija je istekla. Prijavite se ponovno.')
    expect(api.getSession()).toBeNull()
  })

  it('istodobni 401 odgovori dijele JEDAN refresh (refresh tokeni se rotiraju)', async () => {
    const api = await loadApi()
    let refreshCalls = 0
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (url === '/api/auth/login') return json(session('1'))
      if (url === '/api/auth/refresh') {
        refreshCalls++
        return json(session('2'))
      }
      const auth = (init.headers as Record<string, string>).Authorization
      return auth === 'Bearer access-2' ? json({ ok: true }) : json({}, 401)
    })
    await api.login('a', 'b')

    const [a, b] = await Promise.all([api.authed('GET', '/api/a'), api.authed('GET', '/api/b')])

    expect(a).toEqual({ ok: true })
    expect(b).toEqual({ ok: true })
    expect(refreshCalls).toBe(1)
  })
})

describe('logout', () => {
  it('šalje zadnji refresh token i briše sesiju', async () => {
    const api = await loadApi()
    fetchMock.mockResolvedValueOnce(json(session())).mockResolvedValueOnce(new Response(null, { status: 204 }))
    await api.login('a', 'b')

    await api.logout()

    expect(api.getSession()).toBeNull()
    expect(fetchMock.mock.calls[1][0]).toBe('/api/auth/logout')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ refreshToken: 'refresh-1' })
  })

  it('bez sesije ne zove mrežu', async () => {
    const api = await loadApi()

    await api.logout()

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('greška mreže pri odjavi se guta, a sesija je ipak obrisana', async () => {
    const api = await loadApi()
    fetchMock.mockResolvedValueOnce(json(session())).mockRejectedValueOnce(new Error('offline'))
    await api.login('a', 'b')

    await expect(api.logout()).resolves.toBeUndefined()
    expect(api.getSession()).toBeNull()
  })
})

// IZMJENA POSTOJEĆE DATOTEKE (Developer 1 - Auth): zamijeni cijeli sadržaj.
//
// Što je novo:
//  1. Sesija (access + refresh token) čuva se OVDJE, a ne samo u React stanju, pa svi pozivi
//     znaju koji token poslati bez prosljeđivanja kroz sve komponente.
//  2. authed(): zahtjev s "Authorization: Bearer ...". Ako backend odgovori 401 (access token
//     je istekao, vrijedi ~15 min), JEDNOM pokuša /api/auth/refresh i ponovi zahtjev.
//     Refresh tokeni se rotiraju, pa se istodobni refreshi dijele jednim Promiseom
//     (refreshing); inače bi drugi poziv poslao već iskorišten token i odjavio korisnika.
//  3. Postojeći exporti (login, register, logout, tipovi) ostaju s istim potpisima.

export type User = {
  id: string
  email: string | null
  phone: string | null
  fullName: string
}

export type AuthResponse = {
  accessToken: string
  refreshToken: string
  tokenType: string
  expiresIn: number
  user: User
}

type ErrorResponse = {
  code: string
  message: string
  fieldErrors?: Record<string, string>
}

let session: AuthResponse | null = null
let refreshing: Promise<AuthResponse | null> | null = null

export const getSession = () => session

async function toError(res: Response): Promise<Error> {
  const err = (await res.json().catch(() => null)) as ErrorResponse | null
  const fieldMsg = err?.fieldErrors ? Object.values(err.fieldErrors).join(' ') : ''
  return new Error(fieldMsg || err?.message || `Greška ${res.status}`)
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw await toError(res)
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T)
}

function refreshSession(): Promise<AuthResponse | null> {
  if (!session) return Promise.resolve(null)
  refreshing ??= post<AuthResponse>('/api/auth/refresh', { refreshToken: session.refreshToken })
    .then((next) => {
      session = next
      return next
    })
    .catch(() => {
      session = null
      return null
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

async function send(method: string, path: string, body: unknown, token: string): Promise<Response> {
  return fetch(path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/** Zahtjev prijavljenog korisnika uz automatski refresh pri 401. */
export async function authed<T>(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown): Promise<T> {
  if (!session) throw new Error('Niste prijavljeni.')
  let res = await send(method, path, body, session.accessToken)
  if (res.status === 401) {
    const renewed = await refreshSession()
    if (!renewed) throw new Error('Sesija je istekla. Prijavite se ponovno.')
    res = await send(method, path, body, renewed.accessToken)
  }
  if (!res.ok) throw await toError(res)
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T)
}

export async function login(identifier: string, password: string): Promise<AuthResponse> {
  session = await post<AuthResponse>('/api/auth/login', { identifier, password })
  return session
}

export type RegisterData = {
  fullName: string
  email: string | null
  phone: string | null
  password: string
}

export const register = (data: RegisterData) => post<User>('/api/auth/register', data)

/** Odjava koristi ZADNJI (možda rotirani) refresh token iz modula, ne onaj iz React stanja. */
export async function logout(): Promise<void> {
  const token = session?.refreshToken
  session = null
  if (token) await post<void>('/api/auth/logout', { refreshToken: token }).catch(() => {})
}

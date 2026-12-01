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

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as ErrorResponse | null
    const fieldMsg = err?.fieldErrors ? Object.values(err.fieldErrors).join(' ') : ''
    throw new Error(fieldMsg || err?.message || `Greška ${res.status}`)
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T)
}

export const login = (identifier: string, password: string) =>
  post<AuthResponse>('/api/auth/login', { identifier, password })

export type RegisterData = {
  fullName: string
  email: string | null
  phone: string | null
  password: string
}

export const register = (data: RegisterData) =>
  post<User>('/api/auth/register', data)

export const logout = (refreshToken: string) =>
  post<void>('/api/auth/logout', { refreshToken })

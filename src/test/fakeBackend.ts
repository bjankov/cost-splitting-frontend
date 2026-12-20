// Simulacija backend API-ja u memoriji za INTEGRACIJSKE testove frontenda (Dev 1 održava).
//
// Zašto ovo nije "mock ostalih dijelova aplikacije": u integracijskim testovima se iscrtava PRAVA aplikacija
// (App -> Dashboard -> paneli -> api.ts, bez ijednog vi.mock), a zamijenjena je samo MREŽA, jer pravi backend
// (Spring Boot + PostgreSQL) nije dio frontend projekta. Pravi backend ima vlastite integracijske testove
// (Testcontainers). Ova klasa implementira iste rute i iste oblike JSON-a kao backend, uključujući 401 za
// istekao token, 403/404/409 greške i poruke.
import type { Expense } from '../types'

type User = { id: string; fullName: string; email: string | null; phone: string | null; password: string }
type Group = { id: string; name: string; ownerId: string; memberIds: string[] }
type Notification = { id: string; userId: string; message: string; read: boolean; createdAt: string }

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const noContent = () => new Response(null, { status: 204 })
const error = (status: number, code: string, message: string) => json({ code, message }, status)

const eur = (cents: number) => `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')} EUR`

export class FakeBackend {
  users: User[] = []
  groups: Group[] = []
  expenses: Expense[] = []
  notifications: Notification[] = []
  private accessTokens = new Map<string, string>()
  private refreshTokens = new Map<string, string>()
  private seq = 0
  refreshCalls = 0

  private id(prefix: string) {
    return `${prefix}-${++this.seq}`
  }

  /** Dodaje korisnika izravno (preskače UI registraciju). */
  seedUser(fullName: string, email: string, password = 'Lozinka123'): User {
    const user = { id: this.id('u'), fullName, email, phone: null, password }
    this.users.push(user)
    return user
  }

  /** Simulira istek access tokena (refresh tokeni i dalje vrijede). */
  expireAccessTokens() {
    this.accessTokens.clear()
  }

  private issue(user: User) {
    const accessToken = this.id('access')
    const refreshToken = this.id('refresh')
    this.accessTokens.set(accessToken, user.id)
    this.refreshTokens.set(refreshToken, user.id)
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      user: { id: user.id, email: user.email, phone: user.phone, fullName: user.fullName },
    }
  }

  private notify(group: Group, actorId: string, verb: string, e: Expense) {
    const actor = this.users.find((u) => u.id === actorId)!
    for (const memberId of group.memberIds.filter((m) => m !== actorId)) {
      this.notifications.push({
        id: this.id('n'),
        userId: memberId,
        message: `${actor.fullName} je ${verb} trošak „${e.description}” (${eur(e.totalCents)}).`,
        read: false,
        createdAt: new Date().toISOString(),
      })
    }
  }

  private equalShares(e: Expense, memberIds: string[]) {
    const base = Math.floor(e.totalCents / memberIds.length)
    const rest = e.totalCents - base * memberIds.length
    return memberIds.map((id, i) => ({ participantId: id, amountCents: base + (i < rest ? 1 : 0) }))
  }

  private buildBill(items: { name: string; category?: string | null; amountCents: number }[]) {
    const leaf = (i: { name: string; amountCents: number }) => ({ name: i.name, totalCents: i.amountCents, leaf: true, children: [] })
    const children: Expense['bill'][] = []
    const categories = new Map<string, Expense['bill']>()
    for (const item of items) {
      if (!item.category) {
        children.push(leaf(item))
      } else {
        let node = categories.get(item.category)
        if (!node) {
          node = { name: item.category, totalCents: 0, leaf: false, children: [] }
          categories.set(item.category, node)
          children.push(node)
        }
        node.children.push(leaf(item))
        node.totalCents += item.amountCents
      }
    }
    return { name: 'Račun', totalCents: items.reduce((s, i) => s + i.amountCents, 0), leaf: false, children }
  }

  private memberView(group: Group) {
    return group.memberIds.map((id) => {
      const u = this.users.find((x) => x.id === id)!
      return { userId: u.id, fullName: u.fullName, email: u.email }
    })
  }

  private settlement(group: Group) {
    const net = new Map(group.memberIds.map((id) => [id, 0]))
    const confirmed = this.expenses.filter((e) => e.groupId === group.id && e.status === 'CONFIRMED')
    for (const e of confirmed) {
      net.set(e.payerId, (net.get(e.payerId) ?? 0) + e.totalCents)
      for (const s of e.shares) net.set(s.participantId, (net.get(s.participantId) ?? 0) - s.amountCents)
    }
    const name = (id: string) => this.users.find((u) => u.id === id)!.fullName
    const creditors = [...net].filter(([, v]) => v > 0).map(([id, v]) => ({ id, v })).sort((a, b) => b.v - a.v)
    const debtors = [...net].filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v })).sort((a, b) => b.v - a.v)
    const transfers = []
    while (creditors.length && debtors.length) {
      const c = creditors[0]
      const d = debtors[0]
      const pay = Math.min(c.v, d.v)
      transfers.push({ fromUserId: d.id, fromName: name(d.id), toUserId: c.id, toName: name(c.id), amountCents: pay })
      c.v -= pay
      d.v -= pay
      if (c.v === 0) creditors.shift()
      if (d.v === 0) debtors.shift()
    }
    return {
      balances: group.memberIds.map((id) => ({ userId: id, fullName: name(id), netCents: net.get(id) ?? 0 })),
      transfers,
      confirmedTotalCents: confirmed.reduce((s, e) => s + e.totalCents, 0),
    }
  }

  /** Zamjena za globalni fetch. */
  fetch = async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    const path = String(input)
    const method = (init.method ?? 'GET').toUpperCase()
    const body = init.body ? JSON.parse(String(init.body)) : undefined
    const headers = (init.headers ?? {}) as Record<string, string>

    // ----- javne rute -----
    if (method === 'POST' && path === '/api/auth/register') {
      if (!body.email && !body.phone) return error(400, 'CONTACT_REQUIRED', 'Unesite email ili broj telefona.')
      if (body.email && this.users.some((u) => u.email === body.email)) {
        return error(409, 'EMAIL_TAKEN', 'Račun s ovim emailom već postoji.')
      }
      const user = { id: this.id('u'), fullName: body.fullName, email: body.email, phone: body.phone, password: body.password }
      this.users.push(user)
      return json({ id: user.id, email: user.email, phone: user.phone, fullName: user.fullName }, 201)
    }
    if (method === 'POST' && path === '/api/auth/login') {
      const user = this.users.find((u) => (u.email === body.identifier || u.phone === body.identifier) && u.password === body.password)
      return user ? json(this.issue(user)) : error(401, 'INVALID_CREDENTIALS', 'Neispravni podaci za prijavu.')
    }
    if (method === 'POST' && path === '/api/auth/refresh') {
      this.refreshCalls++
      const userId = this.refreshTokens.get(body.refreshToken)
      this.refreshTokens.delete(body.refreshToken) // rotacija: refresh token vrijedi jednom
      const user = this.users.find((u) => u.id === userId)
      return user ? json(this.issue(user)) : error(401, 'INVALID_CREDENTIALS', 'Neispravni podaci za prijavu.')
    }
    if (method === 'POST' && path === '/api/auth/logout') {
      this.refreshTokens.delete(body.refreshToken)
      return noContent()
    }

    // ----- zaštićene rute -----
    const userId = this.accessTokens.get((headers.Authorization ?? '').replace('Bearer ', ''))
    if (!userId) return error(401, 'UNAUTHORIZED', 'Niste prijavljeni.')
    const me = this.users.find((u) => u.id === userId)!
    const notMember = () => error(403, 'NOT_A_MEMBER', 'Niste član ove grupe.')
    const groupOf = (id: string) => this.groups.find((g) => g.id === id && g.memberIds.includes(userId))
    let m: RegExpMatchArray | null

    if (path === '/api/groups' && method === 'GET') {
      return json(this.groups.filter((g) => g.memberIds.includes(userId)).map((g) => ({ id: g.id, name: g.name })))
    }
    if (path === '/api/groups' && method === 'POST') {
      const g = { id: this.id('g'), name: body.name, ownerId: userId, memberIds: [userId] }
      this.groups.push(g)
      return json({ id: g.id, name: g.name }, 201)
    }
    if ((m = path.match(/^\/api\/groups\/([^/]+)$/)) && method === 'GET') {
      const g = groupOf(m[1])
      return g ? json({ id: g.id, name: g.name, ownerId: g.ownerId, members: this.memberView(g) }) : notMember()
    }
    if ((m = path.match(/^\/api\/groups\/([^/]+)\/members$/)) && method === 'POST') {
      const g = groupOf(m[1])
      if (!g) return notMember()
      if (g.ownerId !== userId) return error(403, 'NOT_GROUP_OWNER', 'Samo vlasnik grupe dodaje članove.')
      const user = this.users.find((u) => u.email === body.email)
      if (!user) return error(404, 'USER_NOT_FOUND', 'Korisnik s tim emailom nije registriran.')
      if (!g.memberIds.includes(user.id)) g.memberIds.push(user.id)
      return noContent()
    }
    if ((m = path.match(/^\/api\/groups\/([^/]+)\/expenses$/))) {
      const g = groupOf(m[1])
      if (!g) return notMember()
      if (method === 'GET') return json(this.expenses.filter((e) => e.groupId === g.id))
      const e: Expense = {
        id: this.id('e'), groupId: g.id, payerId: userId, description: body.description, splitMode: body.splitMode,
        status: 'DRAFT', totalCents: body.items.reduce((s: number, i: { amountCents: number }) => s + i.amountCents, 0),
        bill: this.buildBill(body.items), shares: [],
      }
      this.expenses.push(e)
      this.notify(g, userId, 'dodao/la', e)
      return json(e, 201)
    }
    if ((m = path.match(/^\/api\/expenses\/([^/]+)\/(confirm|settle|duplicate)$/)) && method === 'POST') {
      const e = this.expenses.find((x) => x.id === m![1])
      const g = e && groupOf(e.groupId)
      if (!e || !g) return e ? notMember() : error(404, 'EXPENSE_NOT_FOUND', 'Trošak nije pronađen.')
      if (m[2] === 'duplicate') {
        const copy: Expense = { ...structuredClone(e), id: this.id('e'), status: 'DRAFT', shares: [], description: `${e.description} (kopija)` }
        this.expenses.push(copy)
        return json(copy, 201)
      }
      if (m[2] === 'confirm') {
        if (e.status !== 'DRAFT') return error(409, 'INVALID_EXPENSE_STATE', 'Trošak je već potvrđen.')
        e.shares = this.equalShares(e, g.memberIds)
        e.status = 'CONFIRMED'
        this.notify(g, userId, 'potvrdio/la', e)
        return json(e)
      }
      if (e.status !== 'CONFIRMED') return error(409, 'INVALID_EXPENSE_STATE', 'Trošak se može podmiriti tek nakon potvrde.')
      e.status = 'SETTLED'
      this.notify(g, userId, 'podmirio/la', e)
      return json(e)
    }
    if ((m = path.match(/^\/api\/groups\/([^/]+)\/settlement(\/settle-all)?$/))) {
      const g = groupOf(m[1])
      if (!g) return notMember()
      if (!m[2]) return json(this.settlement(g))
      const confirmed = this.expenses.filter((e) => e.groupId === g.id && e.status === 'CONFIRMED')
      // kao SettlementFacade.settleAll: svaki potvrđeni trošak postaje podmiren i objavljuje se događaj SETTLED
      for (const e of confirmed) {
        e.status = 'SETTLED'
        this.notify(g, userId, 'podmirio/la', e)
      }
      return json({ settled: confirmed.length })
    }
    if (path === '/api/notifications' && method === 'GET') {
      return json(this.notifications.filter((n) => n.userId === userId).map(({ id, message, read, createdAt }) => ({ id, message, read, createdAt })))
    }
    if ((m = path.match(/^\/api\/notifications\/([^/]+)\/read$/)) && method === 'POST') {
      const n = this.notifications.find((x) => x.id === m![1] && x.userId === me.id)
      if (!n) return error(404, 'NOTIFICATION_NOT_FOUND', 'Obavijest nije pronađena.')
      n.read = true
      return noContent()
    }
    if (path === '/api/split/calculate' && method === 'POST') {
      const n = body.participants.length
      const base = Math.floor(body.totalCents / n)
      const rest = body.totalCents - base * n
      return json(body.participants.map((p: { id: string }, i: number) => ({ participantId: p.id, amountCents: base + (i < rest ? 1 : 0) })))
    }
    return error(404, 'NOT_FOUND', `Nepoznata ruta ${method} ${path}`)
  }
}

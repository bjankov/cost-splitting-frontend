// Tipovi koji zrcale JSON odgovore backenda (moduli: grupe/troškovi - Dev 3, salda/obavijesti - Dev 4,
// podjela - Dev 2). Držimo ih na jednom mjestu da se promjena API-ja ispravlja samo ovdje.

export type SplitMode = 'EQUAL' | 'RATIO' | 'EXACT'
export type ExpenseStatus = 'DRAFT' | 'CONFIRMED' | 'SETTLED'

export type GroupSummary = { id: string; name: string }

export type GroupMember = { userId: string; fullName: string; email: string | null }

export type GroupDetails = { id: string; name: string; ownerId: string; members: GroupMember[] }

export type Share = { participantId: string; amountCents: number }

// Rekurzivni oblik Composite stabla računa (račun -> kategorija -> stavka); vidi BillComponent na backendu.
export type BillNode = { name: string; totalCents: number; leaf: boolean; children: BillNode[] }

export type Expense = {
  id: string
  groupId: string
  payerId: string
  description: string
  splitMode: SplitMode
  status: ExpenseStatus
  totalCents: number
  bill: BillNode
  shares: Share[]
}

export type MemberBalance = { userId: string; fullName: string; netCents: number }

export type TransferView = {
  fromUserId: string
  fromName: string
  toUserId: string
  toName: string
  amountCents: number
}

export type SettlementReport = {
  balances: MemberBalance[]
  transfers: TransferView[]
  confirmedTotalCents: number
}

export type AppNotification = { id: string; message: string; read: boolean; createdAt: string }

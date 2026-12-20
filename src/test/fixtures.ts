// Zajednički testni podaci (Dev 1 održava; koriste ih testovi svih modula).
import type { Expense, GroupDetails, SettlementReport } from '../types'

export const ANA = { userId: 'u-ana', fullName: 'Ana Anić', email: 'ana@example.com' }
export const IVO = { userId: 'u-ivo', fullName: 'Ivo Ivić', email: 'ivo@example.com' }

export const group: GroupDetails = {
  id: 'g-1',
  name: 'Put na more',
  ownerId: ANA.userId,
  members: [ANA, IVO],
}

export function expense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: 'e-1',
    groupId: group.id,
    payerId: ANA.userId,
    description: 'Večera',
    splitMode: 'EQUAL',
    status: 'DRAFT',
    totalCents: 6200,
    bill: {
      name: 'Račun',
      totalCents: 6200,
      leaf: false,
      children: [
        {
          name: 'Hrana',
          totalCents: 5000,
          leaf: false,
          children: [
            { name: 'Pizza', totalCents: 3000, leaf: true, children: [] },
            { name: 'Tjestenina', totalCents: 2000, leaf: true, children: [] },
          ],
        },
        { name: 'Pivo', totalCents: 1200, leaf: true, children: [] },
      ],
    },
    shares: [],
    ...overrides,
  }
}

export const report: SettlementReport = {
  balances: [
    { userId: ANA.userId, fullName: ANA.fullName, netCents: 3100 },
    { userId: IVO.userId, fullName: IVO.fullName, netCents: -3100 },
  ],
  transfers: [
    { fromUserId: IVO.userId, fromName: IVO.fullName, toUserId: ANA.userId, toName: ANA.fullName, amountCents: 3100 },
  ],
  confirmedTotalCents: 6200,
}

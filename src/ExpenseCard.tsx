// Prikaz jednog troška (Developer 3 - Troškovi/UI).
//  - BillTree je REKURZIVAN: isti kod crta kategoriju i stavku (Composite obrazac na backendu).
//  - Gumbi ovise o statusu (State obrazac): skica -> "Potvrdi", potvrđen -> "Podmiri";
//    "Ponovi" (Prototype) postoji uvijek. Backend ionako provjerava dopuštene prijelaze (409),
//    UI samo ne nudi nedopuštene radnje.
import { useState } from 'react'
import { authed } from './api'
import { formatCents } from './money'
import type { BillNode, Expense, ExpenseStatus } from './types'

const STATUS_LABEL: Record<ExpenseStatus, string> = {
  DRAFT: 'Skica',
  CONFIRMED: 'Potvrđen',
  SETTLED: 'Podmiren',
}

function BillTree({ node, depth = 0 }: { node: BillNode; depth?: number }) {
  return (
    <>
      <li className={node.leaf ? 'bill-leaf' : 'bill-node'} style={{ paddingLeft: depth * 16 }}>
        <span>{node.name}</span>
        <span className="num">{formatCents(node.totalCents)}</span>
      </li>
      {node.children.map((c, i) => (
        <BillTree key={`${c.name}-${i}`} node={c} depth={depth + 1} />
      ))}
    </>
  )
}

type Props = { expense: Expense; names: Map<string, string>; onChanged: () => Promise<void> }

export default function ExpenseCard({ expense, names, onChanged }: Props) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(path: string) {
    setError('')
    setBusy(true)
    try {
      await authed('POST', path)
      await onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Radnja nije uspjela.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="expense">
      <header className="split-head">
        <div>
          <strong>{expense.description}</strong>
          <small> · platio/la: {names.get(expense.payerId) ?? '?'}</small>
        </div>
        <span className={`badge ${expense.status.toLowerCase()}`}>{STATUS_LABEL[expense.status]}</span>
      </header>

      <ul className="bill">
        <BillTree node={expense.bill} />
      </ul>

      {expense.shares.length > 0 && (
        <p className="hint">
          Podjela:{' '}
          {expense.shares.map((s) => `${names.get(s.participantId) ?? '?'} ${formatCents(s.amountCents)}`).join(' · ')}
        </p>
      )}

      <div className="actions">
        {expense.status === 'DRAFT' && (
          <button type="button" disabled={busy} onClick={() => void run(`/api/expenses/${expense.id}/confirm`)}>
            Potvrdi
          </button>
        )}
        {expense.status === 'CONFIRMED' && (
          <button type="button" disabled={busy} onClick={() => void run(`/api/expenses/${expense.id}/settle`)}>
            Podmiri
          </button>
        )}
        <button type="button" className="secondary" disabled={busy} onClick={() => void run(`/api/expenses/${expense.id}/duplicate`)}>
          Ponovi
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </article>
  )
}

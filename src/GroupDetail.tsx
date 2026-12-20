// Jedna grupa (Developer 3 - Troškovi/UI): članovi, dodavanje člana (samo vlasnik), troškovi
// i salda (SettlementPanel, Developer 4). Akcije nad troškom (potvrdi / podmiri / ponovi) mapiraju
// se na State i Prototype obrasce na backendu; koje su gumbe vidljive ovisi o statusu troška.
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { authed } from './api'
import ExpenseCard from './ExpenseCard'
import ExpenseForm from './ExpenseForm'
import SettlementPanel from './SettlementPanel'
import type { Expense, GroupDetails } from './types'

type Props = { groupId: string; currentUserId: string; onBack: () => void }

export default function GroupDetail({ groupId, currentUserId, onBack }: Props) {
  const [group, setGroup] = useState<GroupDetails | null>(null)
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [email, setEmail] = useState('')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  // Povećava se nakon svake promjene troška da SettlementPanel ponovno dohvati salda.
  const [version, setVersion] = useState(0)

  const load = useCallback(async () => {
    try {
      const [g, e] = await Promise.all([
        authed<GroupDetails>('GET', `/api/groups/${groupId}`),
        authed<Expense[]>('GET', `/api/groups/${groupId}/expenses`),
      ])
      setGroup(g)
      setExpenses(e)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Učitavanje nije uspjelo.')
    }
  }, [groupId])

  useEffect(() => {
    void load()
  }, [load])

  async function changed() {
    await load()
    setVersion((v) => v + 1)
  }

  async function handleAddMember(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await authed<void>('POST', `/api/groups/${groupId}/members`, { email })
      setEmail('')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Član nije dodan.')
    }
  }

  if (!group) {
    return (
      <div>
        <button type="button" className="secondary small" onClick={onBack}>Natrag</button>
        {error ? <p className="error">{error}</p> : <p className="hint">Učitavanje…</p>}
      </div>
    )
  }

  const names = new Map(group.members.map((m) => [m.userId, m.fullName]))
  const isOwner = group.ownerId === currentUserId

  return (
    <div>
      <div className="split-head">
        <h2>{group.name}</h2>
        <button type="button" className="secondary small" onClick={onBack}>Natrag</button>
      </div>
      {error && <p className="error">{error}</p>}

      <h3>Članovi</h3>
      <p>{group.members.map((m) => m.fullName).join(', ')}</p>
      {isOwner && (
        <form className="row" onSubmit={handleAddMember}>
          <label>
            Dodaj člana (email registriranog korisnika)
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <button type="submit">Dodaj</button>
        </form>
      )}

      <SettlementPanel groupId={groupId} version={version} onSettled={changed} />

      <div className="split-head">
        <h3>Troškovi</h3>
        {!adding && <button type="button" onClick={() => setAdding(true)}>Novi trošak</button>}
      </div>
      {adding && (
        <ExpenseForm
          groupId={groupId}
          members={group.members}
          onCancel={() => setAdding(false)}
          onCreated={async () => {
            setAdding(false)
            await changed()
          }}
        />
      )}
      {expenses.length === 0 && <p className="hint">Još nema troškova.</p>}
      {expenses.map((e) => (
        <ExpenseCard key={e.id} expense={e} names={names} onChanged={changed} />
      ))}
    </div>
  )
}

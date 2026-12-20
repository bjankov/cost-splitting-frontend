// Popis grupa i stvaranje nove (Developer 3 - Grupe/UI). Klik na grupu otvara GroupDetail.
// Podaci: GET /api/groups, POST /api/groups.
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { authed } from './api'
import GroupDetail from './GroupDetail'
import type { GroupSummary } from './types'

export default function GroupsPanel({ currentUserId }: { currentUserId: string }) {
  const [groups, setGroups] = useState<GroupSummary[] | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setGroups(await authed<GroupSummary[]>('GET', '/api/groups'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Učitavanje nije uspjelo.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const created = await authed<GroupSummary>('POST', '/api/groups', { name })
      setName('')
      await load()
      setSelected(created.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Grupa nije kreirana.')
    }
  }

  if (selected) {
    return <GroupDetail groupId={selected} currentUserId={currentUserId} onBack={() => setSelected(null)} />
  }

  return (
    <div>
      <h2>Vaše grupe</h2>
      <form className="row" onSubmit={handleCreate}>
        <label>
          Nova grupa
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required />
        </label>
        <button type="submit">Kreiraj</button>
      </form>
      {error && <p className="error">{error}</p>}
      {groups === null && !error && <p className="hint">Učitavanje…</p>}
      {groups?.length === 0 && <p className="hint">Još nemate grupa. Kreirajte prvu iznad.</p>}
      <ul className="list">
        {groups?.map((g) => (
          <li key={g.id} className="item">
            <span>{g.name}</span>
            <button type="button" className="secondary small" onClick={() => setSelected(g.id)}>Otvori</button>
          </li>
        ))}
      </ul>
    </div>
  )
}

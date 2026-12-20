// Obrazac za novi trošak (Developer 3 - Troškovi/UI). Šalje POST /api/groups/{id}/expenses.
// Stavke s istom "kategorijom" backend slaže u Composite stablo (račun -> kategorija -> stavka).
// Sudionici: kod EQUAL se označe koga se dijeli (prazno = svi); kod RATIO/EXACT za svakoga
// unesemo težinu odnosno iznos. Pogrešne unose (npr. EXACT zbroj) backend odbija već pri izradi
// skice, a poruku prikazujemo ovdje.
import { useState, type FormEvent } from 'react'
import { authed } from './api'
import { parseEuroToCents } from './money'
import type { GroupMember, SplitMode } from './types'

type ItemRow = { key: string; name: string; category: string; amount: string }

const newItem = (): ItemRow => ({ key: crypto.randomUUID(), name: '', category: '', amount: '' })

type Props = { groupId: string; members: GroupMember[]; onCreated: () => Promise<void>; onCancel: () => void }

export default function ExpenseForm({ groupId, members, onCreated, onCancel }: Props) {
  const [description, setDescription] = useState('')
  const [mode, setMode] = useState<SplitMode>('EQUAL')
  const [items, setItems] = useState<ItemRow[]>([newItem()])
  const [included, setIncluded] = useState<Set<string>>(() => new Set(members.map((m) => m.userId)))
  const [values, setValues] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const setItem = (key: string, patch: Partial<ItemRow>) =>
    setItems((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  function toggle(userId: string) {
    setIncluded((prev) => {
      const next = new Set(prev)
      if (next.has(userId)) next.delete(userId)
      else next.add(userId)
      return next
    })
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')

    const parsedItems: { name: string; category: string; amountCents: number }[] = []
    for (const r of items) {
      const cents = parseEuroToCents(r.amount)
      if (cents === null) return setError(`Neispravan iznos stavke "${r.name || '?'}".`)
      parsedItems.push({ name: r.name, category: r.category, amountCents: cents })
    }
    const chosen = members.filter((m) => included.has(m.userId))
    if (chosen.length === 0) return setError('Odaberite barem jednog sudionika.')

    const participants = chosen.map((m) => {
      const raw = values[m.userId] ?? ''
      if (mode === 'EQUAL') return { userId: m.userId, value: 0 }
      if (mode === 'EXACT') return { userId: m.userId, value: parseEuroToCents(raw) ?? 0 }
      return { userId: m.userId, value: Number(raw) || 0 }
    })

    setBusy(true)
    try {
      await authed('POST', `/api/groups/${groupId}/expenses`, { description, splitMode: mode, items: parsedItems, participants })
      await onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Trošak nije spremljen.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="subform" onSubmit={handleSubmit}>
      <div className="row">
        <label>
          Opis
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} required />
        </label>
        <label>
          Način podjele
          <select value={mode} onChange={(e) => setMode(e.target.value as SplitMode)}>
            <option value="EQUAL">Jednako</option>
            <option value="RATIO">Po omjeru</option>
            <option value="EXACT">Točni iznosi</option>
          </select>
        </label>
      </div>

      <h4>Stavke računa</h4>
      {items.map((r) => (
        <div className="row" key={r.key}>
          <label>
            Naziv
            <input value={r.name} onChange={(e) => setItem(r.key, { name: e.target.value })} required />
          </label>
          <label>
            Kategorija (neobavezno)
            <input value={r.category} onChange={(e) => setItem(r.key, { category: e.target.value })} />
          </label>
          <label>
            Iznos (EUR)
            <input value={r.amount} onChange={(e) => setItem(r.key, { amount: e.target.value })} inputMode="decimal" required />
          </label>
          <button
            type="button"
            className="secondary small"
            disabled={items.length === 1}
            onClick={() => setItems((rows) => rows.filter((x) => x.key !== r.key))}
          >
            Ukloni
          </button>
        </div>
      ))}
      <button type="button" className="secondary small" onClick={() => setItems((rows) => [...rows, newItem()])}>
        Dodaj stavku
      </button>

      <h4>Sudionici</h4>
      {members.map((m) => (
        <div className="row" key={m.userId}>
          <label className="check">
            <input type="checkbox" checked={included.has(m.userId)} onChange={() => toggle(m.userId)} />
            {m.fullName}
          </label>
          {mode !== 'EQUAL' && included.has(m.userId) && (
            <input
              aria-label={`${mode === 'RATIO' ? 'Težina' : 'Iznos'} za ${m.fullName}`}
              placeholder={mode === 'RATIO' ? 'težina' : 'EUR'}
              value={values[m.userId] ?? ''}
              onChange={(e) => setValues((v) => ({ ...v, [m.userId]: e.target.value }))}
              inputMode="decimal"
            />
          )}
        </div>
      ))}

      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button type="button" className="secondary" onClick={onCancel}>Odustani</button>
        <button type="submit" disabled={busy}>{busy ? 'Spremanje…' : 'Spremi kao skicu'}</button>
      </div>
    </form>
  )
}

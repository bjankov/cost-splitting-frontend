// Kalkulator podjele (Developer 2 - Split/UI). Poziva POST /api/split/calculate i tako
// pokazuje cijeli backend lanac: Builder -> Decorator (audit) -> SplitEngine -> Strategy.
// Ne sprema ništa; služi za isprobavanje načina podjele (EQUAL, RATIO, EXACT).
import { useState, type FormEvent } from 'react'
import { authed } from './api'
import { formatCents, parseEuroToCents } from './money'
import type { Share, SplitMode } from './types'

type Row = { key: string; name: string; value: string }

const HELP: Record<SplitMode, string> = {
  EQUAL: 'Svatko plaća jednako; preostali centi raspoređuju se redom.',
  RATIO: 'Unesite težine (npr. 1, 2, 3); udio je proporcionalan težini.',
  EXACT: 'Unesite točan iznos za svakoga u EUR; zbroj mora biti jednak ukupnom iznosu.',
}

// ID-eve sudionika generira klijent: kalkulator ne zna prave korisnike, treba mu samo jedinstven ključ.
const newRow = (name: string): Row => ({ key: crypto.randomUUID(), name, value: '' })

export default function SplitCalculator() {
  const [total, setTotal] = useState('')
  const [mode, setMode] = useState<SplitMode>('EQUAL')
  const [rows, setRows] = useState<Row[]>([newRow('Osoba 1'), newRow('Osoba 2')])
  const [result, setResult] = useState<Share[] | null>(null)
  const [error, setError] = useState('')

  const update = (key: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  function toValue(r: Row): number {
    if (mode === 'EQUAL') return 0
    if (mode === 'EXACT') return parseEuroToCents(r.value) ?? 0
    return Number(r.value) || 0
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setResult(null)
    const totalCents = parseEuroToCents(total)
    if (totalCents === null) return setError('Unesite ispravan ukupni iznos.')
    try {
      setResult(
        await authed<Share[]>('POST', '/api/split/calculate', {
          totalCents,
          mode,
          participants: rows.map((r) => ({ id: r.key, value: toValue(r) })),
        }),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Izračun nije uspio.')
    }
  }

  return (
    <div>
      <h2>Kalkulator podjele</h2>
      <form onSubmit={handleSubmit}>
        <div className="row">
          <label>
            Ukupni iznos (EUR)
            <input value={total} onChange={(e) => setTotal(e.target.value)} inputMode="decimal" required />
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
        <p className="hint">{HELP[mode]}</p>

        {rows.map((r, i) => (
          <div className="row" key={r.key}>
            <label>
              Ime
              <input value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} />
            </label>
            {mode !== 'EQUAL' && (
              <label>
                {mode === 'RATIO' ? 'Težina' : 'Iznos (EUR)'}
                <input value={r.value} onChange={(e) => update(r.key, { value: e.target.value })} inputMode="decimal" />
              </label>
            )}
            <button
              type="button"
              className="secondary small"
              disabled={rows.length === 1}
              onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
              aria-label={`Ukloni sudionika ${i + 1}`}
            >
              Ukloni
            </button>
          </div>
        ))}
        <div className="actions">
          <button type="button" className="secondary" onClick={() => setRows((rs) => [...rs, newRow(`Osoba ${rs.length + 1}`)])}>
            Dodaj osobu
          </button>
          <button type="submit">Izračunaj</button>
        </div>
        {error && <p className="error">{error}</p>}
      </form>

      {result && (
        <table className="table">
          <thead><tr><th>Osoba</th><th className="num">Plaća</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{r.name || '(bez imena)'}</td>
                <td className="num">{formatCents(result.find((s) => s.participantId === r.key)?.amountCents ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

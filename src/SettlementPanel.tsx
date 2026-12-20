// Salda grupe (Developer 4 - Salda/UI). Jedan poziv GET /api/groups/{id}/settlement vraća
// sve što treba (salda + predložene uplate): to je SettlementFacade na backendu.
// "version" se povećava kad se troškovi promijene, pa se ekran sam osvježi.
// Predznak salda: pozitivno = grupa duguje toj osobi, negativno = osoba duguje grupi.
import { useCallback, useEffect, useState } from 'react'
import { authed } from './api'
import { formatCents } from './money'
import type { SettlementReport } from './types'

type Props = { groupId: string; version: number; onSettled: () => Promise<void> }

export default function SettlementPanel({ groupId, version, onSettled }: Props) {
  const [report, setReport] = useState<SettlementReport | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setError('')
      setReport(await authed<SettlementReport>('GET', `/api/groups/${groupId}/settlement`))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Salda nisu učitana.')
    }
  }, [groupId])

  useEffect(() => {
    void load()
  }, [load, version])

  async function settleAll() {
    setBusy(true)
    try {
      await authed('POST', `/api/groups/${groupId}/settlement/settle-all`)
      await onSettled()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Podmirenje nije uspjelo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h3>Salda</h3>
      {error && <p className="error">{error}</p>}
      {report && (
        <>
          <table className="table">
            <thead><tr><th>Član</th><th className="num">Saldo</th></tr></thead>
            <tbody>
              {report.balances.map((b) => (
                <tr key={b.userId}>
                  <td>{b.fullName}</td>
                  <td className={b.netCents > 0 ? 'num plus' : b.netCents < 0 ? 'num minus' : 'num'}>
                    {formatCents(b.netCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {report.transfers.length === 0 ? (
            <p className="hint">Nema nepodmirenih dugova.</p>
          ) : (
            <>
              <p className="hint">Najmanji broj uplata koji sve izravnava:</p>
              <ul className="list">
                {report.transfers.map((t) => (
                  <li key={`${t.fromUserId}-${t.toUserId}`} className="item">
                    <span>{t.fromName} plaća {t.toName}</span>
                    <strong>{formatCents(t.amountCents)}</strong>
                  </li>
                ))}
              </ul>
              <button type="button" disabled={busy} onClick={() => void settleAll()}>
                Označi sve kao podmireno
              </button>
            </>
          )}
        </>
      )}
    </section>
  )
}

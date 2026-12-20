// In-app obavijesti (Developer 4 - Obavijesti/UI). Čita GET /api/notifications; obavijesti
// nastaju na backendu kad Observer (NotificationObserver) uhvati događaj o trošku, a Abstract
// Factory (IN_APP tvornica) ih spremi u bazu. Osvježavanje je ručno ("Osvježi") namjerno:
// jednostavno i bez WebSocket/polling složenosti; može se nadograditi kasnije.
import { useCallback, useEffect, useState } from 'react'
import { authed } from './api'
import type { AppNotification } from './types'

export default function NotificationsPanel() {
  const [items, setItems] = useState<AppNotification[] | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      setItems(await authed<AppNotification[]>('GET', '/api/notifications'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Učitavanje nije uspjelo.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function markRead(id: string) {
    try {
      await authed<void>('POST', `/api/notifications/${id}/read`)
      setItems((list) => list?.map((n) => (n.id === id ? { ...n, read: true } : n)) ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Oznaka nije uspjela.')
    }
  }

  return (
    <div>
      <div className="split-head">
        <h2>Obavijesti</h2>
        <button type="button" className="secondary small" onClick={() => void load()}>Osvježi</button>
      </div>
      {error && <p className="error">{error}</p>}
      {items === null && !error && <p className="hint">Učitavanje…</p>}
      {items?.length === 0 && <p className="hint">Nema obavijesti.</p>}
      <ul className="list">
        {items?.map((n) => (
          <li key={n.id} className={n.read ? 'item read' : 'item unread'}>
            <div>
              <div>{n.message}</div>
              <small>{new Date(n.createdAt).toLocaleString('hr-HR')}</small>
            </div>
            {!n.read && (
              <button type="button" className="secondary small" onClick={() => void markRead(n.id)}>
                Pročitano
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

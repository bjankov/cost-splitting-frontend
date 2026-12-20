// Glavni ekran nakon prijave (Developer 1 - Auth/UI): zaglavlje s korisnikom i kartice
// po modulima. Svaka kartica je zasebna komponenta jednog developera, pa se timski radi bez sudara:
//   Grupe i troškovi -> GroupsPanel (Dev 3), uz salda (Dev 4)
//   Kalkulator       -> SplitCalculator (Dev 2)
//   Obavijesti       -> NotificationsPanel (Dev 4)
import { useState } from 'react'
import type { User } from './api'
import GroupsPanel from './GroupsPanel'
import NotificationsPanel from './NotificationsPanel'
import SplitCalculator from './SplitCalculator'

type Tab = 'groups' | 'calculator' | 'notifications'

const TABS: { id: Tab; label: string }[] = [
  { id: 'groups', label: 'Grupe' },
  { id: 'calculator', label: 'Kalkulator podjele' },
  { id: 'notifications', label: 'Obavijesti' },
]

export default function Dashboard({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('groups')

  return (
    <div className="app">
      <header className="topbar">
        <h1>Dobrodošli, {user.fullName}</h1>
        <button type="button" className="secondary" onClick={onLogout}>Odjava</button>
      </header>
      <nav className="tabs" aria-label="Glavni izbornik">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={t.id === tab ? 'tab active' : 'tab'}
            aria-current={t.id === tab ? 'page' : undefined}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <section className="panel">
        {tab === 'groups' && <GroupsPanel currentUserId={user.id} />}
        {tab === 'calculator' && <SplitCalculator />}
        {tab === 'notifications' && <NotificationsPanel />}
      </section>
    </div>
  )
}

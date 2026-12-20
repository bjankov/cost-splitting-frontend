# Testiranje frontenda

Projektni zadatak: unit i integracijski testovi za svaku komponentu i modul, pokrivenost ≥ 80 %, testovi u CI/CD pipelineu, dokumentirani izvještaji.

Alati: **Vitest** (pokretanje i pokrivenost, provider v8), **React Testing Library** (iscrtavanje i klikovi kao korisnik), **jsdom** (preglednik u Nodeu).

## Vrste testova

| Vrsta | Što radi | Mockovi | Gdje |
|---|---|---|---|
| **Unit** | Jedna komponenta ili modul | **Da**: `vi.mock('./api')` (granica prema poslužitelju) i, gdje treba, djeca komponente. `api.ts` mocka samo globalni `fetch`. | `src/*.test.ts(x)` |
| **Integracijski** | Cijela aplikacija (`App` → `Dashboard` → paneli → `api.ts`) | **Ne** za dijelove aplikacije: nema nijednog `vi.mock`. Zamijenjena je samo mreža (`fetch`) simulacijom API-ja `src/test/fakeBackend.ts` jer backend nije dio ovog projekta. | `src/integration/*.test.tsx` |

## Pokretanje

```bash
npm install            # prvi put (instalira i alate za testove)
npm test               # svi testovi jednom
npm run test:coverage  # testovi + pokrivenost + provjera praga (>= 80 %)
npm run test:watch     # razvoj
```

## Izvještaji

| Izvještaj | Lokacija |
|---|---|
| **HTML pokrivenost (za obranu)** | `coverage/index.html` |
| JUnit XML | `reports/junit.xml` |
| LCOV | `coverage/lcov.info` |

Mape `coverage` i `reports` su u `.gitignore`; generiraju se pri svakom pokretanju.

## Prag pokrivenosti

`vite.config.ts` (`test.coverage.thresholds`): naredbe, grananja, funkcije i linije ≥ 80 %. Ispod praga `npm run test:coverage` završava s greškom. Iz pokrivenosti su izuzeti `main.tsx` (pokreće React u pravom DOM-u), `types.ts` (samo tipovi) i sami testovi.

## Zadnje izmjereno

117 testova u 14 datoteka, svi prolaze. Naredbe 99,7 %, grananja 98,6 %, funkcije 100 %, linije 100 %.

## CI/CD

`.github/workflows/ci.yaml` na svaki push na `main` i pull request pokreće `npm ci`, `npm run lint`, `npm run test:coverage` i `npm run build`, ispisuje sažetak pokrivenosti i objavljuje artefakte `frontend-coverage-html` i `frontend-test-report`.

## Podjela po developerima

Dev 1: `api`, `money`, `App`, `RegisterForm`, `Dashboard`, `fakeBackend`, auth integracija. Dev 2: `SplitCalculator`. Dev 3: `GroupsPanel`, `GroupDetail`, `ExpenseCard`, `ExpenseForm`. Dev 4: `NotificationsPanel`, `SettlementPanel`, glavni korisnički put (integracija).

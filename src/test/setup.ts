// Zajednička priprema za SVE frontend testove (Vitest "setupFiles").
//  1. jest-dom dodaje matchere poput toBeInTheDocument() i toBeDisabled().
//  2. React Testing Library mora nakon svakog testa počistiti prikazani DOM, inače bi
//     komponente iz jednog testa ostale vidljive u sljedećem.
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
})

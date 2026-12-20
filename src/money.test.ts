// UNIT test (Dev 1): čiste funkcije, bez mockova jer nemaju ovisnosti.
import { describe, expect, it } from 'vitest'
import { formatCents, parseEuroToCents } from './money'

describe('formatCents', () => {
  it('prikazuje cente kao EUR s dvije decimale i zarezom', () => {
    expect(formatCents(1250)).toBe('12,50 EUR')
    expect(formatCents(0)).toBe('0,00 EUR')
    expect(formatCents(5)).toBe('0,05 EUR')
  })

  it('grupira tisućice', () => {
    expect(formatCents(123450)).toBe('1.234,50 EUR')
  })

  it('prikazuje negativne iznose', () => {
    expect(formatCents(-3100)).toContain('31,00')
    // hr-HR lokalizacija piše negativni predznak kao Unicode minus (U+2212), ne kao crticu
    expect(formatCents(-3100)).toMatch(/^[-\u2212]/)
  })
})

describe('parseEuroToCents', () => {
  it('prihvaća zarez i točku kao decimalni separator', () => {
    expect(parseEuroToCents('12,50')).toBe(1250)
    expect(parseEuroToCents('12.5')).toBe(1250)
  })

  it('ignorira razmake i zaokružuje na cent', () => {
    expect(parseEuroToCents('  3 ')).toBe(300)
    expect(parseEuroToCents('0,015')).toBe(2)
  })

  it.each(['', '   ', 'abc', '0', '-5', 'Infinity'])('vraća null za neispravan unos "%s"', (input) => {
    expect(parseEuroToCents(input)).toBeNull()
  })
})

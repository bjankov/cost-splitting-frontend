// Novac je na backendu UVIJEK cijeli broj centi (bez pogrešaka zaokruživanja decimalnih brojeva);
// ovdje se samo pretvara za prikaz i za unos korisnika.

export function formatCents(cents: number): string {
  const value = (cents / 100).toLocaleString('hr-HR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${value} EUR`
}

/** "12,50" ili "12.5" -> 1250. Vraća null za prazno, nenumeričko ili nepozitivno. */
export function parseEuroToCents(input: string): number | null {
  const n = Number(input.trim().replace(',', '.'))
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.round(n * 100)
}

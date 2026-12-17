// 1234567 -> "1 234 567"
export function som(n: number | string | null | undefined): string {
  const v = Math.round(Number(n ?? 0))
  const s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return (v < 0 ? '−' : '') + s
}

export function kg(n: number | string | null | undefined, digits = 2): string {
  return Number(n ?? 0).toFixed(digits)
}

// Bazadagi bilan bir xil: og'irlik × narx, 100 so'mga yaxlitlanadi
export function lineAmount(weightKg: number, pricePerKg: number): number {
  return Math.round((weightKg * pricePerKg) / 100) * 100
}

export function time(iso: string | null | undefined): string {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })
}

// Mahalliy kun boshi (ISO, UTC ga o'girilgan)
export function startOfToday(): string {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

export function parseNum(s: string): number {
  const v = parseFloat(s.replace(',', '.').replace(/\s/g, ''))
  return Number.isFinite(v) ? v : 0
}

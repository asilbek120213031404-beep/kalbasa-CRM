import { useEffect, useRef, useState } from 'react'
import { shopApi, tgApp } from './telegram'
import type { MiniInit } from './telegram'
import { lineAmount, som } from '../lib/format'
import { Stepper, useMainButton, NotInTelegram } from './shared'

export function MiniOrder() {
  const [init, setInit] = useState<MiniInit | null>(null)
  const [qty, setQty] = useState<Record<number, number>>({})
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const [done, setDone] = useState<{ id: number; total: number } | null>(null)
  const sending = useRef(false)

  useEffect(() => {
    if (!tgApp) return
    tgApp.ready()
    tgApp.expand()
    shopApi<MiniInit>('init').then(setInit).catch((e) => setErr(e.message))
  }, [])

  const products = init?.products ?? []
  const pieces = products.reduce((a, p) => a + (qty[p.id] ?? 0), 0)
  const weight = products.reduce((a, p) => a + (qty[p.id] ?? 0) * Number(p.avg_weight_kg), 0)
  const total = products.reduce((a, p) => a + lineAmount((qty[p.id] ?? 0) * Number(p.avg_weight_kg), p.price_per_kg), 0)

  async function submit() {
    if (sending.current || pieces === 0) return
    sending.current = true
    setErr('')
    tgApp?.MainButton.showProgress()
    try {
      const items = Object.entries(qty)
        .filter(([, q]) => q > 0)
        .map(([id, q]) => ({ product_id: Number(id), qty: q }))
      const r = await shopApi<{ id: number; estimated_total: number }>('order', { items, note: note.trim() })
      tgApp?.HapticFeedback?.notificationOccurred('success')
      setDone({ id: r.id, total: r.estimated_total })
      setTimeout(() => tgApp?.close(), 1500)
    } catch (e) {
      setErr((e as Error).message)
      tgApp?.HapticFeedback?.notificationOccurred('error')
    } finally {
      tgApp?.MainButton.hideProgress()
      sending.current = false
    }
  }

  useMainButton(done ? null : pieces > 0 ? `Buyurtma berish · ≈ ${som(total)} so'm` : null, submit)

  if (!tgApp) return <NotInTelegram />
  if (done)
    return (
      <div className="mini center">
        <div className="big-ok">✅</div>
        <h1>Buyurtma #{done.id} qabul qilindi</h1>
        <p className="hint">Taxminiy summa ≈ {som(done.total)} so'm. Aniq summani kuryer yetkazganda kiritadi.</p>
      </div>
    )

  return (
    <div className="mini">
      <header className="mini-head">
        <h1>{init?.shop.name ?? 'Buyurtma'}</h1>
        {init && init.debt > 0 && <span className="mini-debt">Qarz: {som(init.debt)}</span>}
      </header>
      <div className="mini-info">Kalbasa dona bilan sotiladi. Og'irlik va summa taxminiy, aniq summani kuryer yetkazganda tortib kiritadi.</div>
      {err && <div className="mini-err">{err}</div>}
      {!init && !err && <p className="hint center">Yuklanmoqda…</p>}

      {products.map((p) => (
        <div className="mini-item" key={p.id}>
          <div className="grow">
            <b>{p.name}</b>
            <div className="hint">
              1 dona ≈ {Number(p.avg_weight_kg)} kg · {som(p.price_per_kg)}/kg
            </div>
            <div className="accent">≈ {som(lineAmount(Number(p.avg_weight_kg), p.price_per_kg))} so'm / dona</div>
          </div>
          <Stepper value={qty[p.id] ?? 0} onChange={(v) => setQty({ ...qty, [p.id]: v })} label={p.name} />
        </div>
      ))}

      {init && (
        <>
          <label className="mini-label" htmlFor="note">
            Izoh (ixtiyoriy)
          </label>
          <textarea id="note" className="mini-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Masalan: soat 14:00 dan keyin" />
        </>
      )}

      {pieces > 0 && (
        <div className="mini-total">
          <span>
            {pieces} dona · ≈ {weight.toFixed(1)} kg
          </span>
          <b>≈ {som(total)} so'm</b>
        </div>
      )}
    </div>
  )
}

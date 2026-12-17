import { useEffect, useRef, useState } from 'react'
import { shopApi, tgApp } from './telegram'
import type { MiniInit } from './telegram'
import { som } from '../lib/format'
import { Stepper, useMainButton, NotInTelegram } from './shared'

export function MiniReturn() {
  const [init, setInit] = useState<MiniInit | null>(null)
  const [qty, setQty] = useState<Record<number, number>>({})
  const [showAll, setShowAll] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)
  const sending = useRef(false)

  useEffect(() => {
    if (!tgApp) return
    tgApp.ready()
    tgApp.expand()
    shopApi<MiniInit>('init').then(setInit).catch((e) => setErr(e.message))
  }, [])

  const all = init?.products ?? []
  const recent = all.filter((p) => init?.recent.includes(p.id))
  const list = showAll || recent.length === 0 ? all : recent
  const pieces = Object.values(qty).reduce((a, x) => a + x, 0)

  async function submit() {
    if (sending.current || pieces === 0) return
    sending.current = true
    setErr('')
    tgApp?.MainButton.showProgress()
    try {
      const items = Object.entries(qty)
        .filter(([, q]) => q > 0)
        .map(([id, q]) => ({ product_id: Number(id), qty: q }))
      await shopApi('returns', { items })
      tgApp?.HapticFeedback?.notificationOccurred('success')
      setDone(true)
      setTimeout(() => tgApp?.close(), 1500)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      tgApp?.MainButton.hideProgress()
      sending.current = false
    }
  }

  useMainButton(done ? null : pieces > 0 ? `Qaytarishni yuborish · ${pieces} dona` : null, submit)

  if (!tgApp) return <NotInTelegram />
  if (done)
    return (
      <div className="mini center">
        <div className="big-ok">↩</div>
        <h1>Qaytarish qabul qilindi</h1>
        <p className="hint">Kuryer keyingi buyurtma bilan olib ketadi va tortadi.</p>
      </div>
    )

  return (
    <div className="mini">
      <header className="mini-head">
        <h1>Qaytarish</h1>
      </header>
      <div className="mini-info">
        Muddati o'tgan mahsulotni belgilang. Kuryer olib ketayotganda tortadi va shu og'irlik bo'yicha summa buyurtmangizdan ayiriladi.
      </div>
      {err && <div className="mini-err">{err}</div>}
      {!init && !err && <p className="hint center">Yuklanmoqda…</p>}
      {init && recent.length > 0 && !showAll && <p className="hint">Oxirgi olingan mahsulotlar:</p>}

      {list.map((p) => (
        <div className="mini-item" key={p.id}>
          <div className="grow">
            <b>{p.name}</b>
            <div className="hint">{som(p.price_per_kg)} so'm/kg</div>
          </div>
          <Stepper value={qty[p.id] ?? 0} onChange={(v) => setQty({ ...qty, [p.id]: v })} label={p.name} />
        </div>
      ))}

      {init && recent.length > 0 && !showAll && (
        <button className="mini-link" onClick={() => setShowAll(true)}>
          Barcha mahsulotlarni ko'rsatish
        </button>
      )}
    </div>
  )
}

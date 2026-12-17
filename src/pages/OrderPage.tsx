import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { useAuth } from '../auth'
import type { BoardOrder, OrderItem, Payment, ReturnRow } from '../lib/types'
import { kg, lineAmount, parseNum, som } from '../lib/format'
import { notifyShop } from '../lib/notify'

export function OrderPage() {
  const { id } = useParams()
  const orderId = Number(id)
  const { profile, isOwner } = useAuth()
  const [o, setO] = useState<BoardOrder | null>(null)
  const [items, setItems] = useState<OrderItem[]>([])
  const [rets, setRets] = useState<ReturnRow[]>([])
  const [pays, setPays] = useState<Payment[]>([])
  const [w, setW] = useState<Record<number, string>>({})
  const [rw, setRw] = useState<Record<number, string>>({})
  const [inc, setInc] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [notFound, setNotFound] = useState(false)

  const load = useCallback(async () => {
    const { data: ord } = await supabase.from('order_board').select('*').eq('id', orderId).maybeSingle()
    if (!ord) {
      setNotFound(true)
      return
    }
    const order = ord as BoardOrder
    const [it, rt, py] = await Promise.all([
      supabase.from('order_items').select('*, products(name)').eq('order_id', orderId).order('id'),
      // kutilayotgan qaytarishlar + shu buyurtmaga biriktirilganlari
      supabase
        .from('returns')
        .select('*, products(name, price_per_kg)')
        .eq('shop_id', order.shop_id)
        .or(`status.eq.pending,order_id.eq.${orderId}`)
        .order('id'),
      supabase.from('payments').select('*').eq('order_id', orderId).order('id'),
    ])
    setO(order)
    setItems((it.data as OrderItem[]) ?? [])
    setRets((rt.data as ReturnRow[]) ?? [])
    setPays((py.data as Payment[]) ?? [])
    setInc(order.debt_included)
  }, [orderId])

  useEffect(() => {
    load()
    const ch = supabase
      .channel(`order-${orderId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments', filter: `order_id=eq.${orderId}` }, load)
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [load, orderId])

  // Kiritish maydonlarini bir marta mavjud qiymatlar bilan to'ldiramiz
  useEffect(() => {
    setW((prev) => {
      const next = { ...prev }
      for (const i of items) if (next[i.id] === undefined) next[i.id] = i.actual_weight_kg != null ? String(i.actual_weight_kg) : ''
      return next
    })
    setRw((prev) => {
      const next = { ...prev }
      for (const r of rets) if (next[r.id] === undefined) next[r.id] = r.weight_kg != null ? String(r.weight_kg) : ''
      return next
    })
  }, [items, rets])

  if (notFound) return <div className="page"><p className="empty">Buyurtma topilmadi. <Link to="/">Jadvalga qaytish</Link></p></div>
  if (!o || !profile) return <div className="page"><p className="empty">Yuklanmoqda…</p></div>

  const mine = o.taken_by === profile.id
  const editing = o.status === 'taken' && mine
  const debt = Math.max(0, Number(o.shop_debt))

  // Jonli hisob (bazadagi formula bilan bir xil)
  const itemsTotal = items.reduce((a, i) => a + lineAmount(parseNum(w[i.id] ?? ''), i.price_per_kg), 0)
  const retLines = rets
    .filter((r) => r.status === 'pending' && parseNum(rw[r.id] ?? '') > 0)
    .map((r) => ({ r, amount: lineAmount(parseNum(rw[r.id]), r.products?.price_per_kg ?? 0) }))
  const retTotal = retLines.reduce((a, x) => a + x.amount, 0)
  const orderTotal = itemsTotal - retTotal
  const grand = orderTotal + (inc ? debt : 0)
  const allWeighed = items.every((i) => parseNum(w[i.id] ?? '') > 0)

  async function run(fn: () => PromiseLike<{ error: unknown }>, after?: () => Promise<void>) {
    setBusy(true)
    setErr('')
    const { error } = await fn()
    if (error) setErr(errText(error))
    else if (after) await after()
    await load()
    setBusy(false)
  }

  const take = () => run(() => supabase.rpc('take_order', { p_order_id: orderId }), () => notifyShop('taken', orderId))
  const release = () => run(() => supabase.rpc('release_order', { p_order_id: orderId }))
  const send = () =>
    run(
      () =>
        supabase.rpc('price_order', {
          p_order_id: orderId,
          p_items: items.map((i) => ({ item_id: i.id, actual_weight_kg: parseNum(w[i.id] ?? '') })),
          p_returns: retLines.map((x) => ({ return_id: x.r.id, weight_kg: parseNum(rw[x.r.id]) })),
          p_include_debt: inc,
        }),
      () => notifyShop('priced', orderId),
    )
  const confirmPay = (pid: number, accept: boolean) =>
    run(() => supabase.rpc('confirm_payment', { p_payment_id: pid, p_accept: accept }), () => notifyShop('payment', pid))

  const pendingRets = rets.filter((r) => r.status === 'pending' && (editing || r.order_id === orderId))
  const doneRets = rets.filter((r) => r.order_id === orderId && r.status === 'collected')

  return (
    <div className="page">
      <Link to="/" className="back">
        ← Jadval
      </Link>
      <div className="card head">
        <h1>
          #{o.id} · {o.shop_name}
        </h1>
        {o.shop_address && <div className="mut">{o.shop_address}</div>}
        {o.shop_phone && (
          <div>
            <a href={`tel:${o.shop_phone}`}>☎ {o.shop_phone}</a>
          </div>
        )}
        <div className="pills">
          {debt > 0 && <span className="pill p-debt">Do'kon qarzi: {som(debt)}</span>}
          {o.taken_by_name && <span className="pill p-gray">{mine ? 'Siz oldingiz' : `${o.taken_by_name} oldi`}</span>}
        </div>
        {o.note && <p className="note">Izoh: {o.note}</p>}
      </div>

      {/* Mahsulotlar */}
      <div className="card">
        <div className="row mut sm">
          <span>Mahsulot</span>
          <span className="sp" />
          <span>{editing ? 'aniq kg' : 'summa'}</span>
        </div>
        {items.map((i) => (
          <div className="line" key={i.id}>
            <div className="grow">
              <b>{i.products?.name}</b>
              <div className="mut sm">
                {i.qty} dona · taxminan {kg(i.est_weight_kg)} kg · {som(i.price_per_kg)}/kg
              </div>
            </div>
            {editing ? (
              <input
                className="kg"
                inputMode="decimal"
                placeholder={kg(i.est_weight_kg)}
                value={w[i.id] ?? ''}
                onChange={(e) => setW({ ...w, [i.id]: e.target.value })}
                aria-label={`${i.products?.name} aniq kg`}
              />
            ) : i.amount != null ? (
              <div className="right">
                <div>{som(i.amount)}</div>
                <div className="mut sm">{kg(i.actual_weight_kg)} kg</div>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {/* Qaytarishlar */}
      {(pendingRets.length > 0 || doneRets.length > 0) && (
        <div className="card ret">
          <b>↩ Qaytarish (muddati o'tgan, summadan ayiriladi)</b>
          {[...pendingRets, ...doneRets].map((r) => (
            <div className="line" key={r.id}>
              <div className="grow">
                {r.products?.name} · {r.qty} dona
                {!editing && r.amount != null && <div className="mut sm">{kg(r.weight_kg)} kg</div>}
              </div>
              {editing ? (
                <input
                  className="kg"
                  inputMode="decimal"
                  placeholder="kg"
                  value={rw[r.id] ?? ''}
                  onChange={(e) => setRw({ ...rw, [r.id]: e.target.value })}
                  aria-label={`${r.products?.name} qaytarish kg`}
                />
              ) : r.amount != null ? (
                <span className="red nw">−{som(r.amount)}</span>
              ) : null}
            </div>
          ))}
          {editing && <small className="mut">Olib ketayotganda torting. Olib ketmasangiz, bo'sh qoldiring.</small>}
        </div>
      )}

      {/* Hisob */}
      <div className="card sum">
        <div className="ln mut">
          <span>Taxminiy summa</span>
          <span className="sp" />
          <span>{som(o.estimated_total)}</span>
        </div>
        {editing ? (
          <>
            <div className="ln">
              <span>Aniq summa</span>
              <span className="sp" />
              <span>{som(itemsTotal)}</span>
            </div>
            {retTotal > 0 && (
              <div className="ln red">
                <span>Qaytarish</span>
                <span className="sp" />
                <span>−{som(retTotal)}</span>
              </div>
            )}
            <div className="ln total">
              <b>Buyurtma</b>
              <span className="sp" />
              <b>{som(orderTotal)}</b>
            </div>
            {inc && (
              <>
                <div className="ln debt">
                  <span>Qarz</span>
                  <span className="sp" />
                  <span>+{som(debt)}</span>
                </div>
                <div className="ln big">
                  <b>Jami</b>
                  <span className="sp" />
                  <b>{som(grand)} so'm</b>
                </div>
              </>
            )}
          </>
        ) : o.grand_total != null ? (
          <>
            <div className="ln">
              <span>Aniq summa</span>
              <span className="sp" />
              <span>{som(o.items_total)}</span>
            </div>
            {Number(o.returns_total) > 0 && (
              <div className="ln red">
                <span>Qaytarish</span>
                <span className="sp" />
                <span>−{som(o.returns_total)}</span>
              </div>
            )}
            <div className="ln total">
              <b>Buyurtma</b>
              <span className="sp" />
              <b>{som(o.order_total)}</b>
            </div>
            {o.debt_included && (
              <div className="ln debt">
                <span>Qarz</span>
                <span className="sp" />
                <span>+{som(o.debt_at_pricing)}</span>
              </div>
            )}
            <div className="ln big">
              <b>Jami</b>
              <span className="sp" />
              <b>{som(o.grand_total)} so'm</b>
            </div>
          </>
        ) : null}
      </div>

      {err && <div className="ban bad">{err}</div>}

      {/* Amallar */}
      {o.status === 'new' && (
        <button className="btn" disabled={busy} onClick={take}>
          Men olaman
        </button>
      )}

      {editing && (
        <>
          {o.rejected_count > 0 && <div className="ban bad">Do'kon summani rad etdi. Tekshirib, qayta yuboring.</div>}
          {debt > 0 && (
            <button className="btn-dash" onClick={() => setInc(!inc)}>
              {inc ? '− Qarzni olib tashlash' : `+ Qarzni qo'shish (${som(debt)})`}
            </button>
          )}
          <button className="btn" disabled={busy || !allWeighed} onClick={send}>
            {allWeighed ? "Do'konga tasdiqqa yuborish" : "Avval barcha og'irliklarni kiriting"}
          </button>
          <button className="btn-ghost" disabled={busy} onClick={release}>
            Jadvalga qaytarish
          </button>
        </>
      )}

      {o.status === 'priced' && <div className="ban wait">⏳ Do'kon botda tasdiqlashini kutyapmiz</div>}
      {o.status === 'confirmed' && <div className="ban wait">✅ Do'kon tasdiqladi. To'lovni tanlamoqda…</div>}

      {o.status === 'done' && (
        <div className="card">
          <b>To'lov</b>
          {pays.length === 0 && <p className="mut">📒 Hammasi nasiyaga yozildi.</p>}
          {pays.map((p) => {
            const canConfirm = p.method === 'card' ? isOwner : p.collected_by === profile.id || isOwner
            return (
              <div key={p.id} className="pay">
                <div className="row">
                  <span>{p.method === 'cash' ? '💵 Naqd' : '💳 Karta (ega kartasiga)'}</span>
                  <span className="sp" />
                  <b>{som(p.amount)} so'm</b>
                </div>
                {p.status === 'pending' &&
                  (canConfirm ? (
                    <div className="row gap">
                      <button className="btn green" disabled={busy} onClick={() => confirmPay(p.id, true)}>
                        {p.method === 'card' ? 'Kartaga tushdi' : 'Pulni oldim'}
                      </button>
                      <button className="btn-ghost" disabled={busy} onClick={() => confirmPay(p.id, false)}>
                        {p.method === 'card' ? 'Tushmadi' : 'Olmadim'}
                      </button>
                    </div>
                  ) : (
                    <div className="ban wait">
                      {p.method === 'card'
                        ? 'Ega kartasiga tushganini tasdiqlashi kutilmoqda'
                        : 'Pulni olgan xodim tasdiqlashi kutilmoqda'}
                    </div>
                  ))}
                {p.status === 'confirmed' && <div className="ban ok">✓ Tasdiqlandi</div>}
                {p.status === 'rejected' && <div className="ban bad">Pul olinmadi, summa qarzda qoldi</div>}
              </div>
            )
          })}
          {o.grand_total != null && (
            <p className="mut sm">
              Do'konning hozirgi qarzi: <b>{som(Math.max(0, Number(o.shop_debt)))} so'm</b>
            </p>
          )}
        </div>
      )}
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { kg, parseNum, som, startOfToday, time } from '../lib/format'
import { notifyShop } from '../lib/notify'

interface StaffRow {
  staff_id: string
  full_name: string
  role: 'owner' | 'courier'
  cash_on_hand: number
}
interface DoneOrder {
  id: number
  taken_by: string | null
  order_total: number
}
interface PayRow {
  id: number
  order_id: number | null
  method: 'cash' | 'card'
  amount: number
  collected_by: string | null
  status: string
  created_at: string
  shops: { name: string } | null
}
interface DebtRow {
  shop_id: number
  debt: number
  name: string
}

export function Report() {
  const [staff, setStaff] = useState<StaffRow[]>([])
  const [orders, setOrders] = useState<DoneOrder[]>([])
  const [weights, setWeights] = useState<Record<number, number>>({})
  const [pays, setPays] = useState<PayRow[]>([])
  const [cards, setCards] = useState<PayRow[]>([])
  const [debts, setDebts] = useState<DebtRow[]>([])
  const [hand, setHand] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const today = startOfToday()
    const [s, o, p, c, b, sh] = await Promise.all([
      supabase.from('staff_cash').select('*').order('role').order('full_name'),
      supabase.from('orders').select('id, taken_by, order_total').in('status', ['confirmed', 'done']).gte('confirmed_at', today),
      supabase.from('payments').select('*, shops(name)').eq('status', 'confirmed').gte('confirmed_at', today),
      supabase.from('payments').select('*, shops(name)').eq('status', 'pending').eq('method', 'card').order('created_at'),
      supabase.from('shop_balances').select('shop_id, debt').gt('debt', 0).order('debt', { ascending: false }),
      supabase.from('shops').select('id, name'),
    ])
    const firstErr = [s, o, p, c, b, sh].find((r) => r.error)?.error
    if (firstErr) setErr(errText(firstErr))
    const ords = (o.data as DoneOrder[]) ?? []
    setStaff((s.data as StaffRow[]) ?? [])
    setOrders(ords)
    setPays((p.data as PayRow[]) ?? [])
    setCards((c.data as PayRow[]) ?? [])
    const names = new Map(((sh.data as { id: number; name: string }[]) ?? []).map((x) => [x.id, x.name]))
    setDebts(((b.data as { shop_id: number; debt: number }[]) ?? []).map((d) => ({ ...d, name: names.get(d.shop_id) ?? `#${d.shop_id}` })))

    // har bir buyurtmaning sotilgan og'irligi
    if (ords.length) {
      const { data: it } = await supabase
        .from('order_items')
        .select('order_id, actual_weight_kg')
        .in('order_id', ords.map((x) => x.id))
      const m: Record<number, number> = {}
      for (const r of (it as { order_id: number; actual_weight_kg: number }[]) ?? [])
        m[r.order_id] = (m[r.order_id] ?? 0) + Number(r.actual_weight_kg ?? 0)
      setWeights(m)
    } else setWeights({})
  }, [])

  useEffect(() => {
    load()
    const ch = supabase
      .channel('report')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load)
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [load])

  async function run(fn: () => PromiseLike<{ error: unknown }>, after?: () => Promise<void>) {
    setBusy(true)
    setErr('')
    const { error } = await fn()
    if (error) setErr(errText(error))
    else if (after) await after()
    await load()
    setBusy(false)
  }
  const confirmCard = (id: number, accept: boolean) =>
    run(() => supabase.rpc('confirm_payment', { p_payment_id: id, p_accept: accept }), () => notifyShop('payment', id))

  const sales = orders.reduce((a, o) => a + Number(o.order_total ?? 0), 0)
  const soldKg = Object.values(weights).reduce((a, x) => a + x, 0)
  const byStaff = (id: string) => {
    const os = orders.filter((o) => o.taken_by === id)
    return {
      count: os.length,
      kg: os.reduce((a, o) => a + (weights[o.id] ?? 0), 0),
      cash: pays.filter((p) => p.collected_by === id && p.method === 'cash').reduce((a, p) => a + Number(p.amount), 0),
      card: pays.filter((p) => p.collected_by === id && p.method === 'card').reduce((a, p) => a + Number(p.amount), 0),
    }
  }
  const totalDebt = debts.reduce((a, d) => a + Number(d.debt), 0)

  return (
    <div className="page">
      <h1>Hisobot · bugun</h1>
      {err && <div className="ban bad">{err}</div>}

      <div className="stats">
        <div className="card">
          <small className="mut">Savdo</small>
          <b>{som(sales)}</b>
        </div>
        <div className="card">
          <small className="mut">Sotildi</small>
          <b>{kg(soldKg, 1)} kg</b>
        </div>
        <div className="card">
          <small className="mut">Buyurtmalar</small>
          <b>{orders.length} ta</b>
        </div>
        <div className="card">
          <small className="mut">Do'konlar qarzi</small>
          <b className="red">{som(totalDebt)}</b>
        </div>
      </div>

      {cards.length > 0 && (
        <section>
          <h2>Kartaga tushganini tasdiqlang</h2>
          {cards.map((p) => (
            <div className="card" key={p.id}>
              <div className="row">
                <span>
                  💳 {p.shops?.name} · <Link to={`/buyurtma/${p.order_id}`}>#{p.order_id}</Link>
                </span>
                <span className="sp" />
                <b>{som(p.amount)}</b>
              </div>
              <small className="mut">{time(p.created_at)}</small>
              <div className="row gap">
                <button className="btn green" disabled={busy} onClick={() => confirmCard(p.id, true)}>
                  Kartaga tushdi
                </button>
                <button className="btn-ghost" disabled={busy} onClick={() => confirmCard(p.id, false)}>
                  Tushmadi
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section>
        <h2>Kimda qancha</h2>
        {staff.map((s) => {
          const x = byStaff(s.staff_id)
          const cash = Number(s.cash_on_hand)
          return (
            <div className="card" key={s.staff_id}>
              <div className="row">
                <b>
                  {s.full_name} {s.role === 'owner' && <span className="mut">(ega)</span>}
                </b>
                <span className="sp" />
                <span className="mut">
                  {x.count} ta · {kg(x.kg, 1)} kg
                </span>
              </div>
              <div className="two">
                <div>
                  <small className="mut">Bugun naqd</small>
                  <b>{som(x.cash)}</b>
                </div>
                <div>
                  <small className="mut">Bugun karta (egaga)</small>
                  <b>{som(x.card)}</b>
                </div>
              </div>
              <div className="row mt6">
                <span>Qo'lidagi naqd</span>
                <span className="sp" />
                <b className={cash > 0 && s.role !== 'owner' ? 'red' : ''}>{som(cash)}</b>
              </div>
              {s.role !== 'owner' && cash > 0 && (
                <div className="row gap">
                  <input
                    className="kg wide"
                    inputMode="numeric"
                    value={hand[s.staff_id] ?? String(cash)}
                    onChange={(e) => setHand({ ...hand, [s.staff_id]: e.target.value })}
                    aria-label={`${s.full_name} topshirgan summa`}
                  />
                  <button
                    className="btn dark"
                    disabled={busy}
                    onClick={() =>
                      run(() =>
                        supabase.rpc('record_handover', {
                          p_courier_id: s.staff_id,
                          p_amount: Math.round(parseNum(hand[s.staff_id] ?? String(cash))),
                        }),
                      )
                    }
                  >
                    Naqdni qabul qildim
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </section>

      <section>
        <h2>Do'konlar qarzi</h2>
        {debts.length === 0 ? (
          <p className="empty">Qarzdor do'kon yo'q</p>
        ) : (
          <div className="card">
            {debts.map((d) => (
              <div className="ln" key={d.shop_id}>
                <span>{d.name}</span>
                <span className="sp" />
                <b className="red">{som(d.debt)}</b>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

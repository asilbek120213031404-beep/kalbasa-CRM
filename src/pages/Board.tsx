import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, errText } from '../lib/supabase'
import { useAuth } from '../auth'
import type { BoardOrder, Payment } from '../lib/types'
import { kg, som, startOfToday, time } from '../lib/format'
import { notifyShop } from '../lib/notify'

type Tab = 'free' | 'mine' | 'all'

const STATUS: Record<string, { t: string; c: string }> = {
  new: { t: "Bo'sh", c: 'p-gray' },
  taken: { t: 'Olingan', c: 'p-blue' },
  priced: { t: 'Do\'kon tasdig\'ida', c: 'p-yellow' },
  confirmed: { t: "To'lov tanlanmoqda", c: 'p-yellow' },
  done: { t: 'Yakunlangan', c: 'p-green' },
}

export function Board() {
  const { profile } = useAuth()
  const [orders, setOrders] = useState<BoardOrder[]>([])
  const [pending, setPending] = useState<Payment[]>([])
  const [tab, setTab] = useState<Tab>('free')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState<number | null>(null)

  const load = useCallback(async () => {
    const [o, p] = await Promise.all([
      supabase
        .from('order_board')
        .select('*')
        .or(`status.in.(new,taken,priced,confirmed),done_at.gte.${startOfToday()}`)
        .order('created_at', { ascending: false }),
      supabase.from('payments').select('*').eq('status', 'pending'),
    ])
    if (o.error) setErr(errText(o.error))
    setOrders((o.data as BoardOrder[]) ?? [])
    setPending((p.data as Payment[]) ?? [])
  }, [])

  useEffect(() => {
    load()
    const ch = supabase
      .channel('board')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, load)
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [load])

  const me = profile?.id
  const needsMe = (o: BoardOrder) =>
    o.taken_by === me && (o.status !== 'done' || pending.some((p) => p.order_id === o.id))

  const lists = useMemo(
    () => ({
      free: orders.filter((o) => o.status === 'new'),
      mine: orders.filter(needsMe),
      all: orders,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orders, pending, me],
  )

  async function take(id: number) {
    setBusy(id)
    setErr('')
    const { error } = await supabase.rpc('take_order', { p_order_id: id })
    if (error) setErr(errText(error))
    else notifyShop('taken', id)
    await load()
    setBusy(null)
  }

  const list = lists[tab]

  return (
    <div className="page">
      <h1>Buyurtmalar</h1>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'free'} className={tab === 'free' ? 'on' : ''} onClick={() => setTab('free')}>
          Bo'sh ({lists.free.length})
        </button>
        <button role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'on' : ''} onClick={() => setTab('mine')}>
          Mening ({lists.mine.length})
        </button>
        <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>
          Hammasi
        </button>
      </div>
      {err && <div className="ban bad">{err}</div>}
      {list.length === 0 && (
        <p className="empty">
          {tab === 'free' ? "Hozircha bo'sh buyurtma yo'q" : tab === 'mine' ? "Sizda faol buyurtma yo'q" : "Bugun buyurtma yo'q"}
        </p>
      )}
      <div className="cards">
        {list.map((o) => {
          const st = STATUS[o.status] ?? { t: o.status, c: 'p-gray' }
          const payWait = pending.some((p) => p.order_id === o.id)
          return (
            <div className="card oc" key={o.id}>
              <Link to={`/buyurtma/${o.id}`} className="oc-link">
                <div className="row">
                  <b className="oc-title">
                    #{o.id} · {o.shop_name}
                  </b>
                  <span className="sp" />
                  <small className="mut">{time(o.created_at)}</small>
                </div>
                {o.shop_address && <div className="mut">{o.shop_address}</div>}
                <div className="row mt6">
                  <span>
                    {o.pieces} dona · ≈ {kg(o.est_weight_kg, 1)} kg
                  </span>
                  <span className="sp" />
                  <b className="nw">≈ {som(o.estimated_total)}</b>
                </div>
                <div className="pills">
                  {o.status !== 'new' && <span className={`pill ${st.c}`}>{st.t}</span>}
                  {payWait && <span className="pill p-yellow">To'lov tasdig'i kutilmoqda</span>}
                  {Number(o.shop_debt) > 0 && <span className="pill p-debt">Qarz: {som(o.shop_debt)}</span>}
                  {o.pending_return_pieces > 0 && o.status !== 'done' && (
                    <span className="pill p-red">↩ {o.pending_return_pieces} dona qaytarish</span>
                  )}
                </div>
              </Link>
              {o.status === 'new' ? (
                <button className="btn" disabled={busy === o.id} onClick={() => take(o.id)}>
                  {busy === o.id ? 'Olinmoqda…' : 'Men olaman'}
                </button>
              ) : (
                <div className="taken">{o.taken_by === me ? 'Siz oldingiz' : `${o.taken_by_name ?? 'Xodim'} oldi`}</div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { supabase, errText } from '../lib/supabase'
import type { Product, Profile, Shop } from '../lib/types'
import { parseNum, som } from '../lib/format'
import { notifyShop } from '../lib/notify'

type Tab = 'products' | 'shops' | 'staff'

export function Manage() {
  const [tab, setTab] = useState<Tab>('products')
  return (
    <div className="page">
      <h1>Boshqaruv</h1>
      <div className="tabs">
        <button className={tab === 'products' ? 'on' : ''} onClick={() => setTab('products')}>
          Mahsulotlar
        </button>
        <button className={tab === 'shops' ? 'on' : ''} onClick={() => setTab('shops')}>
          Do'konlar
        </button>
        <button className={tab === 'staff' ? 'on' : ''} onClick={() => setTab('staff')}>
          Xodimlar
        </button>
      </div>
      {tab === 'products' && <Products />}
      {tab === 'shops' && <Shops />}
      {tab === 'staff' && <Staff />}
    </div>
  )
}

/* ---------------- Mahsulotlar ---------------- */
interface PForm {
  name: string
  price: string
  weight: string
}
const emptyP: PForm = { name: '', price: '', weight: '' }

function Products() {
  const [rows, setRows] = useState<Product[]>([])
  const [edit, setEdit] = useState<number | 'new' | null>(null)
  const [f, setF] = useState<PForm>(emptyP)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('products').select('*').order('sort').order('id')
    if (error) setErr(errText(error))
    setRows((data as Product[]) ?? [])
  }, [])
  useEffect(() => {
    load()
  }, [load])

  function open(p?: Product) {
    setErr('')
    if (p) {
      setEdit(p.id)
      setF({ name: p.name, price: String(p.price_per_kg), weight: String(p.avg_weight_kg) })
    } else {
      setEdit('new')
      setF(emptyP)
    }
  }

  async function save() {
    const row = { name: f.name.trim(), price_per_kg: Math.round(parseNum(f.price)), avg_weight_kg: parseNum(f.weight) }
    if (!row.name || row.price_per_kg <= 0 || row.avg_weight_kg <= 0) {
      setErr("Nomi, 1 kg narxi va 1 dona og'irligini to'g'ri kiriting")
      return
    }
    const { error } =
      edit === 'new'
        ? await supabase.from('products').insert({ ...row, sort: rows.length + 1 })
        : await supabase.from('products').update(row).eq('id', edit as number)
    if (error) return setErr(errText(error))
    setEdit(null)
    load()
  }

  async function toggle(p: Product) {
    const { error } = await supabase.from('products').update({ is_active: !p.is_active }).eq('id', p.id)
    if (error) setErr(errText(error))
    load()
  }

  const form = (
    <div className="card form">
      <label htmlFor="p-name">Nomi</label>
      <input id="p-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <div className="two">
        <div>
          <label htmlFor="p-price">1 kg narxi, so'm</label>
          <input id="p-price" inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
        </div>
        <div>
          <label htmlFor="p-weight">1 dona ≈ kg</label>
          <input id="p-weight" inputMode="decimal" value={f.weight} onChange={(e) => setF({ ...f, weight: e.target.value })} />
        </div>
      </div>
      {parseNum(f.price) > 0 && parseNum(f.weight) > 0 && (
        <small className="mut">1 dona ≈ {som(parseNum(f.price) * parseNum(f.weight))} so'm</small>
      )}
      {err && <div className="ban bad">{err}</div>}
      <div className="row gap">
        <button className="btn" onClick={save}>
          Saqlash
        </button>
        <button className="btn-ghost" onClick={() => setEdit(null)}>
          Bekor qilish
        </button>
      </div>
    </div>
  )

  return (
    <>
      {edit === 'new' ? form : (
        <button className="btn-dash" onClick={() => open()}>
          + Mahsulot qo'shish
        </button>
      )}
      {rows.map((p) =>
        edit === p.id ? (
          <div key={p.id}>{form}</div>
        ) : (
          <div className={`card row ${p.is_active ? '' : 'off'}`} key={p.id}>
            <div className="grow">
              <b>{p.name}</b>
              <div className="mut sm">
                {som(p.price_per_kg)}/kg · 1 dona ≈ {p.avg_weight_kg} kg
              </div>
            </div>
            <button className="btn-sm" onClick={() => open(p)}>
              Tahrirlash
            </button>
            <button className="btn-sm" onClick={() => toggle(p)}>
              {p.is_active ? "O'chirish" : 'Yoqish'}
            </button>
          </div>
        ),
      )}
    </>
  )
}

/* ---------------- Do'konlar ---------------- */
interface SForm {
  name: string
  contact_name: string
  phone: string
  address: string
  opening_debt: string
}
const emptyS: SForm = { name: '', contact_name: '', phone: '', address: '', opening_debt: '0' }

function Shops() {
  const [rows, setRows] = useState<(Shop & { debt: number })[]>([])
  const [edit, setEdit] = useState<number | 'new' | null>(null)
  const [f, setF] = useState<SForm>(emptyS)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const [s, b] = await Promise.all([
      supabase.from('shops').select('*').order('is_active').order('name'),
      supabase.from('shop_balances').select('shop_id, debt'),
    ])
    if (s.error) setErr(errText(s.error))
    const d = new Map(((b.data as { shop_id: number; debt: number }[]) ?? []).map((x) => [x.shop_id, Number(x.debt)]))
    setRows(((s.data as Shop[]) ?? []).map((x) => ({ ...x, debt: d.get(x.id) ?? 0 })))
  }, [])
  useEffect(() => {
    load()
  }, [load])

  function open(s?: Shop) {
    setErr('')
    if (s) {
      setEdit(s.id)
      setF({
        name: s.name,
        contact_name: s.contact_name ?? '',
        phone: s.phone ?? '',
        address: s.address ?? '',
        opening_debt: String(s.opening_debt),
      })
    } else {
      setEdit('new')
      setF(emptyS)
    }
  }

  async function save() {
    const row = {
      name: f.name.trim(),
      contact_name: f.contact_name.trim() || null,
      phone: f.phone.trim() || null,
      address: f.address.trim() || null,
      opening_debt: Math.round(parseNum(f.opening_debt)),
    }
    if (!row.name) return setErr('Do\'kon nomini kiriting')
    if (row.opening_debt < 0) return setErr("Boshlang'ich qarz manfiy bo'lmaydi")
    const { error } =
      edit === 'new'
        ? await supabase.from('shops').insert({ ...row, is_active: true })
        : await supabase.from('shops').update(row).eq('id', edit as number)
    if (error) return setErr(errText(error))
    setEdit(null)
    load()
  }

  async function toggle(s: Shop) {
    const { error } = await supabase.from('shops').update({ is_active: !s.is_active }).eq('id', s.id)
    if (error) setErr(errText(error))
    else if (!s.is_active) notifyShop('shop_approved', s.id)
    load()
  }

  const form = (
    <div className="card form">
      <label htmlFor="s-name">Do'kon nomi</label>
      <input id="s-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <div className="two">
        <div>
          <label htmlFor="s-contact">Mas'ul shaxs</label>
          <input id="s-contact" value={f.contact_name} onChange={(e) => setF({ ...f, contact_name: e.target.value })} />
        </div>
        <div>
          <label htmlFor="s-phone">Telefon</label>
          <input id="s-phone" inputMode="tel" placeholder="+998" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        </div>
      </div>
      <label htmlFor="s-address">Manzil</label>
      <input id="s-address" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
      <label htmlFor="s-debt">Tizimdan oldingi qarzi, so'm</label>
      <input id="s-debt" inputMode="numeric" value={f.opening_debt} onChange={(e) => setF({ ...f, opening_debt: e.target.value })} />
      {err && <div className="ban bad">{err}</div>}
      <div className="row gap">
        <button className="btn" onClick={save}>
          Saqlash
        </button>
        <button className="btn-ghost" onClick={() => setEdit(null)}>
          Bekor qilish
        </button>
      </div>
    </div>
  )

  return (
    <>
      <p className="mut sm">
        Do'kon Telegram botda telefon raqamini yuborganda shu ro'yxatdagi raqam bilan bog'lanadi. Yangi do'kon botdan o'zi ro'yxatdan o'tsa, bu yerda
        "Tasdiqlash"ni bosing.
      </p>
      {edit === 'new' ? form : (
        <button className="btn-dash" onClick={() => open()}>
          + Do'kon qo'shish
        </button>
      )}
      {err && edit === null && <div className="ban bad">{err}</div>}
      {rows.map((s) =>
        edit === s.id ? (
          <div key={s.id}>{form}</div>
        ) : (
          <div className={`card ${s.is_active ? '' : 'pending'}`} key={s.id}>
            <div className="row">
              <div className="grow">
                <b>{s.name}</b>
                <div className="mut sm">{[s.contact_name, s.phone, s.address].filter(Boolean).join(' · ') || "Ma'lumot yo'q"}</div>
                <div className="pills">
                  {!s.is_active && <span className="pill p-yellow">Tasdiqlanmagan</span>}
                  {s.telegram_chat_id ? <span className="pill p-blue">Telegram ulangan</span> : <span className="pill p-gray">Telegram ulanmagan</span>}
                  {s.debt > 0 && <span className="pill p-debt">Qarz: {som(s.debt)}</span>}
                </div>
              </div>
            </div>
            <div className="row gap">
              <button className="btn-sm" onClick={() => open(s)}>
                Tahrirlash
              </button>
              <button className={s.is_active ? 'btn-sm' : 'btn-sm primary'} onClick={() => toggle(s)}>
                {s.is_active ? "O'chirish" : 'Tasdiqlash'}
              </button>
            </div>
          </div>
        ),
      )}
    </>
  )
}

/* ---------------- Xodimlar ---------------- */
function Staff() {
  const [rows, setRows] = useState<Profile[]>([])
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('profiles').select('*').order('role', { ascending: false }).order('full_name')
    if (error) setErr(errText(error))
    setRows((data as Profile[]) ?? [])
  }, [])
  useEffect(() => {
    load()
  }, [load])

  async function toggle(p: Profile) {
    const { error } = await supabase.from('profiles').update({ is_active: !p.is_active }).eq('id', p.id)
    if (error) setErr(errText(error))
    load()
  }

  return (
    <>
      <div className="card info">
        Yangi kuryer qo'shish: Supabase Dashboard → Authentication → Users → <b>Add user</b> (email va parol). U avtomatik kuryer bo'lib qo'shiladi va shu ro'yxatda
        chiqadi.
      </div>
      {err && <div className="ban bad">{err}</div>}
      {rows.map((p) => (
        <div className={`card row ${p.is_active ? '' : 'off'}`} key={p.id}>
          <div className="grow">
            <b>{p.full_name}</b>
            <div className="mut sm">{p.role === 'owner' ? 'Ega' : 'Kuryer'}</div>
          </div>
          {p.role !== 'owner' && (
            <button className="btn-sm" onClick={() => toggle(p)}>
              {p.is_active ? "O'chirish" : 'Yoqish'}
            </button>
          )}
        </div>
      ))}
    </>
  )
}

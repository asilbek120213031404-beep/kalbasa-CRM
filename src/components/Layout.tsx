import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'
import { supabase } from '../lib/supabase'
import { som } from '../lib/format'

export function Layout() {
  const { profile, isOwner, signOut } = useAuth()
  const [cash, setCash] = useState<number | null>(null)

  useEffect(() => {
    if (!profile) return
    const load = () =>
      supabase
        .from('staff_cash')
        .select('cash_on_hand')
        .eq('staff_id', profile.id)
        .maybeSingle()
        .then(({ data }) => setCash(Number(data?.cash_on_hand ?? 0)))
    load()
    const ch = supabase
      .channel('my-cash')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, load)
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [profile])

  return (
    <div className="app">
      <header className="top">
        <div className="top-in">
          <div>
            <div className="who">{profile?.full_name}</div>
            <small>{isOwner ? 'Ega' : 'Kuryer'}</small>
          </div>
          <div className="sp" />
          {cash !== null && (
            <div className="cash" title="Qo'lingizdagi naqd pul">
              <small>Qo'limda</small>
              <b>{som(cash)}</b>
            </div>
          )}
          <button className="ghost-w" onClick={signOut}>
            Chiqish
          </button>
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
      <nav className="nav">
        <NavLink to="/" end>
          Jadval
        </NavLink>
        {isOwner && <NavLink to="/hisobot">Hisobot</NavLink>}
        {isOwner && <NavLink to="/boshqaruv">Boshqaruv</NavLink>}
      </nav>
    </div>
  )
}

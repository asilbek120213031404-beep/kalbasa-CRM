import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { MiniOrder } from './mini/MiniOrder'
import { MiniReturn } from './mini/MiniReturn'
import './mini/mini.css'
import { AuthProvider, useAuth } from './auth'
import { configured } from './lib/supabase'
import { Layout } from './components/Layout'
import { Login } from './pages/Login'
import { Board } from './pages/Board'
import { OrderPage } from './pages/OrderPage'
import { Report } from './pages/Report'
import { Manage } from './pages/Manage'

function OwnerOnly({ children }: { children: ReactNode }) {
  const { isOwner } = useAuth()
  return isOwner ? <>{children}</> : <Navigate to="/" replace />
}

function Gate() {
  const { session, profile, loading, signOut } = useAuth()
  if (loading) return <p className="empty">Yuklanmoqda…</p>
  if (!session) return <Login />
  if (!profile || !profile.is_active)
    return (
      <div className="login">
        <div className="card login-card">
          <h1>Kirish yopiq</h1>
          <p className="mut">Bu hisob xodim sifatida faol emas. Egaga murojaat qiling.</p>
          <button className="btn" onClick={signOut}>
            Chiqish
          </button>
        </div>
      </div>
    )
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Board />} />
        <Route path="buyurtma/:id" element={<OrderPage />} />
        <Route path="hisobot" element={<OwnerOnly><Report /></OwnerOnly>} />
        <Route path="boshqaruv" element={<OwnerOnly><Manage /></OwnerOnly>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

// Do'konlar uchun Telegram Mini App (xodim logini talab qilinmaydi)
function Mini() {
  useEffect(() => {
    document.body.style.background = 'var(--tg-theme-bg-color, #fff)'
  }, [])
  return (
    <div className="mini-root">
      <Routes>
        <Route path="order" element={<MiniOrder />} />
        <Route path="return" element={<MiniReturn />} />
        <Route path="*" element={<Navigate to="order" replace />} />
      </Routes>
    </div>
  )
}

export default function App() {
  if (!configured)
    return (
      <div className="login">
        <div className="card login-card">
          <h1>Sozlash kerak</h1>
          <p className="mut">
            <code>web/.env</code> faylini yarating va <code>VITE_SUPABASE_URL</code>, <code>VITE_SUPABASE_ANON_KEY</code> qiymatlarini yozing
            (namuna: <code>.env.example</code>).
          </p>
        </div>
      </div>
    )
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/mini/*" element={<Mini />} />
        <Route
          path="*"
          element={
            <AuthProvider>
              <Gate />
            </AuthProvider>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}

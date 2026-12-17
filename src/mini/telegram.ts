// Telegram Mini App SDK (index.html dagi telegram-web-app.js) uchun minimal turlar
interface MainButton {
  setText(t: string): void
  show(): void
  hide(): void
  enable(): void
  disable(): void
  showProgress(leaveActive?: boolean): void
  hideProgress(): void
  onClick(cb: () => void): void
  offClick(cb: () => void): void
}
interface WebApp {
  initData: string
  ready(): void
  expand(): void
  close(): void
  MainButton: MainButton
  HapticFeedback?: { impactOccurred(s: 'light' | 'medium'): void; notificationOccurred(s: 'success' | 'error'): void }
  showAlert?(msg: string, cb?: () => void): void
}
declare global {
  interface Window {
    Telegram?: { WebApp: WebApp }
  }
}

export const tgApp: WebApp | null = window.Telegram?.WebApp?.initData ? window.Telegram.WebApp : null

const URL_ = import.meta.env.VITE_SUPABASE_URL as string
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

const ERR: Record<string, string> = {
  shop_not_found: "Do'kon topilmadi. Botda /start ni bosing.",
  shop_inactive: "Do'koningiz hali tasdiqlanmagan.",
  bad_init_data: 'Ilovani bot ichidagi tugma orqali qayta oching.',
  empty_order: 'Kamida bitta mahsulot tanlang.',
}

export async function shopApi<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch(`${URL_}/functions/v1/shop-api`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: KEY,
      authorization: `Bearer ${KEY}`,
      'x-init-data': tgApp?.initData ?? '',
    },
    body: JSON.stringify({ action, ...payload }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) {
    const code = String(j.error ?? r.status)
    throw new Error(Object.keys(ERR).find((k) => code.includes(k)) ? ERR[Object.keys(ERR).find((k) => code.includes(k))!] : 'Xatolik: ' + code)
  }
  return j as T
}

export interface MiniProduct {
  id: number
  name: string
  price_per_kg: number
  avg_weight_kg: number
  image_url: string | null
}
export interface MiniInit {
  shop: { name: string; address: string | null }
  debt: number
  products: MiniProduct[]
  recent: number[]
}

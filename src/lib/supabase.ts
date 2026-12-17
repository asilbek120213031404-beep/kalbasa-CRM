import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configured = Boolean(url && key)

export const supabase = createClient(url ?? 'http://localhost', key ?? 'missing', {
  auth: { persistSession: true, autoRefreshToken: true },
})

// Bazadagi xato kodlarini o'zbekchaga o'giramiz
const ERRORS: Record<string, string> = {
  already_taken: "Bu buyurtmani boshqa xodim olib bo'ldi",
  cannot_release: "Buyurtmani qaytarib bo'lmaydi",
  not_your_order: 'Bu buyurtma sizniki emas',
  bad_status: "Buyurtma holati o'zgargan, sahifani yangilang",
  weights_missing: "Barcha mahsulotlarning aniq og'irligini kiriting",
  returns_exceed: "Qaytarish summasi qarz va buyurtma summasidan katta bo'lib qoldi",
  owner_only: 'Buni faqat ega qila oladi',
  forbidden: "Ruxsat yo'q",
  already_processed: "Bu to'lov allaqachon ko'rib chiqilgan",
  bad_amount: "Summa noto'g'ri",
  amount_exceeds_debt: 'Summa qarzdan katta',
  'Invalid login credentials': "Email yoki parol noto'g'ri",
}

export function errText(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e)
  for (const k of Object.keys(ERRORS)) if (msg.includes(k)) return ERRORS[k]
  return msg
}

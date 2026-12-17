import { supabase } from './supabase'

export type NotifyKind = 'taken' | 'priced' | 'payment' | 'shop_approved'

// Do'konga Telegram orqali xabar yuborish. Xato bo'lsa ham asosiy amal to'xtamaydi.
export async function notifyShop(kind: NotifyKind, id: number): Promise<void> {
  try {
    const { error } = await supabase.functions.invoke('telegram-bot', { body: { notify: kind, id } })
    if (error) console.warn('notify', kind, error)
  } catch (e) {
    console.warn('notify', kind, e)
  }
}

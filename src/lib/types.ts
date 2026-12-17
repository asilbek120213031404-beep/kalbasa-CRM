export type Role = 'owner' | 'courier'
export type OrderStatus = 'new' | 'taken' | 'priced' | 'confirmed' | 'done' | 'cancelled'
export type PayMethod = 'cash' | 'card' | 'credit'
export type PayStatus = 'pending' | 'confirmed' | 'rejected'

export interface Profile {
  id: string
  full_name: string
  role: Role
  phone: string | null
  is_active: boolean
}

export interface Product {
  id: number
  name: string
  price_per_kg: number
  avg_weight_kg: number
  image_url: string | null
  is_active: boolean
  sort: number
}

export interface Shop {
  id: number
  name: string
  contact_name: string | null
  phone: string | null
  address: string | null
  telegram_chat_id: number | null
  opening_debt: number
  is_active: boolean
}

export interface BoardOrder {
  id: number
  shop_id: number
  status: OrderStatus
  note: string | null
  estimated_total: number
  taken_by: string | null
  taken_at: string | null
  items_total: number | null
  returns_total: number | null
  order_total: number | null
  debt_included: boolean
  debt_at_pricing: number | null
  grand_total: number | null
  rejected_count: number
  priced_at: string | null
  confirmed_at: string | null
  done_at: string | null
  created_at: string
  shop_name: string
  shop_address: string | null
  shop_phone: string | null
  shop_debt: number
  taken_by_name: string | null
  pieces: number
  est_weight_kg: number
  pending_return_pieces: number
}

export interface OrderItem {
  id: number
  product_id: number
  qty: number
  price_per_kg: number
  est_weight_kg: number
  actual_weight_kg: number | null
  amount: number | null
  products: { name: string } | null
}

export interface ReturnRow {
  id: number
  product_id: number
  qty: number
  status: 'pending' | 'collected' | 'cancelled'
  order_id: number | null
  weight_kg: number | null
  amount: number | null
  products: { name: string; price_per_kg: number } | null
}

export interface Payment {
  id: number
  shop_id: number
  order_id: number | null
  method: 'cash' | 'card'
  amount: number
  collected_by: string | null
  status: PayStatus
  created_at: string
  confirmed_at: string | null
}

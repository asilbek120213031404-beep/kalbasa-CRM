import { useEffect, useRef } from 'react'
import { tgApp } from './telegram'

export function Stepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const tap = (v: number) => {
    tgApp?.HapticFeedback?.impactOccurred('light')
    onChange(Math.max(0, v))
  }
  return (
    <div className="stepper">
      <button onClick={() => tap(value - 1)} disabled={value === 0} aria-label={`${label}: kamaytirish`}>
        −
      </button>
      <span aria-live="polite">{value}</span>
      <button onClick={() => tap(value + 1)} aria-label={`${label}: ko'paytirish`}>
        +
      </button>
    </div>
  )
}

// Telegram'ning pastki ko'k tugmasi. text=null bo'lsa yashiriladi.
// eslint-disable-next-line react-refresh/only-export-components
export function useMainButton(text: string | null, onClick: () => void) {
  const cb = useRef(onClick)
  cb.current = onClick

  useEffect(() => {
    if (!tgApp) return
    const handler = () => cb.current()
    tgApp.MainButton.onClick(handler)
    return () => {
      tgApp?.MainButton.offClick(handler)
      tgApp?.MainButton.hide()
    }
  }, [])

  useEffect(() => {
    if (!tgApp) return
    if (text) {
      tgApp.MainButton.setText(text)
      tgApp.MainButton.show()
    } else tgApp.MainButton.hide()
  }, [text])
}

export function NotInTelegram() {
  return (
    <div className="mini center">
      <h1>Telegram orqali oching</h1>
      <p className="hint">Bu sahifa do'konlar uchun. Uni Telegram botdagi "Buyurtma berish" tugmasi orqali oching.</p>
    </div>
  )
}

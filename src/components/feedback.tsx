import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, CircleAlert } from 'lucide-react'

interface ToastItem {
  id: number
  text: string
  tone: 'ok' | 'error'
}
const ToastCtx = createContext<(text: string, tone?: 'ok' | 'error') => void>(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)
  const push = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    const id = ++seq.current
    setItems((l) => [...l.slice(-2), { id, text, tone }])
    window.setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 4200)
  }, [])
  const value = useMemo(() => push, [push])
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite" aria-atomic="false">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}>
            {t.tone === 'ok' ? <CheckCircle2 size={16} aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

/** Hộp thoại dùng <dialog> gốc: tự khoá focus, Esc để đóng, trả focus về nút mở. */
export function Sheet({
  label,
  onClose,
  variant = 'side',
  wide = false,
  guard,
  children,
}: {
  label: string
  onClose: () => void
  variant?: 'side' | 'center' | 'palette'
  wide?: boolean // hộp thoại rộng (phiếu nhiều dòng)
  guard?: () => boolean // trả false → không đóng khi bấm Esc / bấm ra ngoài (vd. phiếu đang nhập dở)
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    const opener = document.activeElement as HTMLElement | null
    if (!d.open) d.showModal()
    document.documentElement.classList.add('scroll-lock')
    return () => {
      document.documentElement.classList.remove('scroll-lock')
      opener?.focus?.()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      // lớp "sheet-<kiểu>" (KHÔNG dùng "side" trần: trùng lớp thanh bên .side của AppShell → nhận nhầm kiểu + view-transition-name)
      className={`sheet sheet-${variant}${wide ? ' wide' : ''}`}
      aria-label={label}
      onClose={onClose}
      onCancel={(e) => {
        if (guard && !guard()) e.preventDefault()
      }}
      onClick={(e) => {
        if (e.target === ref.current && (!guard || guard())) ref.current?.close()
      }}
    >
      <div className="sheet-body">{children}</div>
    </dialog>
  )
}

export function useCountUp(target: number, ms = 650) {
  const [v, setV] = useState(target)
  const first = useRef(true)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || !first.current) {
      setV(target)
      return
    }
    first.current = false
    const t0 = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      setV(target * (1 - Math.pow(1 - p, 4))) // ease-out quart
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    setV(0)
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return v
}

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

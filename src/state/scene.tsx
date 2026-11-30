import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

/**
 * Cảnh theo giờ thực tại Việt Nam (GMT+7, không có giờ mùa hè):
 *  - dawn  (bình minh)  05:00–06:59
 *  - day   (ban ngày)   07:00–16:59
 *  - dusk  (hoàng hôn)  17:00–18:59
 *  - night (ban đêm)    19:00–04:59
 * Chế độ "auto": sáng cho bình minh/ban ngày, tối cho hoàng hôn/ban đêm.
 */
export type Phase = 'dawn' | 'day' | 'dusk' | 'night'
export type ThemePref = 'auto' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

export const PHASE_LABEL: Record<Phase, string> = {
  dawn: 'Bình minh',
  day: 'Ban ngày',
  dusk: 'Hoàng hôn',
  night: 'Ban đêm',
}

const KEY_THEME = 'stockwise.theme'
const OFFSET_MS = 7 * 3600 * 1000

export function vnNow(ms = Date.now()) {
  const d = new Date(ms + OFFSET_MS) // đọc bằng getUTC* = giờ GMT+7
  return { h: d.getUTCHours(), m: d.getUTCMinutes() }
}

export function phaseOf(h: number): Phase {
  if (h >= 5 && h < 7) return 'dawn'
  if (h >= 7 && h < 17) return 'day'
  if (h >= 17 && h < 19) return 'dusk'
  return 'night'
}

export const autoTheme = (p: Phase): Theme => (p === 'dawn' || p === 'day' ? 'light' : 'dark')

// Cho phép xem thử một buổi: ?phase=dusk (chỉ để kiểm tra giao diện)
function phaseOverride(): Phase | null {
  try {
    const p = new URLSearchParams(window.location.search).get('phase')
    return p === 'dawn' || p === 'day' || p === 'dusk' || p === 'night' ? p : null
  } catch {
    return null
  }
}

function loadPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY_THEME)
    if (v === 'light' || v === 'dark' || v === 'auto') return v
  } catch {
    /* bỏ qua */
  }
  return 'auto'
}

interface Scene {
  phase: Phase
  time: string // HH:MM theo GMT+7
  pref: ThemePref
  theme: Theme
  setPref: (p: ThemePref) => void
  toggleTheme: () => void
}

const Ctx = createContext<Scene | null>(null)

export function SceneProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState(() => vnNow())
  const [pref, setPrefState] = useState<ThemePref>(loadPref)
  const forced = useMemo(phaseOverride, [])

  // Cập nhật đồng hồ đúng đầu mỗi phút
  useEffect(() => {
    let t = 0
    const tick = () => {
      setNow(vnNow())
      t = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 50)
    }
    t = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 50)
    const onVis = () => document.visibilityState === 'visible' && setNow(vnNow())
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearTimeout(t)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  const phase = forced ?? phaseOf(now.h)
  const theme: Theme = pref === 'auto' ? autoTheme(phase) : pref
  const time = `${String(now.h).padStart(2, '0')}:${String(now.m).padStart(2, '0')}`

  useEffect(() => {
    const el = document.documentElement
    el.dataset.theme = theme
    el.dataset.phase = phase
    el.style.colorScheme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0a1322' : '#eef2f7')
  }, [theme, phase])

  const setPref = useCallback((p: ThemePref) => {
    setPrefState(p)
    try {
      localStorage.setItem(KEY_THEME, p)
    } catch {
      /* bỏ qua */
    }
  }, [])

  const toggleTheme = useCallback(() => setPref(theme === 'dark' ? 'light' : 'dark'), [theme, setPref])

  const value = useMemo(() => ({ phase, time, pref, theme, setPref, toggleTheme }), [phase, time, pref, theme, setPref, toggleTheme])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useScene() {
  const c = useContext(Ctx)
  if (!c) throw new Error('SceneProvider missing')
  return c
}

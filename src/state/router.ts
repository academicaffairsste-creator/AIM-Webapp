import { startTransition, useCallback, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

// Router băm (hash) tối giản: URL phản ánh trang + bộ lọc → chia sẻ, nút Back, mở tab mới đều chạy.
export type PageKey = 'home' | 'dashboard' | 'inventory' | 'transactions' | 'alerts' | 'settings'

export const PAGES: PageKey[] = ['home', 'dashboard', 'inventory', 'transactions', 'alerts', 'settings']

export type Params = Record<string, string>

export interface Route {
  page: PageKey
  params: Params
}

let cachedHash = ''
let cachedRoute: Route = { page: 'home', params: {} }

function parse(hash: string): Route {
  if (hash === cachedHash) return cachedRoute
  const raw = hash.replace(/^#\/?/, '')
  const [p0, query = ''] = raw.split('?')
  const path = p0 === 'analytics' ? 'dashboard' : p0 // tên cũ (trước 2026-11-26) → link/bookmark cũ vẫn chạy
  const page = (PAGES as string[]).includes(path) ? (path as PageKey) : 'home'
  const params: Params = {}
  new URLSearchParams(query).forEach((v, k) => {
    params[k] = v
  })
  cachedHash = hash
  cachedRoute = { page, params }
  return cachedRoute
}

// ---------- Một trình nghe hashchange chung + hiệu ứng chuyển trang (View Transitions API) ----------
const listeners = new Set<() => void>()
let lastPage: PageKey = typeof window === 'undefined' ? 'home' : parse(window.location.hash).page

type VTDoc = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }

function notify() {
  listeners.forEach((l) => l())
}

// Việc cần chạy ĐÚNG LÚC trang mới được vẽ (cùng một lượt cập nhật) – ví dụ đăng xuất: xoá phiên cùng lúc về trang chủ
// để không loé màn hình đăng nhập của trang cũ trong lúc chuyển cảnh.
let afterNav: (() => void) | null = null
export function runWithNavigation(fn: () => void) {
  afterNav = fn
}
function settle() {
  notify()
  const f = afterNav
  afterNav = null
  f?.()
}

function onHashChange() {
  const next = parse(window.location.hash).page
  const prev = lastPage
  lastPage = next
  const doc = document as VTDoc
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Chỉ chạy hiệu ứng khi ĐỔI TRANG (lọc/sắp xếp trong cùng trang thì cập nhật ngay)
  if (next === prev || reduce || !doc.startViewTransition) {
    settle()
    return
  }
  // to-app: trang chủ → nghiệp vụ · to-home: ngược lại · in-app: giữa các trang nghiệp vụ
  const kind = prev === 'home' ? 'to-app' : next === 'home' ? 'to-home' : 'in-app'
  const root = document.documentElement
  root.dataset.vt = kind
  const t = doc.startViewTransition(() => flushSync(settle))
  t.finished.finally(() => {
    if (root.dataset.vt === kind) delete root.dataset.vt
  })
}

function subscribe(cb: () => void) {
  if (listeners.size === 0) window.addEventListener('hashchange', onHashChange, { passive: true })
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
    if (listeners.size === 0) window.removeEventListener('hashchange', onHashChange)
  }
}

export function href(page: PageKey, params: Params = {}): string {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString()
  return `#/${page === 'home' ? '' : page}${q ? `?${q}` : ''}`
}

export function useRoute() {
  const route = useSyncExternalStore(
    subscribe,
    () => parse(window.location.hash),
    () => parse(''),
  )
  const navigate = useCallback((page: PageKey, params: Params = {}, opts: { replace?: boolean } = {}) => {
    const next = href(page, params)
    startTransition(() => {
      if (opts.replace) window.history.replaceState(null, '', next)
      else window.location.hash = next
      // replaceState không phát hashchange → báo thủ công
      if (opts.replace) window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
  }, [])
  return { ...route, navigate }
}

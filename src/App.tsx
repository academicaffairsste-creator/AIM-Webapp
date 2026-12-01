import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { LogIn, LogOut, Search, ShieldOff, SlidersHorizontal } from 'lucide-react'
import { ROLE_LABEL, useAuth } from './state/auth'
import { CommandPalette } from './components/CommandPalette'
import { ToastProvider } from './components/feedback'
import { HelmSwitch } from './components/HelmSwitch'
import { LangToggle } from './components/LangToggle'
import { AppShell } from './components/AppShell'
import { useStore } from './state/store'
import { href, useRoute, type PageKey } from './state/router'
import Home from './pages/Home'

export type { PageKey } from './state/router'

// Tách bundle theo trang + preload khi hover/focus
const loaders = {
  dashboard: () => import('./pages/Dashboard'),
  inventory: () => import('./pages/Inventory'),
  transactions: () => import('./pages/Transactions'),
  alerts: () => import('./pages/Alerts'),
  settings: () => import('./pages/SettingsPage'),
}
const Dashboard = lazy(loaders.dashboard)
const Inventory = lazy(loaders.inventory)
const Transactions = lazy(loaders.transactions)
const Alerts = lazy(loaders.alerts)
const SettingsPage = lazy(loaders.settings)
const Login = lazy(() => import('./pages/Login'))
const preload = (p: PageKey) => {
  if (p !== 'home') void loaders[p]()
}

// Menu trên trang chủ (landing)
const NAV: { key: PageKey; label: string }[] = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'transactions', label: 'Transactions' },
  { key: 'alerts', label: 'Alerts' },
]
const TITLES: Record<PageKey, string> = {
  home: 'FMCG inventory management',
  dashboard: 'Dashboard',
  inventory: 'Inventory',
  transactions: 'Transactions',
  alerts: 'Alerts',
  settings: 'Settings',
}

function NoAccess({ role }: { role: string }) {
  return (
    <div className="card no-access">
      <ShieldOff size={28} aria-hidden="true" />
      <h1 className="h-page" lang="en">
        No access
      </h1>
      <p className="muted">
        Tài khoản <b>{role}</b> không được phép mở trang này. Liên hệ quản trị nếu cần thêm quyền.
      </p>
      <a className="btn primary" href={href('dashboard')}>
        Về Dashboard
      </a>
    </div>
  )
}

function PageFallback() {
  return (
    <div aria-busy="true">
      <p className="visually-hidden" role="status">
        Đang tải…
      </p>
      <div className="skeleton" style={{ width: '32%', height: 18 }} />
      <div className="skeleton" style={{ width: '55%', height: 44, marginTop: 16 }} />
      <div className="skeleton" style={{ height: 320, marginTop: 28 }} />
    </div>
  )
}

export default function App() {
  const { page, params, navigate } = useRoute()
  const { totals } = useStore()
  const { user, canPage, logout } = useAuth()
  // Đăng xuất → sang thẳng màn hình đăng nhập (route dashboard khi chưa đăng nhập sẽ hiện Login)
  const signOut = () => {
    logout()
    window.history.pushState(null, '', href('dashboard'))
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  const [palette, setPalette] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const first = useRef(true)

  const go = useCallback(
    (p: PageKey, sku?: string) => {
      navigate(p, sku ? { sku } : {})
      window.scrollTo({ top: 0 })
    },
    [navigate],
  )

  // Ctrl/⌘ + K mở tìm nhanh
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Đổi trang: cập nhật tiêu đề + chuyển focus vào nội dung
  useEffect(() => {
    document.title = `${TITLES[page]} · StockWise`
    if (first.current) {
      first.current = false
      return
    }
    mainRef.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [page])

  const skip = (
    <a
      className="skip-link"
      href="#main"
      onClick={(e) => {
        e.preventDefault()
        mainRef.current?.focus()
      }}
    >
      Bỏ qua điều hướng
    </a>
  )
  const paletteEl = palette ? <CommandPalette onClose={() => setPalette(false)} go={go} /> : null

  // ---------- Trang chủ: landing tràn màn hình, menu đè lên video ----------
  if (page === 'home') {
    return (
      <ToastProvider>
        <div className="app">
          {skip}
          <div className="frame is-home">
            <header className="nav">
              <a className="brand" href={href('home')} aria-label="StockWise, về trang chủ" translate="no">
                STOCKWISE
              </a>
              <nav className="nav-links" aria-label="Chính">
                {NAV.map((n) => (
                  <a key={n.key} href={href(n.key)} onPointerEnter={() => preload(n.key)} onFocus={() => preload(n.key)}>
                    {n.label}
                    {n.key === 'alerts' && totals.critical > 0 ? (
                      <span className="pill-count" aria-label={`${totals.critical} nghiêm trọng`}>
                        {totals.critical}
                      </span>
                    ) : null}
                  </a>
                ))}
              </nav>
              <div className="nav-right">
                <LangToggle />
                <HelmSwitch />
                <button className="nav-search" onClick={() => setPalette(true)} aria-label="Tìm nhanh (Ctrl K)">
                  <Search size={15} aria-hidden="true" />
                  <kbd>Ctrl&nbsp;K</kbd>
                </button>
                {!user || canPage('settings') ? (
                  <a className="nav-icon" href={href('settings')} aria-label="Settings" onPointerEnter={() => preload('settings')}>
                    <SlidersHorizontal size={16} aria-hidden="true" />
                  </a>
                ) : null}
                {/* Tài khoản: đã đăng nhập → nút đăng xuất (ở lại trang chủ); chưa → mở màn hình đăng nhập */}
                {user ? (
                  <button type="button" className="nav-search nav-account" onClick={signOut} aria-label={`Sign out ${user.username}`} lang="en">
                    <span className="nav-avatar" aria-hidden="true" data-role={user.role}>
                      {user.initials}
                    </span>
                    <LogOut size={15} aria-hidden="true" />
                    <span className="nav-account-label">Sign out</span>
                  </button>
                ) : (
                  <a className="nav-search nav-account" href={href('dashboard')} lang="en" onPointerEnter={() => preload('dashboard')}>
                    <LogIn size={15} aria-hidden="true" />
                    <span className="nav-account-label">Sign in</span>
                  </a>
                )}
              </div>
            </header>
            <main id="main" ref={mainRef} tabIndex={-1} className="page-anim">
              <Home />
            </main>
          </div>
          <footer className="foot">
            <p className="foot-left" lang="en">
              <span className="foot-line" aria-hidden="true" />
              Inventory management for FMCG supply chains
            </p>
            <p className="kicker foot-right" translate="no">
              StockWise / FMCG
            </p>
          </footer>
          {paletteEl}
        </div>
      </ToastProvider>
    )
  }

  // ---------- Chưa đăng nhập: màn hình đăng nhập (đăng nhập xong ở lại đúng trang) ----------
  if (!user) {
    return (
      <Suspense fallback={null}>
        <Login />
      </Suspense>
    )
  }

  // ---------- Trang nghiệp vụ: khung dashboard (thanh bên + thanh trên) ----------
  const allowed = canPage(page)
  return (
    <ToastProvider>
      {skip}
      <AppShell page={page} critical={totals.critical} onSearch={() => setPalette(true)} preload={preload} mainRef={mainRef}>
        <Suspense key={page} fallback={<PageFallback />}>
          {!allowed ? <NoAccess role={ROLE_LABEL[user.role]} /> : null}
          {allowed && page === 'dashboard' ? <Dashboard go={go} /> : null}
          {allowed && page === 'inventory' ? <Inventory sku={params.sku ?? null} /> : null}
          {allowed && page === 'transactions' ? <Transactions presetSku={params.sku} /> : null}
          {allowed && page === 'alerts' ? <Alerts go={go} /> : null}
          {allowed && page === 'settings' ? <SettingsPage /> : null}
        </Suspense>
      </AppShell>
      {paletteEl}
    </ToastProvider>
  )
}

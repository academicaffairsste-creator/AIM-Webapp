import type { ReactNode, Ref } from 'react'
import { ArrowLeftRight, Bell, Boxes, Database, LayoutDashboard, LogOut, Search, Settings, Upload, type LucideIcon } from 'lucide-react'
import { HelmSwitch } from './HelmSwitch'
import { LangToggle } from './LangToggle'
import { href, runWithNavigation, type PageKey } from '../state/router'
import { ROLE_LABEL, useAuth } from '../state/auth'

const MENU: { key: PageKey; label: string; icon: LucideIcon }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'inventory', label: 'Inventory', icon: Boxes },
  { key: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { key: 'alerts', label: 'Alerts', icon: Bell },
]

/**
 * Khung ứng dụng cho các trang nghiệp vụ (theo layout dashboard mẫu):
 * thanh bên trái (logo · menu · Tham số · thẻ dữ liệu) + thanh trên (tìm kiếm · sáng/tối · chuông · người dùng).
 */
export function AppShell({
  page,
  critical,
  onSearch,
  preload,
  mainRef,
  children,
}: {
  page: PageKey
  critical: number
  onSearch: () => void
  preload: (p: PageKey) => void
  mainRef: Ref<HTMLElement>
  children: ReactNode
}) {
  const { user, can, canPage, logout } = useAuth()
  // Đăng xuất → về trang chủ (không dừng ở trang nghiệp vụ rồi nhảy ra màn hình đăng nhập)
  const signOut = () => {
    runWithNavigation(logout)
    window.history.pushState(null, '', href('home'))
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  return (
    <div className="shell">
      <aside className="side" aria-label="Thanh bên">
        <a className="side-brand" href={href('home')} aria-label="StockWise, về trang chủ" translate="no">
          <span className="side-logo" aria-hidden="true">
            <Boxes size={17} />
          </span>
          <span className="side-brand-text">STOCKWISE</span>
        </a>
        <nav className="side-nav" aria-label="Chính" lang="en">
          {MENU.filter((n) => canPage(n.key)).map((n) => (
            <a
              key={n.key}
              href={href(n.key)}
              className="side-link"
              aria-current={page === n.key ? 'page' : undefined}
              onPointerEnter={() => preload(n.key)}
              onFocus={() => preload(n.key)}
            >
              <n.icon size={18} aria-hidden="true" />
              <span className="side-label">{n.label}</span>
              {n.key === 'alerts' && critical > 0 ? (
                <span className="pill-count" aria-label={`${critical} nghiêm trọng`}>
                  {critical}
                </span>
              ) : null}
            </a>
          ))}
        </nav>
        <div className="side-foot">
          {canPage('settings') ? (
            <a
              href={href('settings')}
              className="side-link"
              lang="en"
              aria-current={page === 'settings' ? 'page' : undefined}
              onPointerEnter={() => preload('settings')}
            >
              <Settings size={18} aria-hidden="true" />
              <span className="side-label">Settings</span>
            </a>
          ) : null}
          {can('txn:import') ? (
          <div className="side-card">
            <span className="side-card-ico" aria-hidden="true">
              <Database size={16} />
            </span>
            <b>Dữ liệu mẫu</b>
            <p>Đang dùng dữ liệu minh hoạ lưu trên trình duyệt. Nhập CSV để dùng số liệu thật.</p>
            <a className="btn sm primary" href={href('transactions')}>
              <Upload size={14} aria-hidden="true" /> Nhập CSV
            </a>
          </div>
          ) : null}
        </div>
      </aside>

      <div className="shell-main">
        <header className="topbar">
          <button type="button" className="top-search" onClick={onSearch} aria-label="Tìm nhanh trang hoặc SKU (Ctrl K)">
            <Search size={16} aria-hidden="true" />
            <span>Tìm SKU, trang…</span>
            <kbd>Ctrl&nbsp;K</kbd>
          </button>
          <div className="top-right">
            <LangToggle />
            <HelmSwitch />
            <a className="icon-btn bell" href={href('alerts')} aria-label={`Cảnh báo${critical ? `, ${critical} nghiêm trọng` : ''}`}>
              <Bell size={17} aria-hidden="true" />
              {critical > 0 ? <i className="bell-dot" aria-hidden="true" /> : null}
            </a>
            {user ? (
              <div className="user-chip">
                <span className="avatar" aria-hidden="true" data-role={user.role}>
                  {user.initials}
                </span>
                <span className="user-meta">
                  <b>{user.name}</b>
                  <small>
                    {ROLE_LABEL[user.role]} · {user.site}
                  </small>
                </span>
                <button type="button" className="icon-btn user-out" onClick={signOut} aria-label={`Đăng xuất ${user.username}`} title="Đăng xuất">
                  <LogOut size={15} aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        </header>
        <main id="main" ref={mainRef} tabIndex={-1} className="shell-content page-anim">
          {children}
        </main>
      </div>
    </div>
  )
}

import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { Sheet } from './feedback'
import { useStore } from '../state/store'
import type { PageKey } from '../state/router'
import { useAuth } from '../state/auth'

const PAGE_ITEMS: { page: PageKey; label: string; hint: string }[] = [
  { page: 'home', label: 'Home', hint: 'Trang chủ' },
  { page: 'dashboard', label: 'Dashboard', hint: 'Phân tích – biểu đồ và chỉ số (Analytics)' },
  { page: 'inventory', label: 'Inventory', hint: 'Tồn kho – danh sách SKU' },
  { page: 'transactions', label: 'Transactions', hint: 'Xuất nhập – tạo phiếu, import CSV' },
  { page: 'alerts', label: 'Alerts', hint: 'Cảnh báo – việc cần làm hôm nay' },
  { page: 'settings', label: 'Settings', hint: 'Tham số – ngưỡng và công thức' },
]

interface Item {
  key: string
  label: string
  hint: string
  run: () => void
}

// Palette mở/đóng tức thì (thao tác bàn phím tần suất cao → không animation)
export function CommandPalette({ onClose, go }: { onClose: () => void; go: (p: PageKey, sku?: string) => void }) {
  const { products } = useStore()
  const { user, canPage } = useAuth()
  const [q, setQ] = useState('')
  const dq = useDeferredValue(q)
  const [active, setActive] = useState(0)
  const listId = useId()
  const listRef = useRef<HTMLUListElement>(null)

  const items = useMemo<Item[]>(() => {
    const s = dq.trim().toLowerCase()
    // tìm cả tên tiếng Anh lẫn tiếng Việt; chỉ hiện trang tài khoản được phép mở (chưa đăng nhập → hiện hết, sẽ hỏi đăng nhập)
    const pages = PAGE_ITEMS.filter((p) => (!user || canPage(p.page)) && (!s || `${p.label} ${p.hint}`.toLowerCase().includes(s))).map((p) => ({
      key: `p-${p.page}`,
      label: p.label,
      hint: p.hint,
      run: () => go(p.page),
    }))
    const skus = (s ? products.filter((p) => (p.name + p.sku).toLowerCase().includes(s)) : []).slice(0, 8).map((p) => ({
      key: `s-${p.sku}`,
      label: p.name,
      hint: `${p.sku} · ${p.category}`,
      run: () => go('inventory', p.sku),
    }))
    return [...pages, ...skus]
  }, [dq, products, go, user, canPage])

  useEffect(() => setActive(0), [dq])
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const choose = (i: Item | undefined) => {
    if (!i) return
    onClose()
    i.run()
  }

  return (
    <Sheet label="Tìm nhanh" variant="palette" onClose={onClose}>
      <div className="pal-input">
        <Search size={16} aria-hidden="true" />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={items[active] ? `${listId}-${active}` : undefined}
          aria-label="Tìm trang hoặc SKU"
          name="palette"
          autoComplete="off"
          spellCheck={false}
          placeholder="Tìm trang hoặc SKU…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(items.length - 1, a + 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(0, a - 1))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              choose(items[active])
            }
          }}
        />
        <kbd>Esc</kbd>
      </div>
      <ul id={listId} ref={listRef} role="listbox" aria-label="Kết quả" className="pal-list">
        {items.map((it, i) => (
          <li
            key={it.key}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            onMouseMove={() => setActive(i)}
            onClick={() => choose(it)}
          >
            <span>{it.label}</span>
            <small>{it.hint}</small>
          </li>
        ))}
        {!items.length && <li className="pal-empty">Không có kết quả cho “{dq}”. Thử mã SKU hoặc tên nhóm khác.</li>}
      </ul>
    </Sheet>
  )
}

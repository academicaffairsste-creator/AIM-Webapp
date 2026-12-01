import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { PageKey } from './router'

/**
 * TÀI KHOẢN & PHÂN QUYỀN (chỉ ở phía trình duyệt – mức demo).
 * Không có backend nên đây KHÔNG phải bảo mật thật: người rành kỹ thuật vẫn đọc được dữ liệu trong localStorage.
 * Mật khẩu lưu dạng SHA-256("stockwise:<user>:<pass>") để không nằm nguyên văn trong mã nguồn (trừ tài khoản thử TEST_ACCOUNT, cố ý hiện trên màn hình đăng nhập).
 * Muốn bảo mật thật: cần máy chủ xác thực + API trả dữ liệu theo quyền.
 */
export type Role = 'admin' | 'purchasing' | 'storekeeper'

export type Perm =
  | 'page:dashboard'
  | 'page:inventory'
  | 'page:transactions'
  | 'page:alerts'
  | 'page:settings'
  | 'txn:in' // tạo phiếu nhập
  | 'txn:out' // tạo phiếu xuất
  | 'txn:import' // import CSV phiếu
  | 'see:discount' // xem giá niêm yết, chiết khấu, NCC trên phiếu
  | 'sku:add' // thêm SKU mới

const PERMS: Record<Role, Perm[]> = {
  admin: ['page:dashboard', 'page:inventory', 'page:transactions', 'page:alerts', 'page:settings', 'txn:in', 'txn:out', 'txn:import', 'see:discount', 'sku:add'],
  // Thu mua: chỉ tạo phiếu NHẬP (kèm NCC, giá, chiết khấu) + xem phân tích chiết khấu
  purchasing: ['page:dashboard', 'page:inventory', 'page:transactions', 'page:alerts', 'txn:in', 'see:discount'],
  // Thủ kho (team kho): tạo phiếu XUẤT kho (phiếu nhập do Thu mua tạo – 2026-11-26), KHÔNG thấy bất cứ thứ gì về chiết khấu
  storekeeper: ['page:dashboard', 'page:inventory', 'page:transactions', 'page:alerts', 'txn:out', 'txn:import'],
}

export const ROLE_LABEL: Record<Role, string> = { admin: 'Quản trị', purchasing: 'Thu mua', storekeeper: 'Thủ kho' }

export interface Account {
  username: string
  name: string
  role: Role
  initials: string
  site: string
  hash: string
}

export const ACCOUNTS: Account[] = [
  { username: 'admin', name: 'Quản trị hệ thống', role: 'admin', initials: 'AD', site: 'Toàn quyền', hash: '259786d9a868f27b5ca779928ed3c1ec115eb8669e92a8910e054c17d9dab417' },
  { username: 'thumua', name: 'Nhân viên thu mua', role: 'purchasing', initials: 'TM', site: 'Phòng mua hàng', hash: '0193004689ad398995d69572d6d2087eba81e32cd10ced28b172f4b22fd6f8a0' },
  { username: 'thukho', name: 'Thủ kho', role: 'storekeeper', initials: 'TK', site: 'Kho trung tâm HCM', hash: 'ba396d76adcb77cc74dd08c6c97d0167ca668c22c8cc078dcf0b1b1c18dc7005' },
]

/**
 * Tài khoản THỬ hiển thị sẵn trên màn hình đăng nhập (tên + mật khẩu) cho người dùng thử.
 * Các tài khoản khác vẫn dùng được nhưng KHÔNG hiển thị ở đâu trên giao diện.
 * Đổi tài khoản thử: sửa 2 dòng dưới (tài khoản phải có trong ACCOUNTS và đúng mật khẩu).
 */
export const TEST_ACCOUNT = { username: 'admin', password: 'Admin@123' } as const

const KEY = 'stockwise.session.v1'

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// "Ghi nhớ đăng nhập" → localStorage (giữ sau khi đóng trình duyệt); không ghi nhớ → sessionStorage (mất khi đóng tab)
function loadUser(): Account | null {
  try {
    const u = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY)
    return ACCOUNTS.find((a) => a.username === u) ?? null
  } catch {
    return null
  }
}

function clearSession() {
  try {
    localStorage.removeItem(KEY)
    sessionStorage.removeItem(KEY)
  } catch {
    /* bỏ qua */
  }
}

interface Auth {
  user: Account | null
  can: (p: Perm) => boolean
  canPage: (p: PageKey) => boolean
  login: (username: string, password: string, remember?: boolean) => Promise<boolean>
  logout: () => void
}

const Ctx = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Account | null>(loadUser)

  const login = useCallback(async (username: string, password: string, remember = true) => {
    const u = username.trim().toLowerCase()
    const acc = ACCOUNTS.find((a) => a.username === u)
    if (!acc || (await sha256(`stockwise:${u}:${password}`)) !== acc.hash) return false
    clearSession()
    try {
      ;(remember ? localStorage : sessionStorage).setItem(KEY, acc.username)
    } catch {
      /* bỏ qua */
    }
    setUser(acc)
    return true
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setUser(null)
  }, [])

  const value = useMemo<Auth>(() => {
    const perms = new Set(user ? PERMS[user.role] : [])
    const can = (p: Perm) => perms.has(p)
    return { user, can, canPage: (p) => p === 'home' || can(`page:${p}` as Perm), login, logout }
  }, [user, login, logout])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('AuthProvider missing')
  return c
}

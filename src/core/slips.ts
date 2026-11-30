/**
 * PHIẾU NHẬP / XUẤT KHO: gom các dòng giao dịch (Txn) cùng số chứng từ thành một phiếu.
 * - Phiếu XUẤT: đơn giá = giá vốn sản phẩm → giá trị xuất kho.
 * - Phiếu NHẬP: đơn giá = giá niêm yết NCC, trừ % chiết khấu → giá trị phải trả (chưa có giá thì dùng giá vốn).
 * Số phiếu tự sinh: PX-yymmdd-nnn (xuất) · PN-yymmdd-nnn (nhập).
 */
import type { Product, Txn, TxnType } from './types'
import { iso } from './format'

export interface SlipLine {
  sku: string
  name: string
  unit: string
  qty: number
  price: number // đơn giá dùng để tính tiền
  discountPct: number // 0..1 (chỉ phiếu nhập)
  gross: number // qty × price
  amount: number // sau chiết khấu
}

export interface Slip {
  ref: string
  type: TxnType
  date: string
  partner?: string // nơi nhận (xuất)
  supplier?: string // nhà cung cấp (nhập)
  by?: string // username người lập
  lines: SlipLine[]
  totalQty: number
  gross: number
  discount: number
  total: number
}

export const SLIP_PREFIX: Record<TxnType, string> = { IN: 'PN', OUT: 'PX' }
export const SLIP_TITLE: Record<TxnType, string> = { IN: 'PHIẾU NHẬP KHO', OUT: 'PHIẾU XUẤT KHO' }

/** Số phiếu mới không trùng phiếu đã có: PX-261126-001 */
export function newSlipNo(type: TxnType, txns: Txn[], date = new Date()): string {
  const d = iso(date).slice(2).replaceAll('-', '')
  const prefix = `${SLIP_PREFIX[type]}-${d}-`
  const used = new Set(txns.filter((t) => t.ref?.startsWith(prefix)).map((t) => t.ref))
  for (let i = 1; i < 1000; i++) {
    const no = prefix + String(i).padStart(3, '0')
    if (!used.has(no)) return no
  }
  return prefix + String(Date.now() % 1000).padStart(3, '0')
}

export function slipLine(p: Product, qty: number, type: TxnType, listPrice?: number, discountPct?: number): SlipLine {
  const price = type === 'IN' && listPrice ? listPrice : p.cost
  const disc = type === 'IN' ? (discountPct ?? 0) : 0
  const gross = qty * price
  return { sku: p.sku, name: p.name, unit: p.unit, qty, price, discountPct: disc, gross, amount: gross * (1 - disc) }
}

function totals(lines: SlipLine[]) {
  const gross = lines.reduce((a, l) => a + l.gross, 0)
  const total = lines.reduce((a, l) => a + l.amount, 0)
  return { totalQty: lines.reduce((a, l) => a + l.qty, 0), gross, discount: gross - total, total }
}

/** Dựng phiếu từ danh sách dòng (dùng cả khi xem lại phiếu cũ lẫn ngay sau khi ghi) */
export function makeSlip(head: Omit<Slip, 'lines' | 'totalQty' | 'gross' | 'discount' | 'total'>, lines: SlipLine[]): Slip {
  return { ...head, lines, ...totals(lines) }
}

/** Gom toàn bộ giao dịch có số chứng từ thành phiếu – mới nhất trước */
export function buildSlips(txns: Txn[], products: Product[]): Slip[] {
  const pmap = new Map(products.map((p) => [p.sku, p]))
  const m = new Map<string, { head: Omit<Slip, 'lines' | 'totalQty' | 'gross' | 'discount' | 'total'>; lines: SlipLine[]; last: number }>()
  txns.forEach((t, i) => {
    if (!t.ref) return
    const p = pmap.get(t.sku)
    if (!p) return
    const key = `${t.type}|${t.ref}`
    const s = m.get(key) ?? { head: { ref: t.ref, type: t.type, date: t.date, partner: t.partner, supplier: t.supplier, by: t.by }, lines: [], last: i }
    s.lines.push(slipLine(p, t.qty, t.type, t.listPrice, t.discountPct))
    s.last = i
    m.set(key, s)
  })
  return [...m.values()].toSorted((a, b) => b.last - a.last).map((s) => makeSlip(s.head, s.lines))
}

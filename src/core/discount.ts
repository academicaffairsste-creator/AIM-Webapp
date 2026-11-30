/** Phân tích CHIẾT KHẤU MUA HÀNG (chỉ dành cho Admin + Thu mua) – từ phiếu nhập có listPrice/discountPct. */
import type { Product, Txn } from './types'
import { addDays, iso } from './format'

export interface DiscountLine {
  key: string
  label: string
  gross: number // giá trị theo giá niêm yết
  discount: number // số tiền được giảm
  rate: number // discount / gross
  qty: number
  receipts: number
}

const add = (m: Map<string, DiscountLine>, key: string, label: string, t: Txn) => {
  const gross = t.qty * (t.listPrice ?? 0)
  const disc = gross * (t.discountPct ?? 0)
  const cur = m.get(key) ?? { key, label, gross: 0, discount: 0, rate: 0, qty: 0, receipts: 0 }
  cur.gross += gross
  cur.discount += disc
  cur.qty += t.qty
  cur.receipts++
  m.set(key, cur)
}
const finish = (m: Map<string, DiscountLine>) => [...m.values()].map((l) => ({ ...l, rate: l.gross ? l.discount / l.gross : 0 }))

/** Phiếu nhập có thông tin giá trong khoảng ngày */
export function purchaseLines(txns: Txn[], from: string, to: string) {
  return txns.filter((t) => t.type === 'IN' && t.listPrice && t.date >= from && t.date <= to)
}

export function discountSummary(lines: Txn[]) {
  const gross = lines.reduce((a, t) => a + t.qty * (t.listPrice ?? 0), 0)
  const discount = lines.reduce((a, t) => a + t.qty * (t.listPrice ?? 0) * (t.discountPct ?? 0), 0)
  return { gross, discount, net: gross - discount, rate: gross ? discount / gross : 0, receipts: lines.length }
}

export function bySupplier(lines: Txn[]) {
  const m = new Map<string, DiscountLine>()
  for (const t of lines) add(m, t.supplier ?? '—', t.supplier ?? '—', t)
  return finish(m).toSorted((a, b) => b.discount - a.discount)
}

export function byCategory(lines: Txn[], products: Product[]) {
  const cat = new Map(products.map((p) => [p.sku, p.category]))
  const m = new Map<string, DiscountLine>()
  for (const t of lines) {
    const c = cat.get(t.sku) ?? '—'
    add(m, c, c, t)
  }
  return finish(m).toSorted((a, b) => b.discount - a.discount)
}

/** Theo tuần (n tuần gần nhất): tiền chiết khấu + tỉ lệ bình quân */
export function weeklyDiscount(txns: Txn[], now: Date, weeks = 12) {
  const rows = Array.from({ length: weeks }, (_, i) => {
    const s = addDays(now, -(weeks - i) * 7 + 1)
    return { start: iso(s), end: iso(addDays(s, 6)), label: `${s.getDate()}/${s.getMonth() + 1}`, gross: 0, discount: 0, rate: 0 }
  })
  for (const t of txns) {
    if (t.type !== 'IN' || !t.listPrice) continue
    const r = rows.find((w) => t.date >= w.start && t.date <= w.end)
    if (!r) continue
    r.gross += t.qty * t.listPrice
    r.discount += t.qty * t.listPrice * (t.discountPct ?? 0)
  }
  for (const r of rows) r.rate = r.gross ? (r.discount / r.gross) * 100 : 0
  return rows
}

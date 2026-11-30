/**
 * MÃ VẠCH EAN-13 cho sản phẩm.
 * - Product.barcode (nếu khai báo, vd. in trên bao bì thật) được ưu tiên.
 * - Chưa khai báo → tự sinh ỔN ĐỊNH từ mã SKU: "893" (tiền tố GS1 Việt Nam) + 9 số băm từ SKU + số kiểm tra.
 *   Cùng SKU luôn ra cùng mã → dữ liệu cũ trên trình duyệt không cần làm lại.
 * - Máy quét cầm tay (USB/Bluetooth) hoạt động như bàn phím: gõ dãy số rồi Enter → findByCode() tra ra sản phẩm.
 */
import type { Product } from './types'

/** Số kiểm tra EAN-13 cho 12 chữ số đầu */
export function ean13Check(d12: string): number {
  let s = 0
  for (let i = 0; i < 12; i++) s += Number(d12[i]) * (i % 2 ? 3 : 1)
  return (10 - (s % 10)) % 10
}

export function isValidEan13(code: string): boolean {
  return /^\d{13}$/.test(code) && ean13Check(code.slice(0, 12)) === Number(code[12])
}

/** FNV-1a 32-bit – băm chuỗi ổn định, không phụ thuộc trình duyệt */
function fnv1a(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}

export function barcodeOf(p: Pick<Product, 'sku' | 'barcode'>): string {
  if (p.barcode) return p.barcode
  const d12 = '893' + String(fnv1a(p.sku.toUpperCase()) % 1_000_000_000).padStart(9, '0')
  return d12 + ean13Check(d12)
}

/**
 * Tra sản phẩm từ chuỗi người dùng quét/gõ: mã vạch → mã SKU → "SKU – tên" (chọn từ gợi ý) → tên chứa chuỗi (chỉ khi duy nhất).
 */
export function findByCode(products: Product[], raw: string): Product | null {
  const q = raw.trim()
  if (!q) return null
  const up = q.toUpperCase()
  return (
    products.find((p) => barcodeOf(p) === q) ??
    products.find((p) => p.sku.toUpperCase() === up) ??
    products.find((p) => up.startsWith(p.sku.toUpperCase() + ' ')) ??
    (() => {
      const lo = q.toLowerCase()
      const hits = products.filter((p) => p.name.toLowerCase().includes(lo))
      return hits.length === 1 ? hits[0] : null
    })()
  )
}

export interface Product {
  sku: string
  name: string
  category: string
  unit: string
  cost: number // giá vốn / đơn vị (VND)
  shelfLife: number // hạn dùng (ngày)
  leadTime: number // lead time (ngày)
  leadTimeStd: number // độ lệch chuẩn lead time (ngày)
  packSize: number // quy cách đặt hàng tối thiểu (bội số)
  supplier: string
  brand?: string // thương hiệu
  storage?: Storage // điều kiện bảo quản
  barcode?: string // mã vạch EAN-13 trên bao bì; trống → tự sinh từ SKU (core/barcode.ts)
}

export type Storage = 'ambient' | 'chilled' | 'frozen'
export const STORAGE_LABEL: Record<Storage, string> = { ambient: 'Thường', chilled: 'Mát (2–8°C)', frozen: 'Đông lạnh (≤ -18°C)' }

export type TxnType = 'IN' | 'OUT'

export interface Txn {
  id: string
  date: string // yyyy-mm-dd
  sku: string
  type: TxnType
  qty: number
  ref?: string // số chứng từ: PO-… (nhập) / SO-… (xuất); nhiều dòng cùng ref = cùng 1 phiếu
  partner?: string // nơi nhận hàng của phiếu XUẤT (khách hàng / cửa hàng)
  by?: string // tài khoản lập phiếu (username)
  // Chỉ phiếu NHẬP (mua hàng): giá niêm yết của NCC và % chiết khấu được hưởng
  supplier?: string
  listPrice?: number // VND / đơn vị trước chiết khấu
  discountPct?: number // 0..1
}

export interface Settings {
  windowDays: number // kỳ phân tích
  serviceLevel: number // mức phục vụ (0-1)
  reviewDays: number // chu kỳ rà soát đặt hàng
  fastTurnover: number // vòng quay/năm >= => Fast
  slowTurnover: number // vòng quay/năm < => Slow
  deadDays: number // không xuất >= n ngày => Không luân chuyển
  overstockDays: number // DOH > n => tồn dư
  nearExpiryPct: number // % hạn dùng còn lại <= => cận date
  ageWarnDays: number // tuổi tồn > n ngày => cảnh báo
}

export type MoveClass = 'FAST' | 'MEDIUM' | 'SLOW' | 'DEAD'
export type Level = 'critical' | 'warning' | 'info'

export interface Batch {
  receivedOn: string
  expiry: string
  qty: number
  age: number
  daysToExpiry: number
  lifeLeftPct: number
}

export interface Alert {
  level: Level
  code: string
  title: string
  detail: string
  action: string
}

export interface SkuMetrics {
  product: Product
  onHand: number
  value: number
  avgDaily: number
  stdDaily: number
  outQty: number
  outValue: number
  avgInventory: number // đơn vị
  turnover: number // vòng/năm
  doh: number // days on hand
  class: MoveClass
  abc: 'A' | 'B' | 'C'
  avgAge: number
  oldestAge: number
  daysSinceLastOut: number
  safetyStock: number
  reorderPoint: number
  orderUpTo: number
  suggestOrder: number
  batches: Batch[]
  ageBuckets: number[] // giá trị theo bucket tuổi
  nearExpiryQty: number
  expiredQty: number
  atRiskQty: number
  alerts: Alert[]
  recommendations: string[]
  status: Level | 'ok'
}

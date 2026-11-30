/**
 * Vận tải (Air / Road / Sea) – DỮ LIỆU MẪU suy ra từ phiếu nhập/xuất.
 * Mỗi phiếu được gán phương thức + tuyến một cách tất định (băm theo id), gom theo ngày thành chuyến,
 * rồi tính chi phí theo từng loại phí của phương thức. Lịch chạy tương lai sinh từ lịch định kỳ của tuyến.
 * Khi có dữ liệu vận tải thật, thay `buildShipments` / `buildSchedule` bằng dữ liệu nhập vào – phần tổng hợp giữ nguyên.
 */
import type { Product, Txn, TxnType } from './types'
import { addDays, diffDays, iso, parseISO } from './format'

export type Mode = 'AIR' | 'ROAD' | 'SEA'
export const MODES: Mode[] = ['AIR', 'ROAD', 'SEA']
export const MODE_LABEL: Record<Mode, string> = { AIR: 'Air', ROAD: 'Road', SEA: 'Sea' }

export type ShipStatus = 'delivered' | 'delayed' | 'transit' | 'scheduled'
export const SHIP_STATUS_LABEL: Record<ShipStatus, string> = {
  delivered: 'Đã giao',
  delayed: 'Giao trễ',
  transit: 'Đang chạy',
  scheduled: 'Lên lịch',
}

export interface Lane {
  id: string
  mode: Mode
  dir: TxnType // IN = về kho, OUT = rời kho
  from: string
  to: string
  km: number
  transit: number // ngày vận chuyển chuẩn
  intl: boolean // quốc tế → có phí thông quan
  weekdays: number[] // lịch chạy định kỳ (0 = CN)
}

export const LANES: Lane[] = [
  // Đường bộ
  { id: 'R1', mode: 'ROAD', dir: 'IN', from: 'Bình Dương', to: 'Kho HCM', km: 35, transit: 1, intl: false, weekdays: [1, 2, 3, 4, 5, 6] },
  { id: 'R2', mode: 'ROAD', dir: 'IN', from: 'Long An', to: 'Kho HCM', km: 50, transit: 1, intl: false, weekdays: [1, 3, 5] },
  { id: 'R3', mode: 'ROAD', dir: 'OUT', from: 'Kho HCM', to: 'Hà Nội', km: 1720, transit: 3, intl: false, weekdays: [1, 3, 5] },
  { id: 'R4', mode: 'ROAD', dir: 'OUT', from: 'Kho HCM', to: 'Đà Nẵng', km: 960, transit: 2, intl: false, weekdays: [2, 4, 6] },
  { id: 'R5', mode: 'ROAD', dir: 'OUT', from: 'Kho HCM', to: 'Cần Thơ', km: 170, transit: 1, intl: false, weekdays: [1, 2, 3, 4, 5, 6] },
  // Đường biển
  { id: 'S1', mode: 'SEA', dir: 'IN', from: 'Thượng Hải', to: 'Cát Lái', km: 3150, transit: 9, intl: true, weekdays: [2] },
  { id: 'S2', mode: 'SEA', dir: 'IN', from: 'Singapore', to: 'Cát Lái', km: 1150, transit: 4, intl: true, weekdays: [5] },
  { id: 'S3', mode: 'SEA', dir: 'OUT', from: 'Cát Lái', to: 'Hải Phòng', km: 1650, transit: 5, intl: false, weekdays: [1] },
  // Hàng không
  { id: 'A1', mode: 'AIR', dir: 'IN', from: 'Bangkok', to: 'Tân Sơn Nhất', km: 740, transit: 1, intl: true, weekdays: [1, 4] },
  { id: 'A2', mode: 'AIR', dir: 'IN', from: 'Seoul', to: 'Tân Sơn Nhất', km: 3600, transit: 1, intl: true, weekdays: [3] },
  { id: 'A3', mode: 'AIR', dir: 'OUT', from: 'Tân Sơn Nhất', to: 'Nội Bài', km: 1160, transit: 1, intl: false, weekdays: [2, 5] },
]
const LANE = new Map(LANES.map((l) => [l.id, l]))
export const laneName = (id: string) => {
  const l = LANE.get(id)
  return l ? `${l.from} → ${l.to}` : id
}

export interface CostLine {
  key: string
  label: string
  amount: number
}

export interface Shipment {
  id: string
  mode: Mode
  lane: string
  dir: TxnType
  depart: string
  eta: string // ngày đến dự kiến
  arrived?: string // ngày đến thực tế (đã giao)
  status: ShipStatus
  units: number
  kg: number
  value: number
  costs: CostLine[]
  cost: number
}

const KG_PER_UNIT = 12 // khối lượng TB 1 đơn vị (thùng) FMCG

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}

/**
 * Chọn phương thức theo quy mô lô (giống thực tế):
 *  - Air: chỉ lô rất nhỏ, gấp (≤ 15 đv) – cước cao theo kg
 *  - Sea: chỉ lô lớn (nhập ≥ 300 đv, chuyển kho bắc ≥ 400 đv) – rẻ theo đơn vị nhưng tính trọn container
 *  - Road: còn lại (phần lớn)
 */
function pickMode(t: Txn): Mode {
  const r = hash(t.id + t.sku)
  if (t.qty <= 15 && r < (t.type === 'IN' ? 0.3 : 0.15)) return 'AIR'
  if (t.type === 'IN' && t.qty >= 300 && r < 0.6) return 'SEA'
  if (t.type === 'OUT' && t.qty >= 400 && r < 0.2) return 'SEA'
  return 'ROAD'
}

function pickLane(mode: Mode, dir: TxnType, key: string): Lane {
  const opts = LANES.filter((l) => l.mode === mode && l.dir === dir)
  return opts[Math.floor(hash(key) * opts.length) % opts.length]
}

/** Chi phí một chuyến theo loại phí – đơn giá tham khảo (VND), làm tròn nghìn */
export function costOf(mode: Mode, lane: Lane, kg: number, value: number, seed: string): CostLine[] {
  const r = (k: number) => Math.round(k / 1000) * 1000
  if (mode === 'AIR') {
    const rate = lane.intl ? 48000 : 30000
    const freight = kg * rate
    return [
      { key: 'freight', label: 'Cước bay', amount: r(freight) },
      { key: 'fuel', label: 'Phụ phí nhiên liệu', amount: r(freight * 0.22) },
      { key: 'handling', label: 'Soi chiếu & bốc xếp', amount: r(kg * 2500 + 300000) },
      { key: 'customs', label: 'Thông quan', amount: lane.intl ? r(1800000 + value * 0.002) : 0 },
      { key: 'insurance', label: 'Bảo hiểm', amount: r(value * 0.003) },
      { key: 'lastmile', label: 'Giao chặng cuối', amount: 450000 },
    ].filter((c) => c.amount > 0)
  }
  if (mode === 'ROAD') {
    // tính theo tấn·km (xe ghép hàng cho lô nhỏ, tối thiểu 0,5 tấn); tài xế theo số xe cần dùng
    const tons = Math.max(0.5, kg / 1000)
    const trucks = Math.max(1, Math.ceil(kg / 8000))
    const tkm = tons * lane.km
    return [
      { key: 'freight', label: 'Cước xe', amount: r(tkm * 1500 + 250000) },
      { key: 'fuel', label: 'Nhiên liệu', amount: r(tkm * 520) },
      { key: 'toll', label: 'Phí cầu đường (BOT)', amount: r(trucks * lane.km * 1400 * Math.min(1, tons / 8)) },
      { key: 'driver', label: 'Tài xế & phụ xe', amount: r(trucks * lane.transit * 700000 * Math.min(1, tons / 8)) },
      { key: 'handling', label: 'Bốc xếp', amount: r(kg * 120) },
      { key: 'insurance', label: 'Bảo hiểm', amount: r(value * 0.001) },
    ]
  }
  const teu = Math.max(1, Math.ceil(kg / 14000))
  const ocean = teu * (lane.intl ? 18000000 : 7000000)
  const ddDays = Math.floor(hash(seed + 'dd') * 4) // 0–3 ngày lưu bãi
  return [
    { key: 'freight', label: 'Cước biển', amount: r(ocean) },
    { key: 'baf', label: 'Phụ phí nhiên liệu (BAF)', amount: r(ocean * 0.15) },
    { key: 'thc', label: 'Phí xếp dỡ cảng (THC)', amount: r(teu * 2800000) },
    { key: 'customs', label: 'Thông quan', amount: lane.intl ? r(2500000 + value * 0.0015) : 0 },
    { key: 'trucking', label: 'Kéo container nội địa', amount: r(teu * 3200000) },
    { key: 'dd', label: 'Lưu bãi / lưu container', amount: r(ddDays * teu * 800000) },
    { key: 'insurance', label: 'Bảo hiểm', amount: r(value * 0.0015) },
  ].filter((c) => c.amount > 0)
}

/** Gom phiếu thành chuyến (theo ngày + tuyến), tính trạng thái và chi phí */
export function buildShipments(products: Product[], txns: Txn[], now: Date): Shipment[] {
  const cost = new Map(products.map((p) => [p.sku, p.cost]))
  const groups = new Map<string, { lane: Lane; date: string; units: number; value: number }>()
  for (const t of txns) {
    const mode = pickMode(t)
    const lane = pickLane(mode, t.type, t.date + t.sku)
    const k = `${t.date}|${lane.id}`
    const g = groups.get(k) ?? { lane, date: t.date, units: 0, value: 0 }
    g.units += t.qty
    g.value += t.qty * (cost.get(t.sku) ?? 0)
    groups.set(k, g)
  }
  const out: Shipment[] = []
  let n = 0
  for (const [k, g] of [...groups].sort((a, b) => (a[1].date < b[1].date ? -1 : 1))) {
    const { lane } = g
    // phiếu IN ghi ngày hàng về kho → ngày khởi hành lùi lại theo thời gian vận chuyển
    const departD = g.lane.dir === 'IN' ? addDays(parseISO(g.date), -lane.transit) : parseISO(g.date)
    const etaD = addDays(departD, lane.transit)
    const late = hash(k + 'late') < (lane.mode === 'SEA' ? 0.18 : lane.mode === 'ROAD' ? 0.08 : 0.06)
    const lateDays = late ? 1 + Math.floor(hash(k + 'n') * (lane.mode === 'SEA' ? 4 : 2)) : 0
    const arriveD = addDays(etaD, lateDays)
    const kg = g.units * KG_PER_UNIT
    const status: ShipStatus = diffDays(arriveD, now) <= 0 ? (late ? 'delayed' : 'delivered') : 'transit'
    const costs = costOf(lane.mode, lane, kg, g.value, k)
    n++
    out.push({
      id: `${lane.mode[0]}${String(n).padStart(5, '0')}`,
      mode: lane.mode,
      lane: lane.id,
      dir: lane.dir,
      depart: iso(departD),
      eta: iso(etaD),
      arrived: status === 'transit' ? undefined : iso(arriveD),
      status,
      units: g.units,
      kg,
      value: g.value,
      costs,
      cost: costs.reduce((a, c) => a + c.amount, 0),
    })
  }
  return out
}

export interface ScheduledRun {
  id: string
  mode: Mode
  lane: string
  depart: string
  eta: string
  units: number // sản lượng dự kiến (TB các chuyến cùng tuyến)
}

/** Lịch chạy định kỳ cho `days` ngày tới, sản lượng dự kiến = trung bình lịch sử của tuyến */
export function buildSchedule(history: Shipment[], now: Date, days = 35): ScheduledRun[] {
  const avg = new Map<string, number>()
  for (const l of LANES) {
    const hs = history.filter((s) => s.lane === l.id)
    avg.set(l.id, hs.length ? Math.round(hs.reduce((a, s) => a + s.units, 0) / hs.length) : 0)
  }
  const runs: ScheduledRun[] = []
  for (let i = 1; i <= days; i++) {
    const d = addDays(now, i)
    for (const l of LANES) {
      if (!l.weekdays.includes(d.getDay())) continue
      runs.push({ id: `${l.id}-${iso(d)}`, mode: l.mode, lane: l.id, depart: iso(d), eta: iso(addDays(d, l.transit)), units: avg.get(l.id) ?? 0 })
    }
  }
  return runs
}

// ---------- Tổng hợp cho trang Phân tích ----------

export interface ModeSummary {
  shipments: number
  units: number
  cost: number
  value: number
  onTime: number // tỉ lệ 0..1 trên các chuyến đã giao
  costPerUnit: number
  inTransit: number
}

export function summarize(list: Shipment[]): ModeSummary {
  const done = list.filter((s) => s.status === 'delivered' || s.status === 'delayed')
  const units = list.reduce((a, s) => a + s.units, 0)
  const cost = list.reduce((a, s) => a + s.cost, 0)
  return {
    shipments: list.length,
    units,
    cost,
    value: list.reduce((a, s) => a + s.value, 0),
    onTime: done.length ? done.filter((s) => s.status === 'delivered').length / done.length : 1,
    costPerUnit: units ? cost / units : 0,
    inTransit: list.filter((s) => s.status === 'transit').length,
  }
}

export function inRange(list: Shipment[], from: Date, to: Date) {
  const a = iso(from)
  const b = iso(to)
  return list.filter((s) => s.depart >= a && s.depart <= b)
}

/** Cộng chi phí theo loại (giữ nhãn của loại đầu tiên gặp) – sắp giảm dần */
export function costBreakdown(list: Shipment[]): CostLine[] {
  const m = new Map<string, CostLine>()
  for (const s of list)
    for (const c of s.costs) {
      const cur = m.get(c.key)
      if (cur) cur.amount += c.amount
      else m.set(c.key, { ...c })
    }
  return [...m.values()].toSorted((a, b) => b.amount - a.amount)
}

export interface LaneStat {
  lane: string
  mode: Mode
  shipments: number
  units: number
  cost: number
  avgTransit: number
  onTime: number
}

export function laneStats(list: Shipment[]): LaneStat[] {
  const by = new Map<string, Shipment[]>()
  for (const s of list) by.set(s.lane, [...(by.get(s.lane) ?? []), s])
  return [...by].map(([lane, ss]) => {
    const done = ss.filter((s) => s.arrived)
    return {
      lane,
      mode: ss[0].mode,
      shipments: ss.length,
      units: ss.reduce((a, s) => a + s.units, 0),
      cost: ss.reduce((a, s) => a + s.cost, 0),
      avgTransit: done.length ? done.reduce((a, s) => a + diffDays(parseISO(s.arrived!), parseISO(s.depart)), 0) / done.length : 0,
      onTime: done.length ? done.filter((s) => s.status === 'delivered').length / done.length : 1,
    }
  }).toSorted((a, b) => b.units - a.units)
}

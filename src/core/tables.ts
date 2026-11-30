/**
 * Bảng dữ liệu theo MÔ HÌNH SAO (star schema): DIM = mô tả, FACT = sự kiện/đo lường, nối bằng khoá *_key.
 * Thuần TypeScript (không React/DOM) → dùng chung cho script xuất CSV (scripts/export-data.ts)
 * và cho trình duyệt đồng bộ về data/raw khi chạy dev server.
 */
import type { Product, SkuMetrics, Txn } from './types'
import type { Shipment } from './logistics'
import { LANES, MODE_LABEL, MODES } from './logistics'
import { SUPPLIERS, listPriceOf } from './seed'
import { iso, parseISO } from './format'
import { CLASS_LABEL } from './engine'
import { barcodeOf } from './barcode'

type Row = Record<string, string | number | boolean | null | undefined>
export interface Table {
  name: string
  kind: 'dim' | 'fact'
  description: string
  rows: Row[]
}

const dateKey = (d: string) => Number(d.replaceAll('-', ''))
const r2 = (n: number) => Math.round(n * 100) / 100

export function buildTables(input: { products: Product[]; txns: Txn[]; shipments: Shipment[]; metrics: SkuMetrics[]; now: Date }): Table[] {
  const { products, txns, shipments, metrics, now } = input

  // ---------- DIM ----------
  const cats = [...new Set(products.map((p) => p.category))]
  const catKey = new Map(cats.map((c, i) => [c, i + 1]))
  const dimCategory = cats.map((c, i) => ({ category_key: i + 1, category_code: products.find((p) => p.category === c)?.sku.split('-')[0] ?? '', category_name: c }))

  const supNames = [...new Set([...SUPPLIERS.map((s) => s.name), ...products.map((p) => p.supplier)])]
  const supKey = new Map(supNames.map((s, i) => [s, i + 1]))
  const dimSupplier = supNames.map((n, i) => {
    const p = SUPPLIERS.find((s) => s.name === n)
    return {
      supplier_key: i + 1,
      supplier_name: n,
      region: p?.region ?? '',
      base_discount_pct: p ? r2(p.base * 100) : null,
      volume_threshold_qty: p?.volQty ?? null,
      volume_bonus_pct: p ? r2(p.volBonus * 100) : null,
      promo_months: p ? p.promoMonths.map((m) => m + 1).join('|') : '',
      promo_bonus_pct: p ? r2(p.promoBonus * 100) : null,
      payment_days: p?.paymentDays ?? null,
    }
  })

  const prodKey = new Map(products.map((p, i) => [p.sku, i + 1]))
  const dimProduct = products.map((p, i) => ({
    product_key: i + 1,
    sku: p.sku,
    barcode: barcodeOf(p),
    product_name: p.name,
    brand: p.brand ?? '',
    category_key: catKey.get(p.category),
    supplier_key: supKey.get(p.supplier),
    unit: p.unit,
    standard_cost: p.cost,
    list_price: listPriceOf(p.cost),
    shelf_life_days: p.shelfLife,
    lead_time_days: p.leadTime,
    lead_time_std_days: p.leadTimeStd,
    order_multiple: p.packSize,
    storage: p.storage ?? 'ambient',
  }))

  const allDates = new Set<string>()
  for (const t of txns) allDates.add(t.date)
  for (const s of shipments) {
    allDates.add(s.depart)
    allDates.add(s.eta)
    if (s.arrived) allDates.add(s.arrived)
  }
  allDates.add(iso(now))
  const dimDate = [...allDates].sort().map((d) => {
    const dt = parseISO(d)
    const jan1 = new Date(dt.getFullYear(), 0, 1)
    return {
      date_key: dateKey(d),
      date: d,
      day: dt.getDate(),
      month: dt.getMonth() + 1,
      quarter: Math.floor(dt.getMonth() / 3) + 1,
      year: dt.getFullYear(),
      weekday: dt.getDay() === 0 ? 7 : dt.getDay(), // 1 = Thứ 2 … 7 = CN
      is_weekend: dt.getDay() === 0 || dt.getDay() === 6,
      week_of_year: Math.ceil(((dt.getTime() - jan1.getTime()) / 86400000 + jan1.getDay() + 1) / 7),
    }
  })

  const modeKey = new Map(MODES.map((m, i) => [m, i + 1]))
  const dimMode = MODES.map((m, i) => ({ mode_key: i + 1, mode_code: m, mode_name: MODE_LABEL[m] }))
  const laneKey = new Map(LANES.map((l, i) => [l.id, i + 1]))
  const dimLane = LANES.map((l, i) => ({
    lane_key: i + 1,
    lane_code: l.id,
    mode_key: modeKey.get(l.mode),
    direction: l.dir,
    origin: l.from,
    destination: l.to,
    distance_km: l.km,
    standard_transit_days: l.transit,
    international: l.intl,
    weekly_departures: l.weekdays.length,
  }))

  // ---------- FACT ----------
  const cost = new Map(products.map((p) => [p.sku, p.cost]))
  const factMovement = txns.map((t) => ({
    movement_id: t.id,
    date_key: dateKey(t.date),
    product_key: prodKey.get(t.sku),
    movement_type: t.type,
    quantity: t.qty,
    unit_cost: cost.get(t.sku) ?? 0,
    movement_value: t.qty * (cost.get(t.sku) ?? 0),
    document_ref: t.ref ?? '',
    partner: t.partner ?? '',
    created_by: t.by ?? '',
  }))

  const factPurchase = txns
    .filter((t) => t.type === 'IN' && t.listPrice)
    .map((t) => {
      const gross = t.qty * (t.listPrice ?? 0)
      const disc = gross * (t.discountPct ?? 0)
      return {
        purchase_line_id: t.id,
        date_key: dateKey(t.date),
        product_key: prodKey.get(t.sku),
        supplier_key: supKey.get(t.supplier ?? ''),
        quantity: t.qty,
        list_price: t.listPrice,
        discount_pct: r2((t.discountPct ?? 0) * 100),
        gross_amount: Math.round(gross),
        discount_amount: Math.round(disc),
        net_amount: Math.round(gross - disc),
        document_ref: t.ref ?? '',
      }
    })

  const factShipment = shipments.map((s) => ({
    shipment_id: s.id,
    mode_key: modeKey.get(s.mode),
    lane_key: laneKey.get(s.lane),
    direction: s.dir,
    depart_date_key: dateKey(s.depart),
    eta_date_key: dateKey(s.eta),
    arrived_date_key: s.arrived ? dateKey(s.arrived) : null,
    status: s.status,
    units: s.units,
    weight_kg: s.kg,
    goods_value: Math.round(s.value),
    total_cost: s.cost,
  }))
  const factShipmentCost = shipments.flatMap((s) => s.costs.map((c) => ({ shipment_id: s.id, cost_type: c.key, cost_label: c.label, amount: c.amount })))

  const snapKey = dateKey(iso(now))
  const factSnapshot = metrics.map((m) => ({
    snapshot_date_key: snapKey,
    product_key: prodKey.get(m.product.sku),
    on_hand: Math.round(m.onHand),
    stock_value: Math.round(m.value),
    avg_daily_demand: r2(m.avgDaily),
    days_on_hand: m.doh >= 999 ? null : r2(m.doh),
    turnover_per_year: r2(m.turnover),
    avg_stock_age_days: r2(m.avgAge),
    safety_stock: r2(m.safetyStock),
    reorder_point: r2(m.reorderPoint),
    suggested_order_qty: m.suggestOrder,
    movement_class: CLASS_LABEL[m.class],
    abc_class: m.abc,
    status: m.status,
    alert_codes: m.alerts.map((a) => a.code).join('|'),
  }))

  return [
    { name: 'dim_date', kind: 'dim', description: 'Lịch (ngày, tháng, quý, thứ, cuối tuần)', rows: dimDate },
    { name: 'dim_category', kind: 'dim', description: 'Nhóm hàng', rows: dimCategory },
    { name: 'dim_supplier', kind: 'dim', description: 'Nhà cung cấp + chính sách chiết khấu', rows: dimSupplier },
    { name: 'dim_product', kind: 'dim', description: 'Sản phẩm (SKU) – thương hiệu, quy cách, giá vốn, giá niêm yết, hạn dùng, lead time', rows: dimProduct },
    { name: 'dim_transport_mode', kind: 'dim', description: 'Phương thức vận tải Air/Road/Sea', rows: dimMode },
    { name: 'dim_lane', kind: 'dim', description: 'Tuyến vận tải', rows: dimLane },
    { name: 'fact_inventory_movement', kind: 'fact', description: 'Phiếu nhập/xuất kho (mỗi dòng 1 phiếu)', rows: factMovement },
    { name: 'fact_purchase', kind: 'fact', description: 'Dòng mua hàng: giá niêm yết, % chiết khấu, tiền giảm, thành tiền', rows: factPurchase },
    { name: 'fact_shipment', kind: 'fact', description: 'Chuyến vận tải (dữ liệu mẫu suy ra từ phiếu)', rows: factShipment },
    { name: 'fact_shipment_cost', kind: 'fact', description: 'Chi phí từng chuyến theo loại phí', rows: factShipmentCost },
    { name: 'fact_inventory_snapshot', kind: 'fact', description: 'Ảnh chụp tồn kho & chỉ số theo SKU tại ngày xuất dữ liệu', rows: factSnapshot },
  ]
}

const esc = (v: Row[string]) => {
  if (v === null || v === undefined) return ''
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

/** CSV UTF-8 (kèm BOM để Excel mở đúng tiếng Việt) */
export function toCSV(rows: Row[]): string {
  if (!rows.length) return '﻿'
  const cols = Object.keys(rows[0])
  return '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n') + '\n'
}

/** Mô tả bộ dữ liệu: bảng, loại, số dòng, cột – ghi kèm dưới tên _manifest.json */
export function manifest(tables: Table[], source: string, now: Date) {
  return {
    generated_at: now.toISOString(),
    source,
    model: 'star schema – dim_* (mô tả) / fact_* (sự kiện); khoá nối *_key',
    tables: tables.map((t) => ({ file: `${t.name}.csv`, kind: t.kind, rows: t.rows.length, columns: t.rows[0] ? Object.keys(t.rows[0]) : [], description: t.description })),
  }
}

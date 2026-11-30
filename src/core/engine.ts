import type { Alert, Batch, Level, MoveClass, Product, Settings, SkuMetrics, Txn } from './types'
import { addDays, diffDays, fmtDate, fmtInt, fmtNum, iso, parseISO, today } from './format'

export const DEFAULT_SETTINGS: Settings = {
  windowDays: 90,
  serviceLevel: 0.95,
  reviewDays: 7,
  fastTurnover: 24,
  slowTurnover: 8,
  deadDays: 60,
  overstockDays: 90,
  nearExpiryPct: 0.3,
  ageWarnDays: 90,
}

// Z-score theo mức phục vụ (xấp xỉ nghịch đảo phân phối chuẩn - Acklam)
export function zScore(p: number): number {
  const pp = Math.min(0.9999, Math.max(0.5, p))
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239]
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572]
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783]
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416]
  const pl = 0.02425
  if (pp < 1 - pl) {
    const q = pp - 0.5
    const r = q * q
    return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
  }
  const q = Math.sqrt(-2 * Math.log(1 - pp))
  return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
}

export const CLASS_LABEL: Record<MoveClass, string> = {
  FAST: 'Fast moving',
  MEDIUM: 'Trung bình',
  SLOW: 'Slow moving',
  DEAD: 'Không luân chuyển',
}

export const AGE_BUCKETS = ['0–30', '31–60', '61–90', '91–180', '> 180']
const bucketOf = (age: number) => (age <= 30 ? 0 : age <= 60 ? 1 : age <= 90 ? 2 : age <= 180 ? 3 : 4)

interface Ctx {
  now: Date
  settings: Settings
}

export function groupTxns(txns: Txn[]): Map<string, Txn[]> {
  const m = new Map<string, Txn[]>()
  for (const t of txns) {
    const arr = m.get(t.sku)
    if (arr) arr.push(t)
    else m.set(t.sku, [t])
  }
  for (const arr of m.values())
    arr.sort((a, b) => (a.date === b.date ? (a.type === b.type ? 0 : a.type === 'IN' ? -1 : 1) : a.date < b.date ? -1 : 1))
  return m
}

/** Số dư cuối ngày cho `days` ngày gần nhất (đến hôm nay) */
export function dailyBalance(txns: Txn[], days: number, now = today()): { date: string; balance: number; out: number; in: number }[] {
  const start = addDays(now, -(days - 1))
  const startIso = iso(start)
  let bal = 0
  const inMap = new Map<string, number>()
  const outMap = new Map<string, number>()
  for (const t of txns) {
    if (t.date < startIso) bal += t.type === 'IN' ? t.qty : -t.qty
    else {
      const mp = t.type === 'IN' ? inMap : outMap
      mp.set(t.date, (mp.get(t.date) ?? 0) + t.qty)
    }
  }
  const res = []
  for (let i = 0; i < days; i++) {
    const k = iso(addDays(start, i))
    const i1 = inMap.get(k) ?? 0
    const o1 = outMap.get(k) ?? 0
    bal += i1 - o1
    res.push({ date: k, balance: Math.max(0, bal), out: o1, in: i1 })
  }
  return res
}

function fifo(product: Product, txns: Txn[], now: Date): Batch[] {
  const lots: { date: string; qty: number }[] = []
  for (const t of txns) {
    if (t.type === 'IN') lots.push({ date: t.date, qty: t.qty })
    else {
      let need = t.qty
      while (need > 0 && lots.length) {
        const l = lots[0]
        const take = Math.min(l.qty, need)
        l.qty -= take
        need -= take
        if (l.qty <= 0) lots.shift()
      }
    }
  }
  return lots
    .filter((l) => l.qty > 0)
    .map((l) => {
      const rd = parseISO(l.date)
      const exp = addDays(rd, product.shelfLife)
      const daysToExpiry = diffDays(exp, now)
      return {
        receivedOn: l.date,
        expiry: iso(exp),
        qty: l.qty,
        age: Math.max(0, diffDays(now, rd)),
        daysToExpiry,
        lifeLeftPct: Math.max(0, daysToExpiry / product.shelfLife),
      }
    })
}

function compute(product: Product, txns: Txn[], { now, settings: s }: Ctx): SkuMetrics {
  const W = s.windowDays
  const bal = dailyBalance(txns, W, now)
  const outQty = bal.reduce((a, b) => a + b.out, 0)
  const avgDaily = outQty / W
  const mean = avgDaily
  const stdDaily = Math.sqrt(bal.reduce((a, b) => a + (b.out - mean) ** 2, 0) / Math.max(1, W - 1))
  const avgInventory = bal.reduce((a, b) => a + b.balance, 0) / W
  const onHand = bal[bal.length - 1].balance
  const outValue = outQty * product.cost

  // vòng quay hàng tồn kho (năm hoá) = (Giá vốn hàng bán/kỳ × 365/kỳ) / Tồn kho bình quân
  const turnover = avgInventory > 0 ? (outQty * 365) / W / avgInventory : 0
  const doh = avgDaily > 0 ? onHand / avgDaily : onHand > 0 ? 999 : 0

  const batches = fifo(product, txns, now)
  const stockQty = batches.reduce((a, b) => a + b.qty, 0)
  const avgAge = stockQty > 0 ? batches.reduce((a, b) => a + b.age * b.qty, 0) / stockQty : 0
  const oldestAge = batches.length ? Math.max(...batches.map((b) => b.age)) : 0
  const ageBuckets = [0, 0, 0, 0, 0]
  for (const b of batches) ageBuckets[bucketOf(b.age)] += b.qty * product.cost

  let lastOut = ''
  for (let i = txns.length - 1; i >= 0; i--)
    if (txns[i].type === 'OUT') {
      lastOut = txns[i].date
      break
    }
  const daysSinceLastOut = lastOut ? diffDays(now, parseISO(lastOut)) : 999

  // Tồn kho an toàn: SS = Z × √(LT·σd² + d²·σLT²)
  const z = zScore(s.serviceLevel)
  const safetyStock = z * Math.sqrt(product.leadTime * stdDaily ** 2 + avgDaily ** 2 * product.leadTimeStd ** 2)
  const reorderPoint = avgDaily * product.leadTime + safetyStock
  const orderUpTo = avgDaily * (product.leadTime + s.reviewDays) + safetyStock
  const rawOrder = Math.max(0, orderUpTo - onHand)
  const suggestOrder = rawOrder > 0 ? Math.ceil(rawOrder / product.packSize) * product.packSize : 0

  // Phân loại di chuyển
  let cls: MoveClass
  if (onHand > 0 && daysSinceLastOut >= s.deadDays) cls = 'DEAD'
  else if (turnover >= s.fastTurnover) cls = 'FAST'
  else if (turnover >= s.slowTurnover) cls = 'MEDIUM'
  else cls = 'SLOW'

  // Hạn dùng
  let nearExpiryQty = 0
  let expiredQty = 0
  let atRiskQty = 0
  const byExpiry = [...batches].sort((a, b) => a.daysToExpiry - b.daysToExpiry)
  let cum = 0
  for (const b of byExpiry) {
    cum += b.qty
    if (b.daysToExpiry <= 0) expiredQty += b.qty
    else {
      if (b.lifeLeftPct <= s.nearExpiryPct) nearExpiryQty += b.qty
      // lượng dự kiến không bán hết trước hạn (FEFO)
      const sellable = avgDaily * b.daysToExpiry
      atRiskQty += Math.min(b.qty, Math.max(0, cum - sellable))
    }
  }

  const m: SkuMetrics = {
    product,
    onHand,
    value: onHand * product.cost,
    avgDaily,
    stdDaily,
    outQty,
    outValue,
    avgInventory,
    turnover,
    doh,
    class: cls,
    abc: 'C',
    avgAge,
    oldestAge,
    daysSinceLastOut,
    safetyStock,
    reorderPoint,
    orderUpTo,
    suggestOrder,
    batches,
    ageBuckets,
    nearExpiryQty,
    expiredQty,
    atRiskQty,
    alerts: [],
    recommendations: [],
    status: 'ok',
  }
  return m
}

function buildAlerts(m: SkuMetrics, s: Settings, now: Date) {
  const p = m.product
  const al: Alert[] = []
  const rec: string[] = []
  const eta = fmtDate(iso(addDays(now, p.leadTime)))
  const u = p.unit

  if (m.onHand <= 0 && m.avgDaily > 0) {
    al.push({
      level: 'critical',
      code: 'STOCKOUT',
      title: 'Hết hàng',
      detail: `Tồn = 0 trong khi nhu cầu trung bình ${fmtNum(m.avgDaily)} ${u}/ngày.`,
      action: `Đặt khẩn ${fmtInt(m.suggestOrder)} ${u}, hàng dự kiến về ${eta}.`,
    })
  } else if (m.avgDaily > 0 && m.onHand <= m.safetyStock) {
    al.push({
      level: 'critical',
      code: 'BELOW_SS',
      title: 'Dưới tồn kho an toàn',
      detail: `Tồn ${fmtInt(m.onHand)} ≤ tồn an toàn ${fmtInt(m.safetyStock)} ${u} (đủ ${fmtNum(m.doh, 1)} ngày bán).`,
      action: `Đặt ngay ${fmtInt(m.suggestOrder)} ${u}${m.class === 'FAST' ? '; cân nhắc giao nhanh/ chia nhỏ đơn' : ''}.`,
    })
  } else if (m.avgDaily > 0 && m.onHand <= m.reorderPoint) {
    al.push({
      level: 'warning',
      code: 'REORDER',
      title: 'Chạm điểm đặt hàng lại',
      detail: `Tồn ${fmtInt(m.onHand)} ≤ ROP ${fmtInt(m.reorderPoint)} ${u}.`,
      action: `Lập đơn ${fmtInt(m.suggestOrder)} ${u} trong chu kỳ rà soát ${s.reviewDays} ngày tới.`,
    })
  }

  if (m.expiredQty > 0)
    al.push({
      level: 'critical',
      code: 'EXPIRED',
      title: 'Có lô quá hạn',
      detail: `${fmtInt(m.expiredQty)} ${u} đã quá hạn sử dụng.`,
      action: 'Cách ly, lập biên bản tiêu hủy/ trả NCC theo chính sách đổi trả.',
    })
  if (m.atRiskQty >= 1)
    al.push({
      level: m.nearExpiryQty > 0 ? 'critical' : 'warning',
      code: 'EXPIRY_RISK',
      title: 'Nguy cơ hết hạn trước khi bán hết',
      detail: `Dự kiến ${fmtInt(m.atRiskQty)} ${u} (~${fmtInt(m.atRiskQty * p.cost / 1e6)} tr₫) không kịp bán trước hạn dùng.`,
      action: 'Áp dụng FEFO, khuyến mãi xả hàng cận date hoặc điều chuyển sang kênh/kho bán nhanh hơn.',
    })

  if (m.class === 'DEAD')
    al.push({
      level: 'critical',
      code: 'DEAD',
      title: 'Hàng không luân chuyển',
      detail: `Không phát sinh xuất kho ${m.daysSinceLastOut >= 999 ? 'từ trước kỳ phân tích' : `${m.daysSinceLastOut} ngày`}, còn ${fmtInt(m.onHand)} ${u}.`,
      action: 'Ngừng nhập, xả hàng (combo/giảm giá), trả NCC hoặc thanh lý; rà soát lại danh mục.',
    })
  else if (m.onHand > 0 && m.avgDaily > 0 && m.doh > s.overstockDays)
    al.push({
      level: 'warning',
      code: 'OVERSTOCK',
      title: 'Tồn dư so với nhu cầu',
      detail: `Tồn đủ ${fmtNum(m.doh, 0)} ngày bán (ngưỡng ${s.overstockDays} ngày).`,
      action: `Tạm dừng đặt hàng; mức mục tiêu chỉ ${fmtInt(m.orderUpTo)} ${u}. Đẩy khuyến mãi/ điều chuyển phần dư.`,
    })

  if (m.class !== 'DEAD' && m.avgAge > s.ageWarnDays && m.onHand > 0)
    al.push({
      level: 'warning',
      code: 'AGING',
      title: 'Tuổi tồn cao',
      detail: `Tuổi tồn bình quân ${fmtNum(m.avgAge, 0)} ngày, lô cũ nhất ${m.oldestAge} ngày.`,
      action: 'Xuất theo FIFO/FEFO, giảm cỡ lô đặt hàng để rút ngắn thời gian lưu kho.',
    })

  // Khuyến nghị theo nhóm di chuyển
  switch (m.class) {
    case 'FAST':
      rec.push('Ưu tiên không đứt hàng: giữ mức phục vụ cao, đặt hàng nhỏ - tần suất cao.')
      rec.push(`Duy trì tồn trong khoảng ${fmtInt(m.safetyStock)} – ${fmtInt(m.orderUpTo)} ${u}.`)
      break
    case 'MEDIUM':
      rec.push('Vận hành theo ROP/chu kỳ rà soát chuẩn; theo dõi xu hướng để không trượt sang slow.')
      break
    case 'SLOW':
      rec.push('Giảm tồn an toàn, đặt theo nhu cầu thực (make-to-order nếu có thể), giảm MOQ với NCC.')
      rec.push('Cân nhắc khuyến mãi kích cầu hoặc gom hàng với đơn của nhóm nhanh để tiết kiệm vận chuyển.')
      break
    case 'DEAD':
      rec.push('Dừng nhập hoàn toàn và lập kế hoạch xả tồn; đánh giá loại khỏi danh mục.')
      break
  }
  if (m.abc === 'A' && m.class === 'SLOW') rec.push('Nhóm A nhưng quay chậm → kiểm tra giá, trưng bày, kênh phân phối.')
  if (m.suggestOrder > 0 && m.class !== 'DEAD' && !al.some((a) => a.code === 'OVERSTOCK'))
    rec.push(`Đề xuất đặt ${fmtInt(m.suggestOrder)} ${u} (≈ ${fmtInt((m.suggestOrder * p.cost) / 1e6)} tr₫).`)

  m.alerts = al
  m.recommendations = rec
  m.status = al.some((a) => a.level === 'critical') ? 'critical' : al.some((a) => a.level === 'warning') ? 'warning' : 'ok'
}

export function analyze(products: Product[], txns: Txn[], settings: Settings, now = today()): SkuMetrics[] {
  const by = groupTxns(txns)
  const ctx: Ctx = { now, settings }
  const list = products.map((p) => compute(p, by.get(p.sku) ?? [], ctx))

  // ABC theo giá trị xuất trong kỳ
  const sorted = [...list].sort((a, b) => b.outValue - a.outValue)
  const total = sorted.reduce((a, b) => a + b.outValue, 0) || 1
  let acc = 0
  for (const m of sorted) {
    acc += m.outValue
    m.abc = acc / total <= 0.8 || m === sorted[0] ? 'A' : acc / total <= 0.95 ? 'B' : 'C'
  }
  for (const m of list) buildAlerts(m, settings, now)
  return list
}

export interface CategoryStat {
  name: string
  skus: number
  value: number
  turnover: number
  doh: number
  avgAge: number
  counts: Record<MoveClass, number>
  valueByClass: Record<MoveClass, number>
  critical: number
  warning: number
  suggestValue: number
  recommendations: string[]
}

export function byCategory(list: SkuMetrics[], windowDays: number): CategoryStat[] {
  const names = [...new Set(list.map((m) => m.product.category))]
  return names.map((name) => {
    const items = list.filter((m) => m.product.category === name)
    const value = items.reduce((a, b) => a + b.value, 0)
    const outValue = items.reduce((a, b) => a + b.outValue, 0)
    const avgInvValue = items.reduce((a, b) => a + b.avgInventory * b.product.cost, 0)
    const counts: Record<MoveClass, number> = { FAST: 0, MEDIUM: 0, SLOW: 0, DEAD: 0 }
    const valueByClass: Record<MoveClass, number> = { FAST: 0, MEDIUM: 0, SLOW: 0, DEAD: 0 }
    for (const m of items) {
      counts[m.class]++
      valueByClass[m.class] += m.value
    }
    const dailyOutValue = items.reduce((a, b) => a + b.avgDaily * b.product.cost, 0)
    const stat: CategoryStat = {
      name,
      skus: items.length,
      value,
      turnover: avgInvValue > 0 ? (outValue * (365 / windowDays)) / avgInvValue : 0,
      doh: dailyOutValue > 0 ? value / dailyOutValue : 999,
      avgAge: value > 0 ? items.reduce((a, b) => a + b.avgAge * b.value, 0) / value : 0,
      counts,
      valueByClass,
      critical: items.filter((m) => m.status === 'critical').length,
      warning: items.filter((m) => m.status === 'warning').length,
      suggestValue: items.reduce((a, b) => a + b.suggestOrder * b.product.cost, 0),
      recommendations: [],
    }
    const slowShare = value > 0 ? (valueByClass.SLOW + valueByClass.DEAD) / value : 0
    if (valueByClass.DEAD > 0) stat.recommendations.push(`Có ${counts.DEAD} SKU không luân chuyển (${fmtInt(valueByClass.DEAD / 1e6)} tr₫) → xả hàng/ngừng nhập.`)
    if (slowShare > 0.3) stat.recommendations.push(`${fmtNum(slowShare * 100, 0)}% giá trị tồn là slow/dead → rà soát danh mục, giảm MOQ và cỡ lô.`)
    if (stat.critical > 0) stat.recommendations.push(`${stat.critical} SKU ở mức nghiêm trọng → xử lý đặt hàng/ xả hàng ngay trong tuần.`)
    if (stat.doh > 60 && slowShare <= 0.3) stat.recommendations.push(`Số ngày tồn ${fmtNum(stat.doh, 0)} ngày cao → giảm tần suất/cỡ lô đặt hàng.`)
    if (!stat.recommendations.length) stat.recommendations.push('Nhóm hàng vận hành ổn định, tiếp tục theo dõi ROP và tuổi tồn.')
    return stat
  })
}

export interface Totals {
  value: number
  turnover: number
  doh: number
  avgAge: number
  skus: number
  critical: number
  warning: number
  suggestValue: number
  counts: Record<MoveClass, number>
  valueByClass: Record<MoveClass, number>
  ageBuckets: number[]
}

export function totals(list: SkuMetrics[], windowDays: number): Totals {
  const value = list.reduce((a, b) => a + b.value, 0)
  const outValue = list.reduce((a, b) => a + b.outValue, 0)
  const avgInvValue = list.reduce((a, b) => a + b.avgInventory * b.product.cost, 0)
  const dailyOut = outValue / windowDays
  const counts: Record<MoveClass, number> = { FAST: 0, MEDIUM: 0, SLOW: 0, DEAD: 0 }
  const valueByClass: Record<MoveClass, number> = { FAST: 0, MEDIUM: 0, SLOW: 0, DEAD: 0 }
  const ageBuckets = [0, 0, 0, 0, 0]
  for (const m of list) {
    counts[m.class]++
    valueByClass[m.class] += m.value
    m.ageBuckets.forEach((v, i) => (ageBuckets[i] += v))
  }
  return {
    value,
    turnover: avgInvValue > 0 ? (outValue * (365 / windowDays)) / avgInvValue : 0,
    doh: dailyOut > 0 ? value / dailyOut : 999,
    avgAge: value > 0 ? list.reduce((a, b) => a + b.avgAge * b.value, 0) / value : 0,
    skus: list.length,
    critical: list.filter((m) => m.status === 'critical').length,
    warning: list.filter((m) => m.status === 'warning').length,
    suggestValue: list.reduce((a, b) => a + b.suggestOrder * b.product.cost, 0),
    counts,
    valueByClass,
    ageBuckets,
  }
}

export const levelRank: Record<Level | 'ok', number> = { critical: 0, warning: 1, info: 2, ok: 3 }

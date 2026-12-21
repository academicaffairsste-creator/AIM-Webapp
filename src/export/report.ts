/**
 * Báo cáo phân tích Dashboard dạng PDF (pdfmake) – bố cục theo mẫu "Template (15).pdf" (design/repot - template):
 * A4 dọc, tông đen–trắng–xám, tiêu đề hai tông (xám + đen), trang bìa khối đen, ô số liệu nền đen, bảng kẻ chân mảnh.
 * 5 trang: Bìa · Executive Summary · Inventory Health · Transport & Cost (trang tối) · Alerts & Actions.
 * Chỉ tải khi mở hộp thoại "Analysis report". Không có dữ liệu chiết khấu (an toàn cho mọi vai trò).
 */
import pdfMake from 'pdfmake/build/pdfmake'
import * as pdfFonts from 'pdfmake/build/vfs_fonts'
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces'

type VfsModule = { vfs?: Record<string, string>; pdfMake?: { vfs: Record<string, string> }; default?: VfsModule }
const fonts = pdfFonts as unknown as VfsModule
const vfs = fonts.pdfMake?.vfs ?? fonts.vfs ?? fonts.default?.pdfMake?.vfs ?? fonts.default?.vfs
;(pdfMake as unknown as { vfs: Record<string, string> | undefined }).vfs = vfs

export interface ReportData {
  mode: string // "All modes" | "Air" | "Road" | "Sea"
  generated: string // dd/mm/yyyy hh:mm
  asOf: string // dd/mm/yyyy
  inv: {
    value: number
    skus: number
    doh: number
    turnover: number
    counts: { FAST: number; MEDIUM: number; SLOW: number; DEAD: number }
    ageLabels: string[]
    ageBuckets: number[]
    cats: { name: string; turnover: number }[]
    slowThreshold: number
  }
  tr: {
    shipments: number
    prevShipments: number
    units: number
    cost: number
    prevCost: number
    onTime: number
    costPerUnit: number
    costPct: number
    flow: { label: string; in: number; out: number }[]
    costRows: { label: string; cur: number; prev: number }[]
    lanes: { name: string; shipments: number; units: number; onTime: number }[]
  }
  al: {
    critical: number
    warning: number
    criticalAlerts: number
    warningAlerts: number
    priority: { name: string; sku: string; title: string; action: string; level: 'critical' | 'warning' | 'info' }[]
    reorderN: number
    reorderValue: number
    reorder: { name: string; supplier: string; onHand: number; rop: number; qty: number; unit: string; value: number }[]
  }
}

// ---------- Định dạng số (vi-VN, giống giao diện) ----------
const nf = (n: number, d = 0) => (Number.isFinite(n) ? new Intl.NumberFormat('vi-VN', { maximumFractionDigits: d }).format(n) : '∞')
const money = (n: number) => {
  const a = Math.abs(n)
  if (a >= 1e9) return `${nf(n / 1e9, 2)} tỷ`
  if (a >= 1e6) return `${nf(n / 1e6, 1)} tr`
  if (a >= 1e3) return `${nf(n / 1e3, 0)}k`
  return nf(n)
}
const pct = (cur: number, prev: number) => (prev ? (cur - prev) / prev : undefined)
const signed = (v: number | undefined, d = 1) => (v === undefined ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${nf(Math.abs(v) * 100, d)}%`)

// ---------- Bảng màu đơn sắc theo mẫu ----------
const C = {
  ink: '#111111',
  dark: '#171717',
  g1: '#9b9b9b', // tiêu đề xám
  g2: '#b9b9b9',
  g3: '#d4d4d4',
  g4: '#ececec',
  muted: '#777777',
  line: '#bdbdbd',
  white: '#ffffff',
  good: '#2e8b57',
  bad: '#c0392b',
  goodD: '#7fd6a4', // trên nền tối
  badD: '#ff9b8c',
}
const W = 595.28
const H = 841.89
const MX = 40

// ---------- Hàm vẽ nhỏ (toạ độ tuyệt đối, đơn vị pt) ----------
type Item = Content & Record<string, unknown>
const at = (x: number, y: number) => ({ absolutePosition: { x, y } })
const rect = (x: number, y: number, w: number, h: number, color: string, r = 0): Item => ({ canvas: [{ type: 'rect', x: 0, y: 0, w, h, r, color }], ...at(x, y) }) as Item
const hline = (x: number, y: number, w: number, color = C.line, lw = 0.6): Item => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: w, y2: 0, lineWidth: lw, lineColor: color }], ...at(x, y) }) as Item
const vline = (x: number, y: number, h: number, color = C.line, lw = 0.6): Item => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: 0, y2: h, lineWidth: lw, lineColor: color }], ...at(x, y) }) as Item
/** Chữ đặt theo toạ độ, rộng tối đa `w` (tự xuống dòng) */
// Roboto không có ký tự mũi tên → thay bằng gạch ngang
const safe = (s: string | Content[]) => (typeof s === 'string' ? s.replace(/\s*→\s*/g, ' – ') : s)
const txt = (s: string | Content[], x: number, y: number, w: number, o: Record<string, unknown> = {}): Item => ({ columns: [{ width: w, text: safe(s), ...o }], ...at(x, y) }) as Item
const pageStart = (): Item => ({ text: ' ', fontSize: 1, pageBreak: 'before' }) as Item

/** Tiêu đề hai tông như mẫu: dòng 1 xám, dòng 2 đen (hoặc trắng trên nền tối) */
function title(l1: string, l2: string, y: number, dark = false, size = 50): Item[] {
  return [txt(l1, MX, y, W - MX * 2, { fontSize: size, color: dark ? '#8d8d8d' : C.g1, bold: true, lineHeight: 0.92 }), txt(l2, MX, y + size * 0.95, W - MX * 2, { fontSize: size, color: dark ? C.white : C.ink, bold: true, lineHeight: 0.92 })]
}
/** Đầu/chân trang chạy: "Analysis report" góc trái trên, "StockWise | 02" góc phải dưới */
function chrome(page: number, dark: boolean): Item[] {
  const col = dark ? '#8d8d8d' : C.g1
  return [txt('StockWise analysis report', MX, 24, 220, { fontSize: 7, color: col }), txt(`StockWise  |  ${String(page).padStart(2, '0')}`, W - MX - 160, H - 30, 160, { fontSize: 7, color: col, alignment: 'right' })]
}
/** Nhãn nhỏ đậm + chân kẻ mảnh (như "Income Statement" trong mẫu) */
function head(label: string, x: number, y: number, w: number, dark = false): Item[] {
  return [txt(label, x, y, w, { fontSize: 8.5, bold: true, color: dark ? C.white : C.ink }), hline(x, y + 13, w, dark ? '#555555' : C.line)]
}
/** Ô số liệu nền đen (như "Balance Report") */
function kpiBox(x: number, y: number, w: number, value: string, caption: string): Item[] {
  return [rect(x, y, w, 62, C.dark), txt(value, x + 10, y + 9, w - 20, { fontSize: 15, bold: true, color: C.white }), txt(caption, x + 10, y + 33, w - 20, { fontSize: 7.5, color: '#b0b0b0', lineHeight: 1.15 })]
}
/** Chỉ số lớn có vạch dọc bên trái (như trang "Statistics") */
function stat(x: number, y: number, w: number, value: string, label: string, note: string): Item[] {
  return [vline(x, y, 64, '#6b6b6b', 0.8), txt(value, x + 12, y, w - 12, { fontSize: 26, bold: true, color: C.white }), txt(label, x + 12, y + 32, w - 12, { fontSize: 9, bold: true, color: C.white }), txt(note, x + 12, y + 45, w - 14, { fontSize: 7, color: '#9a9a9a', lineHeight: 1.15 })]
}

// ---------- Nội dung nhận định (tự sinh từ số liệu) ----------
function insights(d: ReportData) {
  const { inv, tr, al } = d
  const slowDead = inv.counts.SLOW + inv.counts.DEAD
  const costTop = tr.costRows[0]
  const costDelta = pct(tr.cost, tr.prevCost)
  const summary = `Tại ngày ${d.asOf}, kho đang quản lý ${nf(inv.skus)} SKU với giá trị tồn ${money(inv.value)}₫. Vòng quay bình quân ${nf(inv.turnover, 1)} vòng/năm, DOH ${nf(inv.doh, 0)} ngày. Có ${nf(inv.counts.FAST)} SKU luân chuyển nhanh và ${nf(slowDead)} SKU chậm hoặc không luân chuyển cần xử lý.`
  const summary2 = `Trong 30 ngày gần nhất (${d.mode}) có ${nf(tr.shipments)} chuyến vận tải, chi phí ${money(tr.cost)}₫ (${signed(costDelta)} so với 30 ngày trước), tỉ lệ đúng hạn ${nf(tr.onTime * 100, 0)}%. Cảnh báo: ${nf(al.critical)} SKU nghiêm trọng, ${nf(al.warning)} SKU cần theo dõi; đề xuất đặt hàng ${nf(al.reorderN)} SKU, tổng ≈ ${money(al.reorderValue)}₫.`
  const findings: string[] = [
    `${nf(al.critical)} SKU ở mức nghiêm trọng (${nf(al.criticalAlerts)} cảnh báo) cần xử lý ngay; ${nf(al.warning)} SKU cần theo dõi.`,
    `${nf(slowDead)} SKU chậm hoặc không luân chuyển (${nf(inv.counts.DEAD)} SKU không phát sinh xuất): xem xét xả hàng, giảm giá hoặc trả nhà cung cấp.`,
    `Chi phí logistics ${money(tr.cost)}₫, ≈ ${nf(tr.costPct, 1)}% giá trị hàng vận chuyển${costTop ? `; ${costTop.label} chiếm tỉ trọng lớn nhất (${money(costTop.cur)}₫)` : ''}.`,
    `Đề xuất đặt hàng ${nf(al.reorderN)} SKU để đưa tồn về mức order-up-to, tổng ≈ ${money(al.reorderValue)}₫.`,
  ]
  const age = inv.ageBuckets
  const ageTot = age.reduce((a, b) => a + b, 0) || 1
  const old = (age[3] ?? 0) + (age[4] ?? 0)
  const observe = `Cơ cấu tồn: ${nf((inv.counts.FAST / Math.max(1, inv.skus)) * 100, 0)}% SKU là hàng nhanh; ${nf((old / ageTot) * 100, 0)}% giá trị tồn đã lưu kho trên 90 ngày. Nhóm hàng có vòng quay dưới ngưỡng slow (${nf(inv.slowThreshold)} vòng/năm) cần ưu tiên rà soát chính sách đặt hàng.`
  return { summary, summary2, findings, observe }
}

// ---------- Từng trang ----------
function pageCover(d: ReportData): Item[] {
  const words: [string, string][] = [
    ['Inventory', '#8a8a8a'],
    ['Logistics', '#bdbdbd'],
    ['Analysis Report', C.white],
    ['Turnover', '#9a9a9a'],
    ['Alerts', '#7d7d7d'],
    ['Actions', '#666666'],
  ]
  const out: Item[] = []
  words.forEach(([w, c], i) => out.push(txt(w, MX, 52 + i * 52, W - MX * 2, { fontSize: 47, bold: true, color: c, lineHeight: 0.9 })))
  out.push(txt('Stock value, turnover and shipments, with alerts and recommended actions for FMCG supply chains.', 300, 392, 235, { fontSize: 9, color: '#bdbdbd', lineHeight: 1.3 }))
  // Khối hình học xám nhạt ở góc dưới trái (gợi hoạ tiết trang bìa mẫu)
  const tiles: [number, number, number, number, string][] = [
    [0, 505, 70, 70, '#dedede'],
    [76, 505, 70, 70, '#e4e4e4'],
    [30, 581, 70, 70, '#cfcfcf'],
    [106, 581, 70, 70, '#d9d9d9'],
    [0, 657, 70, 70, '#d6d6d6'],
    [76, 733, 70, 70, '#e0e0e0'],
  ]
  for (const [x, y, w, h, c] of tiles) out.push(rect(x, y, w, h, c, 14))
  out.push(rect(246, 628, 44, 44, '#555555', 8), rect(258, 640, 20, 20, '#8a8a8a', 5))
  out.push(txt('StockWise', 246, 690, 300, { fontSize: 20, bold: true, color: C.ink }))
  out.push(txt(`Analysis report · ${d.mode}`, 246, 714, 300, { fontSize: 12, bold: true, color: C.ink }))
  out.push(txt(`Data as of ${d.asOf} · generated ${d.generated}`, 246, 732, 300, { fontSize: 8.5, color: C.muted }))
  out.push({ image: 'logo', width: 120, ...at(W - MX - 120, H - 70) } as Item)
  return out
}

function pageSummary(d: ReportData): Item[] {
  const { inv, tr } = d
  const t = insights(d)
  const out: Item[] = [...chrome(2, false), ...title('Executive', 'Summary', 64)]
  out.push(txt(t.summary, 250, 200, 140, { fontSize: 8.5, lineHeight: 1.35, color: '#222222' }), txt(t.summary2, 405, 200, 150, { fontSize: 8.5, lineHeight: 1.35, color: '#222222' }))
  out.push(txt('Key figures', MX, 330, 200, { fontSize: 13, bold: true, color: C.ink }))
  const bw = (W - MX * 2 - 20) / 3
  const boxes: [string, string][] = [
    [`${money(inv.value)}₫`, `Giá trị tồn kho · ${nf(inv.skus)} SKU`],
    [`${nf(inv.turnover, 1)}x`, 'Vòng quay bình quân mỗi năm'],
    [`${nf(inv.doh, 0)} ngày`, 'DOH – số ngày tồn kho đủ bán'],
    [`${money(tr.cost)}₫`, `Chi phí logistics 30 ngày · ${signed(pct(tr.cost, tr.prevCost))} so với kỳ trước`],
    [`${nf(tr.shipments)}`, `Chuyến vận tải 30 ngày · ${signed(pct(tr.shipments, tr.prevShipments))} so với kỳ trước`],
  ]
  boxes.forEach(([v, c], i) => out.push(...kpiBox(MX + (i % 3) * (bw + 10), 356 + Math.floor(i / 3) * 72, bw, v, c)))
  // Hai ô nhỏ cuối hàng 2: tỉ lệ đúng hạn
  out.push(...kpiBox(MX + 2 * (bw + 10), 428, bw, `${nf(tr.onTime * 100, 0)}%`, 'Tỉ lệ chuyến giao đúng hạn'))
  // Phát hiện chính – 2 cột, vạch dọc mảnh
  out.push(txt('Key findings', MX, 520, 200, { fontSize: 13, bold: true, color: C.ink }), hline(MX, 541, W - MX * 2, C.ink, 0.8))
  const colW = (W - MX * 2 - 24) / 2
  t.findings.forEach((f, i) => {
    const x = MX + (i % 2) * (colW + 24)
    const y = 552 + Math.floor(i / 2) * 78
    out.push(txt(`0${i + 1}`, x, y, 30, { fontSize: 15, bold: true, color: C.g1 }), txt(f, x + 28, y + 2, colW - 28, { fontSize: 8.5, lineHeight: 1.35, color: '#222222' }))
  })
  out.push(vline(MX + colW + 12, 552, 140))
  // Mục lục rút gọn
  const toc: [string, string][] = [
    ['Inventory Health', '03'],
    ['Transport & Cost', '04'],
    ['Alerts & Actions', '05'],
  ]
  toc.forEach(([n, p], i) => {
    const y = 722 + i * 24
    out.push(txt(n, MX, y, 300, { fontSize: 12, bold: true, color: C.ink }), txt(p, W - MX - 40, y, 40, { fontSize: 12, bold: true, color: C.ink, alignment: 'right' }), hline(MX, y + 18, W - MX * 2, C.ink, 0.7))
  })
  return out
}

function pageInventory(d: ReportData): Item[] {
  const { inv } = d
  const t = insights(d)
  const out: Item[] = [...chrome(3, false), ...title('Inventory', 'Health', 64)]
  // --- Cơ cấu SKU theo tốc độ luân chuyển: thanh 100% bậc xám ---
  const total = Math.max(1, inv.counts.FAST + inv.counts.MEDIUM + inv.counts.SLOW + inv.counts.DEAD)
  out.push(...head('Portfolio mix by movement speed', MX, 196, W - MX * 2), txt('% of SKUs · AC', MX, 214, 200, { fontSize: 7.5, color: C.muted }))
  const parts: [string, number, string, string][] = [
    ['Fast moving', inv.counts.FAST, C.ink, C.white],
    ['Trung bình', inv.counts.MEDIUM, '#6e6e6e', C.white],
    ['Slow moving', inv.counts.SLOW, C.g2, C.ink],
    ['Không luân chuyển', inv.counts.DEAD, C.g4, C.ink],
  ]
  let x = MX
  const bw = W - MX * 2
  parts.forEach(([n, v, fill, ink]) => {
    const w = (v / total) * bw
    if (w > 0) {
      out.push(rect(x, 244, w, 26, fill), txt(`${nf((v / total) * 100, 0)}%`, x, 251, w, { fontSize: 9, bold: true, color: ink, alignment: 'center' }))
      if (w > 60) out.push(txt(`${n} · ${nf(v)}`, x + 2, 230, w, { fontSize: 7.5, color: '#444444' }))
    }
    x += w
  })
  out.push(txt(parts.map(([n, v]) => `${n}: ${nf(v)} SKU`).join('   ·   '), MX, 278, bw, { fontSize: 7.5, color: C.muted }))
  // --- Vòng quay theo nhóm hàng: thanh ngang giảm dần ---
  const lx = MX
  const lw = 300
  out.push(...head('Turnover by category', lx, 312, lw), txt(`Turns per year · AC · slow < ${nf(inv.slowThreshold)}`, lx, 330, lw, { fontSize: 7.5, color: C.muted }))
  const cats = inv.cats.slice(0, 10)
  const maxT = Math.max(1, ...cats.map((c) => c.turnover))
  cats.forEach((c, i) => {
    const y = 350 + i * 23
    const low = c.turnover < inv.slowThreshold
    const barW = (c.turnover / maxT) * 120
    out.push(txt(c.name, lx, y + 2, 108, { fontSize: 8, color: '#222222' }), rect(lx + 112, y, barW, 12, low ? C.g2 : C.ink), txt(nf(c.turnover, 1), lx + 112 + barW + 5, y + 1, 50, { fontSize: 8, bold: true, color: C.ink }))
  })
  // --- Tuổi tồn kho: cột đứng ---
  const rx = 380
  const rw = W - MX - rx
  out.push(...head('Stock age', rx, 312, rw), txt('VND · AC · by days in storage (FIFO)', rx, 330, rw, { fontSize: 7.5, color: C.muted }))
  const maxA = Math.max(1, ...inv.ageBuckets)
  const colW = 24
  const gap = (rw - colW * 5) / 4
  const base = 520
  inv.ageBuckets.forEach((v, i) => {
    const h = Math.max(2, (v / maxA) * 130)
    const cx = rx + i * (colW + gap)
    out.push(rect(cx, base - h, colW, h, i >= 3 ? C.ink : C.g2), txt(money(v), cx - 14, base - h - 11, colW + 28, { fontSize: 7, bold: true, alignment: 'center', color: C.ink }), txt(inv.ageLabels[i] ?? '', cx - 10, base + 5, colW + 20, { fontSize: 7, alignment: 'center', color: C.muted }))
  })
  out.push(hline(rx, base, rw, C.ink, 0.8))
  // --- Khối nhận định nền đen (như hộp cuối trang 10 của mẫu) ---
  out.push(rect(MX, 612, W - MX * 2, 150, C.dark))
  out.push(txt(t.observe, MX + 16, 630, 300, { fontSize: 9, lineHeight: 1.4, color: '#d6d6d6' }))
  const tags = [`Fast moving ${nf(inv.counts.FAST)}`, `Trung bình ${nf(inv.counts.MEDIUM)}`, `Slow moving ${nf(inv.counts.SLOW)}`, `Không luân chuyển ${nf(inv.counts.DEAD)}`, `DOH ${nf(inv.doh, 0)} ngày`]
  tags.forEach((s, i) => out.push(txt(s, 380, 630 + i * 22, 160, { fontSize: 9, bold: true, color: C.white }), hline(380, 646 + i * 22, 160, '#777777', 0.7)))
  return out
}

function lineChart(d: ReportData, x: number, y: number, w: number, h: number): Item[] {
  const rows = d.tr.flow
  const out: Item[] = []
  const max = Math.max(1, ...rows.flatMap((r) => [r.in, r.out])) * 1.1
  const px = (i: number) => (i / Math.max(1, rows.length - 1)) * w
  const py = (v: number) => h - (v / max) * h
  for (let g = 0; g <= 4; g++) out.push(hline(x, y + (h / 4) * g, w, '#3a3a3a', 0.5))
  const series = (key: 'in' | 'out', color: string, lw: number): Item => ({ canvas: [{ type: 'polyline', lineWidth: lw, lineColor: color, closePath: false, points: rows.map((r, i) => ({ x: px(i), y: py(r[key]) })) }], ...at(x, y) }) as Item
  out.push(series('in', '#8d8d8d', 1.4), series('out', C.white, 2))
  const last = rows[rows.length - 1]
  if (last) {
    out.push(txt(`Xuất ${nf(last.out)}`, x + w - 54, y + py(last.out) - 16, 70, { fontSize: 7.5, bold: true, color: C.white }), txt(`Nhập ${nf(last.in)}`, x + w - 54, y + py(last.in) + 5, 70, { fontSize: 7.5, color: '#9a9a9a' }))
  }
  const step = Math.max(1, Math.ceil(rows.length / 8))
  rows.forEach((r, i) => {
    if (i % step === 0 || i === rows.length - 1) out.push(txt(r.label, x + px(i) - 14, y + h + 6, 28, { fontSize: 7, color: '#8d8d8d', alignment: 'center' }))
  })
  return out
}

function pageTransport(d: ReportData): Item[] {
  const { tr } = d
  const out: Item[] = [...chrome(4, true), ...title('Transport', '& Cost', 64, true)]
  const half = (W - MX * 2) / 2
  out.push(...stat(MX, 190, half - 10, nf(tr.shipments), 'Shipments', `${signed(pct(tr.shipments, tr.prevShipments))} so với 30 ngày trước`))
  out.push(...stat(MX + half, 190, half - 10, `${money(tr.cost)}₫`, 'Logistics cost', `${signed(pct(tr.cost, tr.prevCost))} so với 30 ngày trước; ${nf(tr.costPct, 1)}% giá trị hàng`))
  out.push(...stat(MX, 268, half - 10, `${nf(tr.onTime * 100, 0)}%`, 'On-time delivery', 'Chuyến đã đến và đúng hạn trong 30 ngày'))
  out.push(...stat(MX + half, 268, half - 10, `${nf(tr.costPerUnit)}₫`, 'Cost per unit', `${nf(tr.units)} đơn vị hàng đã vận chuyển`))
  // --- Goods flow ---
  out.push(txt('Goods flow', MX, 360, 200, { fontSize: 13, bold: true, color: '#8d8d8d' }), txt(`Units per week · AC · ${d.mode}`, MX, 378, 300, { fontSize: 7.5, color: '#8d8d8d' }))
  out.push(...lineChart(d, MX + 6, 402, W - MX * 2 - 70, 150))
  // --- Chi phí theo phương thức/loại phí ---
  out.push(...head('Logistics cost breakdown', MX, 594, 300, true), txt('VND · AC last 30 days · Δ vs. previous 30 days', MX, 612, 300, { fontSize: 7.5, color: '#8d8d8d' }))
  const rows = tr.costRows.slice(0, 4)
  const maxC = Math.max(1, ...rows.map((r) => r.cur))
  rows.forEach((r, i) => {
    const y = 634 + i * 22
    const bw = (r.cur / maxC) * 100
    const dv = pct(r.cur, r.prev)
    out.push(txt(r.label, MX, y + 1, 70, { fontSize: 8.5, color: C.white }), rect(MX + 74, y, bw, 12, '#e4e4e4'), txt(`${money(r.cur)}₫`, MX + 74 + bw + 6, y + 1, 70, { fontSize: 8.5, bold: true, color: C.white }))
    // Với chi phí: tăng = bất lợi (đỏ), giảm = có lợi (xanh) – IBCS
    out.push(txt(signed(dv), MX + 250, y + 1, 50, { fontSize: 8.5, bold: true, color: dv === undefined ? '#8d8d8d' : dv > 0 ? C.badD : C.goodD, alignment: 'right' }))
  })
  // --- Top lanes ---
  const lx = 372
  out.push(...head('Top lanes', lx, 594, W - MX - lx, true), txt('Last 90 days · by volume', lx, 612, 160, { fontSize: 7.5, color: '#8d8d8d' }))
  tr.lanes.slice(0, 5).forEach((l, i) => {
    const y = 634 + i * 22
    out.push(txt(l.name, lx, y, 118, { fontSize: 8, color: C.white }), txt(`${nf(l.shipments)}`, lx + 112, y, 26, { fontSize: 8, color: '#b0b0b0', alignment: 'right' }), txt(`${nf(l.onTime * 100, 0)}%`, lx + 140, y, 30, { fontSize: 8, bold: true, color: l.onTime < 0.9 ? C.badD : C.white, alignment: 'right' }))
  })
  out.push(txt('Số liệu vận tải là dữ liệu mẫu suy ra từ phiếu nhập/xuất.', MX, 760, W - MX * 2, { fontSize: 7, color: '#777777' }))
  return out
}

function pageAlerts(d: ReportData): Item[] {
  const { al } = d
  const out: Item[] = [...chrome(5, false), ...title('Alerts', '& Actions', 64)]
  out.push(txt(`${nf(al.critical)} SKU nghiêm trọng · ${nf(al.warning)} SKU cần theo dõi · ${nf(al.reorderN)} SKU đề xuất đặt hàng (≈ ${money(al.reorderValue)}₫)`, MX, 188, W - MX * 2, { fontSize: 9, color: '#333333' }))
  // --- Bảng cảnh báo ưu tiên ---
  const cols: [string, number, number][] = [
    ['Product', MX, 170],
    ['Alert', MX + 178, 118],
    ['Recommended action', MX + 304, W - MX * 2 - 304],
  ]
  out.push(txt('Priority alerts', MX, 214, 200, { fontSize: 12, bold: true, color: C.ink }))
  cols.forEach(([h, x, w]) => out.push(txt(h, x, 238, w, { fontSize: 7.5, bold: true, color: C.muted })))
  out.push(hline(MX, 250, W - MX * 2, C.ink, 0.8))
  const rows = al.priority.slice(0, 7)
  rows.forEach((r, i) => {
    const y = 256 + i * 34
    out.push(txt([{ text: r.name, bold: true }, { text: `\n${r.sku}`, color: C.muted, fontSize: 7 }], cols[0][1], y, cols[0][2], { fontSize: 8, lineHeight: 1.15 }), txt(r.title, cols[1][1], y, cols[1][2], { fontSize: 8, bold: r.level === 'critical', color: r.level === 'critical' ? C.bad : '#333333', lineHeight: 1.15 }), txt(r.action, cols[2][1], y, cols[2][2], { fontSize: 7.5, color: '#333333', lineHeight: 1.15 }), hline(MX, y + 29, W - MX * 2, C.g3, 0.5))
  })
  // --- Đề xuất đặt hàng ---
  const ry = 520
  out.push(txt('Reorder suggestions', MX, ry, 200, { fontSize: 12, bold: true, color: C.ink }), txt(`${nf(al.reorderN)} SKU · up to order-up-to level`, MX + 150, ry + 3, 250, { fontSize: 7.5, color: C.muted }))
  const rc: [string, number, number, 'left' | 'right'][] = [
    ['Product', MX, 190, 'left'],
    ['Supplier', MX + 196, 110, 'left'],
    ['On hand', MX + 310, 50, 'right'],
    ['ROP', MX + 364, 40, 'right'],
    ['Order', MX + 408, 55, 'right'],
    ['Value (VND)', MX + 466, W - MX * 2 - 466, 'right'],
  ]
  rc.forEach(([h, x, w, a]) => out.push(txt(h, x, ry + 26, w, { fontSize: 7.5, bold: true, color: C.muted, alignment: a })))
  out.push(hline(MX, ry + 38, W - MX * 2, C.ink, 0.8))
  al.reorder.slice(0, 6).forEach((r, i) => {
    const y = ry + 44 + i * 22
    const cells = [r.name, r.supplier, nf(r.onHand), nf(r.rop), `${nf(r.qty)} ${r.unit}`, money(r.value)]
    rc.forEach(([, x, w, a], k) => out.push(txt(cells[k], x, y, w, { fontSize: 8, bold: k === 0 || k === 4, alignment: a, color: '#222222' })))
    out.push(hline(MX, y + 16, W - MX * 2, C.g3, 0.5))
  })
  // --- Ghi chú nền đen ---
  out.push(rect(MX, 700, W - MX * 2, 82, C.dark))
  out.push(txt('Báo cáo dựa trên dữ liệu mẫu lưu trong trình duyệt. Tồn kho an toàn SS = Z·√(LT·σd² + d²·σLT²); ROP = d·LT + SS; vòng quay = (Σ xuất × 365 / kỳ) ÷ tồn bình quân. Xuất kho theo FIFO; hạn dùng = ngày nhập + shelf life.', MX + 16, 716, 330, { fontSize: 8, lineHeight: 1.4, color: '#d0d0d0' }))
  ;['Reorder point', 'Safety stock', 'FIFO aging', 'Turnover & DOH'].forEach((s, i) => out.push(txt(s, 392, 714 + i * 15, 150, { fontSize: 8, bold: true, color: C.white }), hline(392, 726 + i * 15, 150, '#777777', 0.6)))
  return out
}

async function toDataUrl(src: string): Promise<string | undefined> {
  try {
    const blob = await (await fetch(src)).blob()
    return await new Promise<string>((res, rej) => {
      const fr = new FileReader()
      fr.onload = () => res(String(fr.result))
      fr.onerror = () => rej(fr.error)
      fr.readAsDataURL(blob)
    })
  } catch {
    return undefined
  }
}

export async function reportDefinition(d: ReportData): Promise<TDocumentDefinitions> {
  const logo = await toDataUrl('/images/logo-starttrain-light.png')
  const content: Item[] = [...pageCover(d), pageStart(), ...pageSummary(d), pageStart(), ...pageInventory(d), pageStart(), ...pageTransport(d), pageStart(), ...pageAlerts(d)]
  return {
    info: { title: `StockWise – Analysis report (${d.mode})`, author: 'StockWise', subject: `Data as of ${d.asOf}` },
    pageSize: 'A4',
    pageMargins: [0, 0, 0, 0],
    defaultStyle: { font: 'Roboto', fontSize: 9, color: C.ink },
    images: logo ? { logo } : {},
    // Nền: bìa (khối đen phía trên + xám nhạt phía dưới), trang 4 tối toàn trang
    background: (page: number) => {
      if (page === 1) return [{ canvas: [{ type: 'rect', x: 0, y: 0, w: W, h: 485, color: '#171717' }, { type: 'rect', x: 0, y: 485, w: W, h: H - 485, color: '#ececec' }] }]
      if (page === 4) return [{ canvas: [{ type: 'rect', x: 0, y: 0, w: W, h: H, color: '#171717' }] }]
      return null
    },
    content: content as Content[],
  }
}

export async function buildReportBlob(d: ReportData): Promise<Blob> {
  const def = await reportDefinition(d)
  return new Promise((res) => pdfMake.createPdf(def).getBlob((b: Blob) => res(b)))
}

export function reportFileName(d: ReportData) {
  return `StockWise-Analysis-${d.mode.replace(/\s+/g, '')}-${d.asOf.split('/').reverse().join('')}.pdf`
}

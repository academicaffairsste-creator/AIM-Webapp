/**
 * Engine PHÂN TÍCH CHẨN ĐOÁN cho báo cáo PDF (logic thuần, chạy trong trình duyệt, KHÔNG gọi dịch vụ AI bên ngoài).
 *
 * Quy trình "tổng quan → breakdown":
 *   1. Tổng quan (KPI toàn kho + vận tải).
 *   2. Với mỗi định hướng người dùng chọn: tìm vấn đề ở cấp tổng → tách theo nhóm hàng / nhà cung cấp / phương thức →
 *      đi sâu vào phần đóng góp lớn nhất → tới cấp SKU hoặc tuyến/loại phí thì DỪNG (không tách được nữa) và kết luận nguyên nhân.
 *   3. Xong một vấn đề mới sang vấn đề khác (duyệt theo chiều sâu).
 * Mỗi nút (DiagNode) có: nhận định bằng chữ, số liệu cần chú ý, biểu đồ + đánh giá biểu đồ, và lý do dừng nếu là lá.
 * Chuỗi nhận định dùng ký hiệu: **đậm**, !!vấn đề nghiêm trọng!!, [[chỉ số cần xem kỹ]] (do export/report.ts vẽ).
 */
import type { Settings, SkuMetrics } from './types'
import type { Totals } from './engine'
import { addDays, diffDays, fmtInt, fmtMoney, fmtNum, iso, parseISO } from './format'
import { deepen } from './deepen'
import { costBreakdown, inRange, LANES, laneName, laneStats, MODE_LABEL, MODES, summarize, type Mode, type Shipment } from './logistics'

// ---------- Kiểu dữ liệu ----------
export type Topic = 'DEADSTOCK' | 'STOCKOUT' | 'AGING' | 'LOGISTICS'
export const TOPICS: { key: Topic; title: string; desc: string }[] = [
  { key: 'DEADSTOCK', title: 'Vốn đọng trong hàng chậm', desc: 'Hàng slow / không luân chuyển đang giữ bao nhiêu vốn, tập trung ở đâu, vì sao.' },
  { key: 'STOCKOUT', title: 'Nguy cơ thiếu hàng', desc: 'SKU dưới điểm đặt hàng lại hoặc đã hết hàng, doanh số bị đe dọa, nguyên nhân từng SKU.' },
  { key: 'AGING', title: 'Tuổi tồn kho và hạn dùng', desc: 'Giá trị tồn lưu kho lâu, lô cận date hoặc quá hạn, vi phạm FIFO.' },
  { key: 'LOGISTICS', title: 'Chi phí và giao hàng', desc: 'Chi phí logistics tăng ở đâu (phương thức, tuyến, loại phí) và các tuyến giao trễ.' },
]

export type ChartSpec =
  | { kind: 'hbar'; title: string; unit: string; rows: { label: string; value: number; display: string; hi?: boolean }[] }
  | { kind: 'vcol'; title: string; unit: string; rows: { label: string; value: number; display: string; hi?: boolean }[] }
  | { kind: 'line'; title: string; unit: string; labels: string[]; series: { name: string; values: number[]; strong?: boolean }[] }
  | { kind: 'stack'; title: string; unit: string; parts: { label: string; value: number; display: string }[] }

export type Severity = 'bad' | 'watch' | 'ok'

export interface Act {
  when: '48h' | '7d' | '30d'
  owner: string
  text: string
  kpi: string
}

export interface DiagNode {
  id: string
  level: number // 1 = vấn đề ở cấp tổng, 2.. = các lần breakdown
  title: string
  trail: string[] // đường đi từ tổng quan tới nút này
  severity: Severity
  brief: string // 1 dòng cho màn hình chọn đầu mục
  finding: string[] // các đoạn nhận định
  evidence: { label: string; value: string; flag?: boolean }[]
  chart?: ChartSpec
  chartNote?: string[] // đánh giá biểu đồ
  link?: string // mối liên hệ với biểu đồ trước đó ({{prev}} / {{this}} được thay bằng số hình)
  stop?: string // lý do dừng breakdown (chỉ ở nút lá)
  action?: string // hành động đề xuất (nút lá)
  sections?: { h: string; body: string[] }[] // diễn giải sâu (do deepen.ts thêm)
  acts?: Act[] // kế hoạch hành động có người phụ trách / thời hạn / chỉ tiêu
  children: DiagNode[]
}

export interface Issue {
  id: string
  topic: Topic
  title: string
  severity: Severity
  impact: number // quy đổi VND để xếp hạng
  headline: string
  root: DiagNode
  conclusion?: { h: string; body: string[] }[]
}

export interface DiagInput {
  asOf: string // yyyy-mm-dd
  mode: 'ALL' | Mode
  totals: Totals
  metrics: SkuMetrics[]
  settings: Settings
  ships: Shipment[] // đã lọc theo phương thức đang chọn
  ageLabels: string[]
}

export interface Overview {
  kpis: { label: string; value: string; note: string }[]
  paragraphs: string[]
  chart: ChartSpec
  chartNote: string[]
}

export interface Diagnosis {
  asOf: string
  modeLabel: string
  focus: Topic[]
  overview: Overview
  links: { h: string; body: string[] }[] // mối liên hệ giữa các vấn đề
  issues: Issue[] // đã xếp theo mức nghiêm trọng, rồi quy mô ảnh hưởng
  stages: string[] // nhật ký các bước đã chạy (hiển thị khi chờ)
}

// ---------- Tiện ích ----------
const B = (s: string | number) => `**${s}**`
const HOT = (s: string | number) => `!!${s}!!`
const W = (s: string | number) => `[[${s}]]`
const money = (n: number) => `${fmtMoney(n)}₫`
const pc = (x: number, d = 0) => `${fmtNum(x * 100, d)}%`
const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0)
const sevRank: Record<Severity, number> = { bad: 0, watch: 1, ok: 2 }
const shortName = (s: string, n = 34) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

/** Chọn phần đóng góp lớn: mỗi phần ≥ minShare tổng, tối đa maxN, dừng khi đã phủ `cover` */
function pickTop<T>(rows: { item: T; value: number }[], total: number, minShare = 0.2, maxN = 2, cover = 0.75) {
  const sorted = rows.filter((r) => r.value > 0).toSorted((a, b) => b.value - a.value)
  const out: { item: T; value: number; share: number }[] = []
  let acc = 0
  for (const r of sorted) {
    const share = total ? r.value / total : 0
    if (share < minShare || out.length >= maxN) break
    out.push({ ...r, share })
    acc += share
    if (acc >= cover) break
  }
  return out
}

function groupBy<T>(items: T[], key: (x: T) => string) {
  const m = new Map<string, T[]>()
  for (const x of items) m.set(key(x), [...(m.get(key(x)) ?? []), x])
  return [...m]
}

function node(p: Omit<DiagNode, 'children'> & { children?: DiagNode[] }): DiagNode {
  return { children: [], ...p }
}

// ===================================================================================
// 1) VỐN ĐỌNG TRONG HÀNG CHẬM
// ===================================================================================
function skuStuckCause(m: SkuMetrics, s: Settings): { cause: string; action: string } {
  const p = m.product
  const doh = m.avgDaily > 0 ? m.onHand / m.avgDaily : Infinity
  if (m.daysSinceLastOut >= s.deadDays) {
    return {
      cause: `Không phát sinh xuất kho ${HOT(`${fmtInt(m.daysSinceLastOut)} ngày`)} (ngưỡng ${s.deadDays} ngày) trong khi còn ${W(`${fmtInt(m.onHand)} ${p.unit}`)} (${money(m.value)}). Nhu cầu gần như đã biến mất nên tồn kho không còn đường thoát.`,
      action: `Ngừng nhập ${p.name}; xả hàng bằng combo hoặc giảm giá; nếu còn hạn thì trả nhà cung cấp ${p.supplier}.`,
    }
  }
  if (m.onHand > m.orderUpTo * 1.5 && m.orderUpTo > 0) {
    return {
      cause: `Tồn hiện tại cao gấp ${W(`${fmtNum(m.onHand / m.orderUpTo, 1)} lần`)} mức order-up-to (${fmtInt(m.orderUpTo)} ${p.unit}), tức đã ${HOT('đặt vượt nhu cầu')}. DOH ${W(Number.isFinite(doh) ? `${fmtNum(doh, 0)} ngày` : '> 999 ngày')}.`,
      action: `Điều chỉnh chính sách đặt hàng ${p.name}: giảm lượng đặt về bội số quy cách ${p.packSize} và tạm dừng đặt cho tới khi tồn về dưới ROP.`,
    }
  }
  if (p.packSize > 0 && m.avgDaily > 0 && p.packSize / m.avgDaily > 30) {
    return {
      cause: `Quy cách đặt tối thiểu ${W(`${fmtInt(p.packSize)} ${p.unit}`)} lớn hơn ${HOT(`${fmtNum(p.packSize / m.avgDaily, 0)} ngày`)} nhu cầu (${fmtNum(m.avgDaily, 1)} ${p.unit}/ngày), nên mỗi lần đặt đều tạo tồn dư dài ngày.`,
      action: `Thương lượng với ${p.supplier} giảm MOQ / quy cách đóng gói, hoặc gộp đơn với SKU cùng nhóm.`,
    }
  }
  return {
    cause: `Vòng quay chỉ ${W(`${fmtNum(m.turnover, 1)} vòng/năm`)}, tuổi tồn TB ${fmtNum(m.avgAge, 0)} ngày: nhu cầu yếu kéo dài nhưng chưa tới mức ngừng xuất.`,
    action: `Theo dõi hằng tuần ${p.name}; đẩy khuyến mãi nhẹ và giảm mức tồn mục tiêu.`,
  }
}

function deadstockIssue(inp: DiagInput): Issue | null {
  const { metrics: ms, totals: t, settings: s } = inp
  const stuck = ms.filter((m) => (m.class === 'SLOW' || m.class === 'DEAD') && m.value > 0)
  const stuckVal = sum(stuck, (m) => m.value)
  const share = t.value ? stuckVal / t.value : 0
  const dead = stuck.filter((m) => m.class === 'DEAD')
  const deadVal = sum(dead, (m) => m.value)
  const sev: Severity = share >= 0.25 ? 'bad' : share >= 0.1 ? 'watch' : 'ok'
  const T = ['Tổng quan', 'Vốn đọng']

  const root = node({
    id: 'dead.1',
    level: 1,
    title: 'Vốn đang nằm trong hàng chậm và không luân chuyển',
    trail: T,
    severity: sev,
    brief: `${money(stuckVal)} · ${pc(share)} giá trị tồn · ${stuck.length} SKU`,
    finding: [
      `Hàng slow moving và không luân chuyển đang giữ ${HOT(money(stuckVal))}, bằng ${HOT(pc(share, 1))} giá trị tồn kho (${stuck.length} trên ${t.skus} SKU). ${sev === 'ok' ? 'Mức này nằm dưới ngưỡng cảnh báo 10% nên chưa phải vấn đề cần xử lý gấp.' : 'Ngưỡng cảnh báo của báo cáo là 10% giá trị tồn; mức hiện tại ' + (sev === 'bad' ? 'cao hơn hai lần ngưỡng đó' : 'đã vượt ngưỡng') + '.'}`,
      `Phần lớn nằm ở ${B(`${dead.length} SKU không luân chuyển`)} (${money(deadVal)}), tức là hàng đã ngừng bán chứ không chỉ bán chậm. Phần còn lại ${money(stuckVal - deadVal)} thuộc ${stuck.length - dead.length} SKU slow moving, vẫn còn cơ hội cứu nếu xử lý sớm.`,
    ],
    evidence: [
      { label: 'Vốn đọng', value: money(stuckVal), flag: sev !== 'ok' },
      { label: 'Tỉ trọng tồn kho', value: pc(share, 1), flag: sev === 'bad' },
      { label: 'DOH toàn kho', value: `${fmtNum(t.doh, 0)} ngày` },
      { label: 'Vòng quay', value: `${fmtNum(t.turnover, 1)}x/năm`, flag: t.turnover < s.slowTurnover },
    ],
    chart: {
      kind: 'stack',
      title: 'Cơ cấu giá trị tồn theo tốc độ luân chuyển',
      unit: '% giá trị tồn',
      parts: [
        { label: 'Fast', value: t.valueByClass.FAST, display: money(t.valueByClass.FAST) },
        { label: 'Trung bình', value: t.valueByClass.MEDIUM, display: money(t.valueByClass.MEDIUM) },
        { label: 'Slow', value: t.valueByClass.SLOW, display: money(t.valueByClass.SLOW) },
        { label: 'Không luân chuyển', value: t.valueByClass.DEAD, display: money(t.valueByClass.DEAD) },
      ],
    },
    chartNote: [
      `Biểu đồ cho thấy hàng fast moving giữ ${pc(t.value ? t.valueByClass.FAST / t.value : 0)} giá trị tồn, trong khi hai khối slow và không luân chuyển cộng lại giữ ${pc(share)}. Vốn đang phân bổ ${share >= 0.1 ? 'chưa tương xứng với khả năng bán ra' : 'khá hợp lý so với tốc độ bán'}.`,
    ],
  })
  if (stuck.length === 0) return { id: 'dead', topic: 'DEADSTOCK', title: 'Vốn đọng trong hàng chậm', severity: 'ok', impact: 0, headline: 'Không có SKU slow hoặc không luân chuyển.', root: { ...root, stop: 'Không có SKU nào thuộc nhóm này nên không cần breakdown.' } }

  // --- Cấp 2: tách theo nhóm hàng, nếu phân tán thì thử theo nhà cung cấp ---
  const dims: { key: string; label: string; of: (m: SkuMetrics) => string }[] = [
    { key: 'cat', label: 'nhóm hàng', of: (m) => m.product.category },
    { key: 'sup', label: 'nhà cung cấp', of: (m) => m.product.supplier },
  ]
  let chosen: { dim: (typeof dims)[number]; rows: [string, SkuMetrics[]][]; picks: ReturnType<typeof pickTop<[string, SkuMetrics[]]>> } | undefined
  let firstRows: [string, SkuMetrics[]][] = []
  for (const dim of dims) {
    const rows = groupBy(stuck, dim.of)
    if (!firstRows.length) firstRows = rows
    const picks = pickTop(rows.map((r) => ({ item: r, value: sum(r[1], (m) => m.value) })), stuckVal, 0.2, 2)
    if (picks.length) {
      chosen = { dim, rows, picks }
      break
    }
  }
  if (!chosen) {
    root.children = [
      node({
        id: 'dead.2.flat',
        level: 2,
        title: 'Vốn đọng phân tán, không có điểm tập trung',
        trail: [...T, 'Phân tách'],
        severity: sev,
        brief: 'Không nhóm hàng / nhà cung cấp nào chiếm ≥ 20%',
        finding: [`Khi tách vốn đọng theo nhóm hàng rồi theo nhà cung cấp, ${HOT('không có phần nào chiếm từ 20%')} tổng vốn đọng. Điều này cho thấy hàng chậm là vấn đề ${B('mang tính hệ thống')} của chính sách đặt hàng và dự báo, không phải do một nhóm hay một nhà cung cấp riêng lẻ.`],
        evidence: [{ label: 'Số nhóm hàng có vốn đọng', value: fmtInt(firstRows.length) }],
        stop: 'Phân bổ đều nên không còn điểm nào để đi sâu thêm. Chuyển sang vấn đề khác.',
        action: 'Rà soát toàn bộ tham số đặt hàng (mức phục vụ, chu kỳ rà soát) thay vì xử lý từng nhóm.',
      }),
    ]
  } else {
    const { dim, rows, picks } = chosen
    const top = rows.map(([k, v]) => ({ k, v: sum(v, (m) => m.value) })).toSorted((a, b) => b.v - a.v)
    const lead = picks[0]
    const cum = sum(picks, (p) => p.share)
    const l2 = node({
      id: `dead.2.${dim.key}`,
      level: 2,
      title: `Vốn đọng tập trung ở ${dim.label} nào`,
      trail: [...T, `Theo ${dim.label}`],
      severity: sev,
      brief: `${lead.item[0]} dẫn đầu ${pc(lead.share)}${picks.length > 1 ? ` · ${picks.length} ${dim.label} chiếm ${pc(cum)}` : ''}`,
      finding: [
        `Tách ${money(stuckVal)} vốn đọng theo ${dim.label}: ${HOT(lead.item[0])} giữ ${W(money(lead.value))}, bằng ${HOT(pc(lead.share))} tổng vốn đọng.${picks.length > 1 ? ` Cùng với ${B(picks[1].item[0])} (${pc(picks[1].share)}), hai ${dim.label} này chiếm ${HOT(pc(cum))}.` : ''}`,
        dim.key === 'sup' ? 'Nhóm hàng không cho thấy điểm tập trung nên báo cáo chuyển sang tách theo nhà cung cấp; kết quả cho thấy vấn đề gắn với chính sách mua từ các nhà cung cấp này.' : `Vì vậy việc xử lý nên bắt đầu ở ${picks.length > 1 ? 'hai nhóm' : 'nhóm'} này thay vì dàn trải toàn bộ danh mục.`,
      ],
      evidence: [
        { label: `${dim.label} dẫn đầu`, value: lead.item[0], flag: true },
        { label: 'Vốn đọng của nó', value: money(lead.value), flag: true },
        { label: 'Tỉ trọng', value: pc(lead.share, 1) },
      ],
      chart: { kind: 'hbar', title: `Vốn đọng theo ${dim.label}`, unit: 'VND', rows: top.slice(0, 6).map((r) => ({ label: shortName(r.k, 26), value: r.v, display: money(r.v), hi: picks.some((p) => p.item[0] === r.k) })) },
      chartNote: [`Cột đậm là phần cần đi sâu. Độ dài chênh lệch giữa cột đầu và các cột sau cho thấy vốn đọng ${lead.share >= 0.4 ? 'tập trung rõ rệt' : 'có xu hướng tập trung nhưng chưa tuyệt đối'} chứ không dàn đều.`],
    })
    // --- Cấp 3: từng nhóm dẫn đầu → SKU ---
    l2.children = picks.map((pk, i) => {
      const [gname, items] = pk.item
      const skus = items.toSorted((a, b) => b.value - a.value)
      const gval = pk.value
      const skuPicks = pickTop(skus.map((m) => ({ item: m, value: m.value })), gval, 0.25, 2)
      const nDead = items.filter((m) => m.class === 'DEAD').length
      const avgOut = sum(items, (m) => Math.min(m.daysSinceLastOut, 999)) / items.length
      const l3 = node({
        id: `dead.3.${i}`,
        level: 3,
        title: `${dim.label[0].toUpperCase()}${dim.label.slice(1)} ${gname}: SKU nào giữ vốn`,
        trail: [...T, `Theo ${dim.label}`, gname],
        severity: sev,
        brief: `${items.length} SKU · ${money(gval)} · ${nDead} không luân chuyển`,
        finding: [
          `Trong ${gname} có ${B(`${items.length} SKU`)} bị đọng, tổng ${HOT(money(gval))}; ${nDead} SKU đã ${nDead ? 'không luân chuyển' : 'chưa tới mức không luân chuyển'}. Số ngày không xuất trung bình là ${W(`${fmtNum(avgOut, 0)} ngày`)}.`,
          skuPicks.length
            ? `${B(shortName(skuPicks[0].item.product.name, 46))} đứng đầu với ${money(skuPicks[0].value)} (${HOT(pc(skuPicks[0].value / gval))} vốn đọng của ${dim.label} này)${skuPicks.length > 1 ? `, tiếp theo là ${shortName(skuPicks[1].item.product.name, 40)}` : ''}.`
            : `Không SKU nào chiếm từ 25% vốn đọng của ${dim.label} này: vốn dàn trải trên nhiều SKU nhỏ.`,
        ],
        evidence: [
          { label: 'Số SKU đọng', value: fmtInt(items.length) },
          { label: 'Giá trị đọng', value: money(gval), flag: true },
          { label: 'Ngày không xuất TB', value: fmtNum(avgOut, 0), flag: avgOut >= s.deadDays },
        ],
        chart: { kind: 'hbar', title: `Giá trị tồn của SKU đọng trong ${gname}`, unit: 'VND', rows: skus.slice(0, 6).map((m) => ({ label: shortName(m.product.name, 26), value: m.value, display: money(m.value), hi: skuPicks.some((p) => p.item === m) })) },
        chartNote: [`Chỉ ${Math.min(skuPicks.length || 1, 6)} SKU đầu bảng đã chiếm ${pc(sum(skus.slice(0, Math.max(1, skuPicks.length)), (m) => m.value) / gval)} giá trị đọng của ${dim.label}; phần đuôi dài còn lại có giá trị nhỏ.`],
        link: `{{prev}} chỉ ra vốn đọng dồn vào ${gname}; {{this}} cho thấy trong ${dim.label} đó vấn đề lại ${skuPicks.length ? 'nằm ở một vài SKU cụ thể' : 'trải trên nhiều SKU nhỏ'}. Hai hình cùng chứng minh rằng ${skuPicks.length ? 'cần xử lý đúng SKU thay vì giảm giá cả nhóm' : 'nguyên nhân gốc nằm ở chính sách đặt hàng chung chứ không ở từng SKU'}.`,
        stop: skuPicks.length ? undefined : 'Vốn đọng dàn trải trên nhiều SKU, không SKU nào chiếm ≥ 25% nên dừng ở cấp này.',
        action: skuPicks.length ? undefined : `Rà soát chính sách đặt hàng chung của ${gname} (mức tồn mục tiêu, quy cách đặt).`,
      })
      // --- Cấp 4: SKU → nguyên nhân (nút lá) ---
      l3.children = skuPicks.map((sp, k) => {
        const m = sp.item
        const c = skuStuckCause(m, s)
        return node({
          id: `dead.4.${i}.${k}`,
          level: 4,
          title: `${shortName(m.product.name, 60)} (${m.product.sku})`,
          trail: [...T, `Theo ${dim.label}`, gname, m.product.sku],
          severity: sev,
          brief: `${money(m.value)} · ${m.class === 'DEAD' ? 'không luân chuyển' : 'slow'} · không xuất ${fmtInt(m.daysSinceLastOut)} ngày`,
          finding: [c.cause, `SKU này một mình giữ ${W(pc(sp.value / stuckVal, 1))} tổng vốn đọng của toàn kho. Nhà cung cấp: ${m.product.supplier}; giá vốn ${money(m.product.cost)}/${m.product.unit}.`],
          evidence: [
            { label: 'Tồn hiện tại', value: `${fmtInt(m.onHand)} ${m.product.unit}` },
            { label: 'Không xuất', value: `${fmtInt(m.daysSinceLastOut)} ngày`, flag: m.daysSinceLastOut >= s.deadDays },
            { label: 'Tuổi tồn TB', value: `${fmtNum(m.avgAge, 0)} ngày`, flag: m.avgAge > s.ageWarnDays },
            { label: 'Vòng quay', value: `${fmtNum(m.turnover, 1)}x`, flag: true },
          ],
          stop: 'Đã tới cấp SKU và xác định được nguyên nhân trực tiếp. Không thể tách nhỏ hơn nữa.',
          action: c.action,
        })
      })
      return l3
    })
    root.children = [l2]
  }
  return { id: 'dead', topic: 'DEADSTOCK', title: 'Vốn đọng trong hàng chậm', severity: sev, impact: stuckVal, headline: `${money(stuckVal)} (${pc(share)} giá trị tồn) nằm trong ${stuck.length} SKU chậm hoặc không luân chuyển.`, root }
}

// ===================================================================================
// 2) NGUY CƠ THIẾU HÀNG
// ===================================================================================
function skuStockoutCause(m: SkuMetrics): { cause: string; action: string } {
  const p = m.product
  const doh = m.avgDaily > 0 ? m.onHand / m.avgDaily : Infinity
  const cv = m.avgDaily > 0 ? m.stdDaily / m.avgDaily : 0
  const order = `Đặt ${fmtInt(m.suggestOrder)} ${p.unit} từ ${p.supplier} (≈ ${money(m.suggestOrder * p.cost)}) để đưa tồn về mức order-up-to.`
  let main: string
  if (m.onHand <= 0) main = `${HOT('Đã hết hàng')}: tồn bằng 0 trong khi nhu cầu bình quân ${W(`${fmtNum(m.avgDaily, 1)} ${p.unit}/ngày`)}, mỗi ngày đứt hàng là một ngày mất doanh số.`
  else if (doh < p.leadTime) main = `Tồn chỉ đủ ${HOT(`${fmtNum(doh, 1)} ngày`)} bán, ngắn hơn lead time ${W(`${p.leadTime} ngày`)}; nếu đặt hôm nay hàng vẫn về trễ nên ${B('đứt hàng là chắc chắn')} trước khi hàng tới.`
  else main = `Tồn ${fmtInt(m.onHand)} ${p.unit} đã thấp hơn điểm đặt hàng lại ${W(fmtInt(m.reorderPoint))}, đủ ${fmtNum(doh, 1)} ngày bán so với lead time ${p.leadTime} ngày.`
  let why: string
  if (cv > 0.6) why = `Nguyên nhân gốc: nhu cầu ${HOT('biến động mạnh')} (hệ số biến thiên ${W(fmtNum(cv, 2))}), tồn an toàn ${fmtInt(m.safetyStock)} ${p.unit} không đủ đệm khi cầu tăng đột biến.`
  else if (p.leadTimeStd >= 2 || p.leadTime >= 10) why = `Nguyên nhân gốc: lead time ${HOT('dài hoặc không ổn định')} (${p.leadTime} ngày, độ lệch ${fmtNum(p.leadTimeStd, 1)} ngày) làm khoảng thời gian cần che chắn lớn.`
  else why = `Nguyên nhân gốc: ${HOT('bỏ lỡ điểm đặt hàng lại')}. Nhu cầu ổn định (hệ số biến thiên ${fmtNum(cv, 2)}) và lead time ngắn, nên đây là lỗi vận hành đặt hàng chứ không phải do thị trường.`
  return { cause: `${main} ${why}`, action: order }
}

function stockoutIssue(inp: DiagInput): Issue | null {
  const { metrics: ms, settings: s } = inp
  const active = ms.filter((m) => m.class !== 'DEAD')
  const risk = active.filter((m) => m.reorderPoint > 0 && m.onHand <= m.reorderPoint)
  const out = risk.filter((m) => m.onHand <= 0)
  const belowSS = risk.filter((m) => m.onHand > 0 && m.onHand <= m.safetyStock)
  const belowROP = risk.filter((m) => m.onHand > m.safetyStock)
  const share = active.length ? risk.length / active.length : 0
  const totalOut = sum(active, (m) => m.outValue)
  const salesRisk = sum(risk, (m) => m.outValue)
  const sev: Severity = out.length > 0 || share >= 0.2 ? 'bad' : share >= 0.08 ? 'watch' : 'ok'
  const need = sum(risk, (m) => m.suggestOrder * m.product.cost)
  const T = ['Tổng quan', 'Thiếu hàng']
  const root = node({
    id: 'stk.1',
    level: 1,
    title: 'SKU dưới điểm đặt hàng lại và nguy cơ đứt hàng',
    trail: T,
    severity: sev,
    brief: `${risk.length} SKU dưới ROP · ${out.length} hết hàng · ${pc(totalOut ? salesRisk / totalOut : 0)} doanh số bị đe dọa`,
    finding: [
      `Có ${HOT(`${risk.length} SKU`)} (${pc(share, 1)} số SKU đang bán) đã xuống dưới điểm đặt hàng lại, trong đó ${HOT(`${out.length} SKU đã hết hàng`)} và ${belowSS.length} SKU nằm dưới cả tồn an toàn. Các SKU này tạo ra ${W(pc(totalOut ? salesRisk / totalOut : 0, 1))} giá trị xuất kho của toàn kho, tức là phần doanh số đang bị đe dọa.`,
      `Để đưa toàn bộ về mức order-up-to cần đặt thêm khoảng ${B(money(need))}. ${out.length ? 'Ưu tiên tuyệt đối là các SKU đã hết hàng vì mỗi ngày chậm đặt là mất doanh số.' : 'Chưa có SKU nào hết hàng nên vẫn còn thời gian bổ sung có kế hoạch.'}`,
    ],
    evidence: [
      { label: 'SKU dưới ROP', value: fmtInt(risk.length), flag: sev !== 'ok' },
      { label: 'Đã hết hàng', value: fmtInt(out.length), flag: out.length > 0 },
      { label: 'Doanh số bị đe dọa', value: pc(totalOut ? salesRisk / totalOut : 0, 1), flag: sev === 'bad' },
      { label: 'Cần đặt thêm', value: money(need) },
    ],
    chart: {
      kind: 'stack',
      title: 'Tình trạng đủ hàng của SKU đang bán',
      unit: 'số SKU',
      parts: [
        { label: 'Hết hàng', value: out.length, display: `${out.length} SKU` },
        { label: 'Dưới tồn an toàn', value: belowSS.length, display: `${belowSS.length} SKU` },
        { label: 'Dưới ROP', value: belowROP.length, display: `${belowROP.length} SKU` },
        { label: 'Đủ hàng', value: active.length - risk.length, display: `${active.length - risk.length} SKU` },
      ],
    },
    chartNote: [`Phần ${out.length + belowSS.length ? 'đậm bên trái (hết hàng và dưới tồn an toàn)' : 'bên trái'} là rủi ro tức thời; phần dưới ROP vẫn còn đệm nhưng cần đặt ngay. Phần đủ hàng chiếm ${pc(active.length ? (active.length - risk.length) / active.length : 0)} số SKU đang bán.`],
  })
  if (!risk.length) return { id: 'stk', topic: 'STOCKOUT', title: 'Nguy cơ thiếu hàng', severity: 'ok', impact: 0, headline: 'Không có SKU nào dưới điểm đặt hàng lại.', root: { ...root, stop: 'Không có SKU rủi ro nên không cần breakdown.' } }

  const groups = groupBy(risk, (m) => m.product.category)
  const picks = pickTop(groups.map((g) => ({ item: g, value: sum(g[1], (m) => m.outValue) })), salesRisk, 0.2, 2)
  if (!picks.length) {
    root.children = [
      node({
        id: 'stk.2.flat',
        level: 2,
        title: 'Rủi ro thiếu hàng phân tán giữa các nhóm',
        trail: [...T, 'Theo nhóm hàng'],
        severity: sev,
        brief: 'Không nhóm hàng nào chiếm ≥ 20% doanh số rủi ro',
        finding: [`Các SKU dưới ROP rải đều trên ${groups.length} nhóm hàng, không nhóm nào chiếm từ 20% doanh số bị đe dọa. Đây là dấu hiệu ${HOT('quy trình bổ sung chung bị chậm')} (không kích hoạt đặt hàng đúng lúc) chứ không phải vấn đề của một nhóm.`],
        evidence: [{ label: 'Số nhóm có SKU rủi ro', value: fmtInt(groups.length) }],
        stop: 'Phân tán đều nên không còn điểm để đi sâu thêm. Chuyển sang vấn đề khác.',
        action: 'Thiết lập cảnh báo tự động khi tồn xuống ROP và chốt chu kỳ rà soát đơn hàng hằng ngày.',
      }),
    ]
  } else {
    const lead = picks[0]
    const rows = groups.map(([k, v]) => ({ k, v: sum(v, (m) => m.outValue), n: v.length })).toSorted((a, b) => b.v - a.v)
    const l2 = node({
      id: 'stk.2',
      level: 2,
      title: 'Rủi ro thiếu hàng tập trung ở nhóm hàng nào',
      trail: [...T, 'Theo nhóm hàng'],
      severity: sev,
      brief: `${lead.item[0]} chiếm ${pc(lead.share)} doanh số rủi ro`,
      finding: [
        `Xếp theo doanh số bị đe dọa, ${HOT(lead.item[0])} đứng đầu với ${lead.item[1].length} SKU rủi ro, chiếm ${HOT(pc(lead.share))} tổng doanh số rủi ro${picks.length > 1 ? `; ${B(picks[1].item[0])} đứng thứ hai (${pc(picks[1].share)})` : ''}.`,
        'Doanh số được dùng để xếp hạng (không dùng số SKU) vì một SKU bán chạy hết hàng gây thiệt hại lớn hơn nhiều SKU bán chậm.',
      ],
      evidence: [
        { label: 'Nhóm dẫn đầu', value: lead.item[0], flag: true },
        { label: 'SKU rủi ro trong nhóm', value: fmtInt(lead.item[1].length) },
        { label: 'Tỉ trọng doanh số rủi ro', value: pc(lead.share, 1), flag: true },
      ],
      chart: { kind: 'hbar', title: 'Giá trị xuất kho của SKU dưới ROP theo nhóm hàng', unit: 'VND', rows: rows.slice(0, 6).map((r) => ({ label: shortName(r.k, 26), value: r.v, display: `${money(r.v)} · ${r.n} SKU`, hi: picks.some((p) => p.item[0] === r.k) })) },
      chartNote: [`Cột đậm là các nhóm cần xử lý trước. Khoảng cách giữa cột đầu và cột thứ ba cho thấy rủi ro ${lead.share >= 0.4 ? 'dồn vào một nhóm' : 'có trọng tâm nhưng còn lan ra các nhóm khác'}.`],
    })
    l2.children = picks.map((pk, i) => {
      const [gname, items] = pk.item
      const sorted = items.toSorted((a, b) => a.onHand / Math.max(1, a.reorderPoint) - b.onHand / Math.max(1, b.reorderPoint))
      const skuPicks = pickTop(items.map((m) => ({ item: m, value: m.outValue })), pk.value, 0.25, 2)
      const l3 = node({
        id: `stk.3.${i}`,
        level: 3,
        title: `Nhóm ${gname}: SKU nào sắp đứt hàng`,
        trail: [...T, 'Theo nhóm hàng', gname],
        severity: sev,
        brief: `${items.length} SKU dưới ROP · ${money(pk.value)} doanh số`,
        finding: [
          `${gname} có ${HOT(`${items.length} SKU`)} dưới ROP, tạo ${W(money(pk.value))} giá trị xuất kho. Biểu đồ xếp SKU theo ${B('độ phủ')} = tồn hiện tại chia cho ROP; độ phủ càng thấp càng gần đứt hàng.`,
          skuPicks.length ? `${B(shortName(skuPicks[0].item.product.name, 46))} vừa có độ phủ thấp vừa đóng góp ${HOT(pc(skuPicks[0].value / pk.value))} doanh số của nhóm nên là SKU phải xử lý đầu tiên.` : 'Doanh số của nhóm dàn đều trên nhiều SKU, không SKU nào chiếm ≥ 25%.',
        ],
        evidence: [
          { label: 'SKU dưới ROP', value: fmtInt(items.length) },
          { label: 'Đã hết hàng', value: fmtInt(items.filter((m) => m.onHand <= 0).length), flag: items.some((m) => m.onHand <= 0) },
          { label: 'Cần đặt thêm', value: money(sum(items, (m) => m.suggestOrder * m.product.cost)) },
        ],
        chart: { kind: 'hbar', title: `Độ phủ tồn so với ROP trong ${gname}`, unit: '% ROP', rows: sorted.slice(0, 6).map((m) => ({ label: shortName(m.product.name, 26), value: Math.max(0, (m.onHand / Math.max(1, m.reorderPoint)) * 100), display: `${fmtNum((m.onHand / Math.max(1, m.reorderPoint)) * 100, 0)}%`, hi: skuPicks.some((p) => p.item === m) })) },
        chartNote: ['Mốc 100% là đúng điểm đặt hàng lại. Các cột càng ngắn càng gấp; cột đậm là SKU vừa gấp vừa chiếm doanh số lớn.'],
        link: `{{prev}} xếp hạng theo giá trị doanh số bị đe dọa, còn {{this}} xếp hạng theo mức độ cạn tồn. Khi một SKU vừa ở nhóm dẫn đầu của {{prev}} vừa nằm đầu bảng {{this}}, đó là chỗ thiệt hại lớn nhất và cần đặt hàng trước.`,
        stop: skuPicks.length ? undefined : 'Doanh số dàn đều, không SKU nào chiếm ≥ 25% nên dừng ở cấp nhóm.',
        action: skuPicks.length ? undefined : `Đặt bổ sung đồng loạt cho ${items.length} SKU của ${gname} theo đề xuất order-up-to.`,
      })
      l3.children = skuPicks.map((sp, k) => {
        const m = sp.item
        const c = skuStockoutCause(m)
        return node({
          id: `stk.4.${i}.${k}`,
          level: 4,
          title: `${shortName(m.product.name, 60)} (${m.product.sku})`,
          trail: [...T, 'Theo nhóm hàng', gname, m.product.sku],
          severity: sev,
          brief: m.onHand <= 0 ? `Hết hàng · cầu ${fmtNum(m.avgDaily, 1)}/ngày` : `Tồn ${fmtInt(m.onHand)} / ROP ${fmtInt(m.reorderPoint)}`,
          finding: [c.cause, `SKU này đóng góp ${W(money(m.outValue))} giá trị xuất trong kỳ phân tích, bằng ${W(pc(totalOut ? m.outValue / totalOut : 0, 1))} toàn kho.`],
          evidence: [
            { label: 'Tồn / ROP', value: `${fmtInt(m.onHand)} / ${fmtInt(m.reorderPoint)}`, flag: true },
            { label: 'Cầu TB', value: `${fmtNum(m.avgDaily, 1)}/ngày` },
            { label: 'Lead time', value: `${m.product.leadTime} ngày`, flag: m.product.leadTime >= 10 },
            { label: 'Tồn an toàn', value: fmtInt(m.safetyStock) },
          ],
          stop: 'Đã tới cấp SKU và xác định được nguyên nhân trực tiếp. Không thể tách nhỏ hơn nữa.',
          action: c.action,
        })
      })
      return l3
    })
    root.children = [l2]
  }
  return { id: 'stk', topic: 'STOCKOUT', title: 'Nguy cơ thiếu hàng', severity: sev, impact: need, headline: `${risk.length} SKU dưới điểm đặt hàng lại (${out.length} đã hết hàng), đe dọa ${pc(totalOut ? salesRisk / totalOut : 0)} giá trị xuất kho.`, root }
}

// ===================================================================================
// 3) TUỔI TỒN KHO & HẠN DÙNG
// ===================================================================================
function aging(inp: DiagInput): Issue | null {
  const { metrics: ms, totals: t, settings: s, ageLabels } = inp
  const old = (m: SkuMetrics) => (m.ageBuckets[3] ?? 0) + (m.ageBuckets[4] ?? 0)
  const oldVal = (t.ageBuckets[3] ?? 0) + (t.ageBuckets[4] ?? 0)
  const share = t.value ? oldVal / t.value : 0
  const expired = sum(ms, (m) => m.expiredQty)
  const nearExp = sum(ms, (m) => m.nearExpiryQty)
  const sev: Severity = share >= 0.2 || expired > 0 ? 'bad' : share >= 0.07 || nearExp > 0 ? 'watch' : 'ok'
  const T = ['Tổng quan', 'Tuổi tồn']
  const root = node({
    id: 'age.1',
    level: 1,
    title: 'Giá trị tồn đã lưu kho lâu và rủi ro hạn dùng',
    trail: T,
    severity: sev,
    brief: `${pc(share)} giá trị tồn > 90 ngày · ${fmtInt(expired)} quá hạn · ${fmtInt(nearExp)} cận date`,
    finding: [
      `${HOT(pc(share, 1))} giá trị tồn kho (${money(oldVal)}) đã nằm trong kho trên 90 ngày, tuổi tồn bình quân gia quyền ${W(`${fmtNum(t.avgAge, 0)} ngày`)}. ${share >= 0.2 ? 'Tỉ trọng này cao: vốn bị khóa lâu và rủi ro hết hạn tăng dần.' : share >= 0.07 ? 'Chưa nghiêm trọng nhưng cần theo dõi vì hàng FMCG mất giá nhanh khi gần hết hạn.' : 'Tồn kho nhìn chung còn mới.'}`,
      `Về hạn dùng: ${expired > 0 ? HOT(`${fmtInt(expired)} đơn vị đã quá hạn`) : 'chưa có lô quá hạn'}${nearExp > 0 ? `, và ${W(`${fmtInt(nearExp)} đơn vị cận date`)} (còn ≤ ${s.nearExpiryPct}% hạn dùng)` : ''}. ${expired > 0 ? 'Lô quá hạn phải tách khỏi tồn khả dụng và hạch toán hao hụt.' : ''}`,
    ],
    evidence: [
      { label: 'Tồn > 90 ngày', value: money(oldVal), flag: sev !== 'ok' },
      { label: 'Tỉ trọng', value: pc(share, 1), flag: share >= 0.2 },
      { label: 'Quá hạn', value: `${fmtInt(expired)} đv`, flag: expired > 0 },
      { label: 'Cận date', value: `${fmtInt(nearExp)} đv`, flag: nearExp > 0 },
    ],
    chart: { kind: 'vcol', title: 'Giá trị tồn theo nhóm tuổi', unit: 'VND', rows: t.ageBuckets.map((v, i) => ({ label: `${ageLabels[i]} ngày`, value: v, display: money(v), hi: i >= 3 })) },
    chartNote: [`Hai cột bên phải (trên 90 ngày) là phần cần quan tâm, tổng ${money(oldVal)}. Nếu đường nét của biểu đồ dốc xuống nhanh từ trái sang phải thì kho đang luân chuyển tốt; ở đây cột 0–30 ngày chiếm ${pc(t.value ? (t.ageBuckets[0] ?? 0) / t.value : 0)} giá trị.`],
  })
  if (sev === 'ok') return { id: 'age', topic: 'AGING', title: 'Tuổi tồn kho và hạn dùng', severity: 'ok', impact: 0, headline: 'Tồn kho còn mới, chưa có rủi ro hạn dùng.', root: { ...root, stop: 'Chỉ số trong ngưỡng an toàn nên không cần breakdown.' } }

  const withOld = ms.filter((m) => old(m) > 0 || m.expiredQty > 0)
  const groups = groupBy(withOld, (m) => m.product.category)
  const base = oldVal || 1
  const picks = pickTop(groups.map((g) => ({ item: g, value: sum(g[1], old) })), base, 0.2, 2)
  if (!picks.length) {
    root.children = [
      node({
        id: 'age.2.flat',
        level: 2,
        title: 'Hàng tồn lâu không tập trung ở nhóm nào',
        trail: [...T, 'Theo nhóm hàng'],
        severity: sev,
        brief: 'Không nhóm hàng nào chiếm ≥ 20% tồn > 90 ngày',
        finding: ['Khi tách phần tồn trên 90 ngày theo nhóm hàng, không nhóm nào chiếm từ 20%. Nguyên nhân nằm ở nguyên tắc xuất kho (FIFO) và nhịp nhập hàng chung, không phải do một nhóm riêng.'],
        evidence: [{ label: 'Số nhóm có tồn lâu', value: fmtInt(groups.length) }],
        stop: 'Phân tán đều nên không còn điểm để đi sâu thêm.',
        action: 'Kiểm tra việc tuân thủ FIFO khi soạn hàng xuất và giảm lô nhập lớn.',
      }),
    ]
  } else {
    const lead = picks[0]
    const rows = groups.map(([k, v]) => ({ k, v: sum(v, old) })).toSorted((a, b) => b.v - a.v)
    const l2 = node({
      id: 'age.2',
      level: 2,
      title: 'Tồn lâu tập trung ở nhóm hàng nào',
      trail: [...T, 'Theo nhóm hàng'],
      severity: sev,
      brief: `${lead.item[0]} giữ ${pc(lead.share)} tồn > 90 ngày`,
      finding: [`Phần tồn trên 90 ngày dồn vào ${HOT(lead.item[0])} (${W(money(lead.value))}, ${HOT(pc(lead.share))} tổng tồn lâu)${picks.length > 1 ? ` và ${B(picks[1].item[0])} (${pc(picks[1].share)})` : ''}.`],
      evidence: [
        { label: 'Nhóm dẫn đầu', value: lead.item[0], flag: true },
        { label: 'Tồn > 90 ngày', value: money(lead.value), flag: true },
        { label: 'Tỉ trọng', value: pc(lead.share, 1) },
      ],
      chart: { kind: 'hbar', title: 'Giá trị tồn trên 90 ngày theo nhóm hàng', unit: 'VND', rows: rows.slice(0, 6).map((r) => ({ label: shortName(r.k, 26), value: r.v, display: money(r.v), hi: picks.some((p) => p.item[0] === r.k) })) },
      chartNote: [`Cột đậm là nhóm cần xử lý trước; so với biểu đồ tuổi tồn ở trên, biểu đồ này cho biết phần "trên 90 ngày" thực sự do nhóm nào tạo ra.`],
      link: `{{prev}} cho biết ${pc(share)} giá trị tồn đã già; {{this}} chỉ ra phần già đó đến từ ${lead.item[0]}. Hai hình khớp nhau nghĩa là việc làm sạch tồn lâu có thể bắt đầu từ một nhóm thay vì toàn kho.`,
    })
    l2.children = picks.map((pk, i) => {
      const [gname, items] = pk.item
      const sorted = items.toSorted((a, b) => old(b) - old(a))
      const skuPicks = pickTop(sorted.map((m) => ({ item: m, value: old(m) })), pk.value, 0.25, 2)
      const l3 = node({
        id: `age.3.${i}`,
        level: 3,
        title: `Nhóm ${gname}: SKU nào có tồn lâu`,
        trail: [...T, 'Theo nhóm hàng', gname],
        severity: sev,
        brief: `${items.length} SKU · ${money(pk.value)} tồn > 90 ngày`,
        finding: [
          `${gname} có ${B(`${items.length} SKU`)} với tồn trên 90 ngày, tổng ${HOT(money(pk.value))}.`,
          skuPicks.length ? `${B(shortName(skuPicks[0].item.product.name, 46))} giữ ${HOT(pc(skuPicks[0].value / pk.value))} phần tồn lâu của nhóm.` : 'Tồn lâu dàn trải trên nhiều SKU nhỏ, không SKU nào chiếm ≥ 25%.',
        ],
        evidence: [
          { label: 'SKU có tồn lâu', value: fmtInt(items.length) },
          { label: 'Giá trị > 90 ngày', value: money(pk.value), flag: true },
          { label: 'Đơn vị quá hạn', value: fmtInt(sum(items, (m) => m.expiredQty)), flag: items.some((m) => m.expiredQty > 0) },
        ],
        chart: { kind: 'hbar', title: `Giá trị tồn trên 90 ngày của SKU trong ${gname}`, unit: 'VND', rows: sorted.slice(0, 6).map((m) => ({ label: shortName(m.product.name, 26), value: old(m), display: money(old(m)), hi: skuPicks.some((p) => p.item === m) })) },
        chartNote: ['SKU đầu bảng vừa có tồn lâu lớn vừa là nơi cần kiểm tra lô hàng cụ thể.'],
        stop: skuPicks.length ? undefined : 'Dàn trải nhiều SKU, không SKU nào ≥ 25% nên dừng ở cấp nhóm.',
        action: skuPicks.length ? undefined : `Thực hiện kiểm kê lô và xuất theo FIFO cho toàn bộ ${gname}.`,
      })
      l3.children = skuPicks.map((sp, k) => {
        const m = sp.item
        const p = m.product
        const ratio = p.shelfLife ? m.oldestAge / p.shelfLife : 0
        let cause: string
        let action: string
        if (m.expiredQty > 0) {
          cause = `Đã có ${HOT(`${fmtInt(m.expiredQty)} ${p.unit} quá hạn`)} (lô cũ nhất ${fmtInt(m.oldestAge)} ngày so với hạn dùng ${p.shelfLife} ngày). Phần này không còn bán được và phải hạch toán hao hụt.`
          action = `Tách ${fmtInt(m.expiredQty)} ${p.unit} quá hạn của ${p.name} khỏi tồn khả dụng, lập biên bản hủy; rà soát quy trình xuất FIFO.`
        } else if (ratio >= 0.7) {
          cause = `Lô cũ nhất đã dùng ${HOT(pc(ratio))} hạn dùng (${fmtInt(m.oldestAge)}/${p.shelfLife} ngày) và còn ${W(`${fmtInt(m.nearExpiryQty)} ${p.unit}`)} cận date. Nếu không xả sớm sẽ thành hàng quá hạn.`
          action = `Xả ngay lô cũ của ${p.name} (giảm giá hoặc ưu tiên xuất cho kênh tiêu thụ nhanh).`
        } else if (m.daysSinceLastOut >= s.deadDays) {
          cause = `Không xuất ${HOT(`${fmtInt(m.daysSinceLastOut)} ngày`)} nên các lô cũ không có đường ra; tuổi tồn TB ${W(`${fmtNum(m.avgAge, 0)} ngày`)}.`
          action = `Ngừng nhập ${p.name} và xử lý lô tồn như hàng không luân chuyển.`
        } else {
          cause = `Lô cũ nhất ${W(`${fmtInt(m.oldestAge)} ngày`)} trong khi tuổi tồn TB ${fmtNum(m.avgAge, 0)} ngày: ${HOT('xuất không theo FIFO')} hoặc nhập lô lớn hơn nhu cầu nên lô đầu bị bỏ lại phía sau.`
          action = `Kiểm tra vị trí xếp và quy trình soạn hàng của ${p.name} để xuất lô cũ trước; giảm quy cách đặt hàng.`
        }
        return node({
          id: `age.4.${i}.${k}`,
          level: 4,
          title: `${shortName(p.name, 60)} (${p.sku})`,
          trail: [...T, 'Theo nhóm hàng', gname, p.sku],
          severity: sev,
          brief: `${money(old(m))} tồn > 90 ngày · lô cũ ${fmtInt(m.oldestAge)} ngày`,
          finding: [cause, `Hạn dùng ${p.shelfLife} ngày; điều kiện bảo quản ${p.storage ?? 'thường'}; nhà cung cấp ${p.supplier}.`],
          evidence: [
            { label: 'Lô cũ nhất', value: `${fmtInt(m.oldestAge)} ngày`, flag: ratio >= 0.7 },
            { label: 'Hạn dùng', value: `${p.shelfLife} ngày` },
            { label: 'Cận date', value: `${fmtInt(m.nearExpiryQty)} ${p.unit}`, flag: m.nearExpiryQty > 0 },
            { label: 'Quá hạn', value: `${fmtInt(m.expiredQty)} ${p.unit}`, flag: m.expiredQty > 0 },
          ],
          stop: 'Đã tới cấp SKU và lô hàng, xác định được nguyên nhân trực tiếp. Không thể tách nhỏ hơn nữa.',
          action,
        })
      })
      return l3
    })
    root.children = [l2]
  }
  return { id: 'age', topic: 'AGING', title: 'Tuổi tồn kho và hạn dùng', severity: sev, impact: oldVal, headline: `${pc(share)} giá trị tồn (${money(oldVal)}) đã lưu kho trên 90 ngày; ${fmtInt(expired)} đơn vị quá hạn.`, root }
}

// ===================================================================================
// 4) LOGISTICS: CHI PHÍ & GIAO TRỄ
// ===================================================================================
function logistics(inp: DiagInput): Issue[] {
  const now = parseISO(inp.asOf)
  const cur = inRange(inp.ships, addDays(now, -29), now)
  const prev = inRange(inp.ships, addDays(now, -59), addDays(now, -30))
  const S = summarize(cur)
  const P = summarize(prev)
  if (!cur.length) return []
  const out: Issue[] = []
  const delta = S.cost - P.cost
  const dPct = P.cost ? delta / P.cost : 0
  const rateCur = S.units ? S.cost / S.units : 0
  const ratePrev = P.units ? P.cost / P.units : 0
  const volEff = (S.units - P.units) * ratePrev
  const rateEff = (rateCur - ratePrev) * S.units
  const sev: Severity = dPct >= 0.1 ? 'bad' : dPct > 0.03 ? 'watch' : 'ok'
  const T = ['Tổng quan', 'Chi phí logistics']
  // Chi phí theo tuần (8 tuần gần nhất)
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const a = addDays(now, -(8 - i) * 7 + 1)
    const b = addDays(a, 6)
    return { label: `${a.getDate()}/${a.getMonth() + 1}`, v: sum(inp.ships.filter((s) => s.depart >= iso(a) && s.depart <= iso(b)), (s) => s.cost) }
  })
  const root = node({
    id: 'log.1',
    level: 1,
    title: 'Chi phí logistics 30 ngày gần nhất',
    trail: T,
    severity: sev,
    brief: `${money(S.cost)} · ${dPct >= 0 ? '+' : '−'}${pc(Math.abs(dPct), 1)} so với kỳ trước`,
    finding: [
      `Chi phí logistics ${HOT(money(S.cost))} cho ${W(`${fmtInt(S.shipments)} chuyến`)}, ${dPct >= 0 ? 'tăng' : 'giảm'} ${HOT(`${dPct >= 0 ? '+' : '−'}${pc(Math.abs(dPct), 1)}`)} (${money(Math.abs(delta))}) so với 30 ngày trước. Chi phí bằng ${W(pc(S.value ? S.cost / S.value : 0, 1))} giá trị hàng vận chuyển.`,
      `Tách mức thay đổi thành hai phần: ${B('hiệu ứng khối lượng')} (vận chuyển nhiều hay ít đơn vị hơn) ${volEff >= 0 ? '+' : '−'}${money(Math.abs(volEff))} và ${B('hiệu ứng đơn giá')} (chi phí trên mỗi đơn vị đổi ${rateCur >= ratePrev ? 'tăng' : 'giảm'}) ${rateEff >= 0 ? '+' : '−'}${money(Math.abs(rateEff))}. ${Math.abs(rateEff) > Math.abs(volEff) ? `Phần lớn biến động đến từ ${HOT('đơn giá vận chuyển')}, không phải do chở nhiều hơn.` : 'Phần lớn biến động đến từ khối lượng hàng chuyển, nên cần so với kế hoạch bán hàng.'}`,
    ],
    evidence: [
      { label: 'Tổng chi phí', value: money(S.cost) },
      { label: 'So với kỳ trước', value: `${dPct >= 0 ? '+' : '−'}${pc(Math.abs(dPct), 1)}`, flag: sev !== 'ok' },
      { label: 'Chi phí / đơn vị', value: `${fmtInt(rateCur)}₫`, flag: rateCur > ratePrev * 1.03 },
      { label: '% giá trị hàng', value: pc(S.value ? S.cost / S.value : 0, 1) },
    ],
    chart: { kind: 'line', title: 'Chi phí logistics theo tuần', unit: 'VND', labels: weeks.map((w) => w.label), series: [{ name: 'Chi phí', values: weeks.map((w) => w.v), strong: true }] },
    chartNote: [`Đường chi phí cho thấy xu hướng ${weeks[weeks.length - 1].v >= weeks[0].v ? 'đi lên' : 'đi xuống'} trong 8 tuần: tuần gần nhất ${money(weeks[weeks.length - 1].v)} so với ${money(weeks[0].v)} ở đầu kỳ. Điểm gãy cho biết thời điểm chi phí bắt đầu lệch.`],
  })
  if (dPct <= 0.03) {
    root.stop = dPct < 0 ? 'Chi phí giảm so với kỳ trước nên không có vấn đề để breakdown.' : 'Mức tăng nhỏ hơn 3%, trong biên dao động bình thường nên không cần breakdown.'
  } else {
    // Cấp 2: theo phương thức (nếu xem tất cả) – ngược lại thẳng xuống tuyến
    const byMode = (list: Shipment[], m: Mode) => sum(list.filter((s) => s.mode === m), (s) => s.cost)
    const mdelta = MODES.map((m) => ({ m, cur: byMode(cur, m), prev: byMode(prev, m), d: byMode(cur, m) - byMode(prev, m) }))
    const posTotal = sum(mdelta.filter((x) => x.d > 0), (x) => x.d)
    const modePicks = inp.mode === 'ALL' ? pickTop(mdelta.map((x) => ({ item: x, value: x.d })), posTotal, 0.3, 1) : [{ item: mdelta.find((x) => x.m === inp.mode)!, value: delta, share: 1 }]
    const laneNode = (mode: Mode, idPrefix: string, parentTrail: string[]): DiagNode[] => {
      const lc = laneStats(cur.filter((s) => s.mode === mode))
      const lp = new Map(laneStats(prev.filter((s) => s.mode === mode)).map((l) => [l.lane, l]))
      const rows = lc.map((l) => ({ lane: l.lane, d: l.cost - (lp.get(l.lane)?.cost ?? 0), cur: l.cost, units: l.units, prevUnits: lp.get(l.lane)?.units ?? 0, prevCost: lp.get(l.lane)?.cost ?? 0 }))
      const pos = sum(rows.filter((r) => r.d > 0), (r) => r.d)
      const lpicks = pickTop(rows.map((r) => ({ item: r, value: r.d })), pos, 0.3, 2)
      if (!lpicks.length) return []
      const l3 = node({
        id: `${idPrefix}.lane`,
        level: 3,
        title: `Phương thức ${MODE_LABEL[mode]}: tuyến nào làm chi phí tăng`,
        trail: [...parentTrail, MODE_LABEL[mode]],
        severity: sev,
        brief: `${laneName(lpicks[0].item.lane)} +${money(lpicks[0].item.d)}`,
        finding: [
          `Trong ${MODE_LABEL[mode]}, mức tăng chi phí tập trung ở tuyến ${HOT(laneName(lpicks[0].item.lane))}: ${W(`+${money(lpicks[0].item.d)}`)}, chiếm ${HOT(pc(lpicks[0].share))} tổng phần tăng của phương thức này${lpicks.length > 1 ? `; tuyến ${B(laneName(lpicks[1].item.lane))} đứng sau (${pc(lpicks[1].share)})` : ''}.`,
        ],
        evidence: [
          { label: 'Tuyến dẫn đầu', value: laneName(lpicks[0].item.lane), flag: true },
          { label: 'Chi phí tăng', value: `+${money(lpicks[0].item.d)}`, flag: true },
          { label: 'Chuyến kỳ này', value: fmtInt(lc.find((l) => l.lane === lpicks[0].item.lane)?.shipments ?? 0) },
        ],
        chart: { kind: 'hbar', title: `Thay đổi chi phí theo tuyến (${MODE_LABEL[mode]})`, unit: 'VND', rows: rows.toSorted((a, b) => b.d - a.d).slice(0, 6).map((r) => ({ label: shortName(laneName(r.lane), 26), value: Math.max(0, r.d), display: `${r.d >= 0 ? '+' : '−'}${money(Math.abs(r.d))}`, hi: lpicks.some((p) => p.item.lane === r.lane) })) },
        chartNote: ['Chỉ vẽ các tuyến tăng chi phí; cột đậm là tuyến phải kiểm tra trước. Tuyến không có cột là tuyến giảm hoặc đi ngang.'],
        link: `{{prev}} cho thấy ${MODE_LABEL[mode]} là phương thức làm chi phí tăng; {{this}} thu hẹp xuống đúng tuyến gây ra phần tăng đó. Hai hình cùng trả lời "tăng ở đâu", còn lý do tăng được tách tiếp ở cấp loại phí.`,
      })
      l3.children = lpicks.map((lp2, k) => {
        const r = lp2.item
        const curL = costBreakdown(cur.filter((s) => s.lane === r.lane))
        const prevL = new Map(costBreakdown(prev.filter((s) => s.lane === r.lane)).map((c) => [c.key, c.amount]))
        const fees = curL.map((c) => ({ key: c.key, label: c.label, d: c.amount - (prevL.get(c.key) ?? 0), cur: c.amount })).toSorted((a, b) => b.d - a.d)
        const fPos = sum(fees.filter((f) => f.d > 0), (f) => f.d)
        const fPicks = pickTop(fees.map((f) => ({ item: f, value: f.d })), fPos, 0.3, 2)
        const volChange = r.prevUnits ? (r.units - r.prevUnits) / r.prevUnits : 0
        const meta = LANES.find((l) => l.id === r.lane)
        const lead = fPicks[0]?.item
        return node({
          id: `${idPrefix}.fee.${k}`,
          level: 4,
          title: `Tuyến ${laneName(r.lane)}: loại phí làm tăng chi phí`,
          trail: [...parentTrail, MODE_LABEL[mode], laneName(r.lane)],
          severity: sev,
          brief: lead ? `${lead.label} +${money(lead.d)}` : 'Không có loại phí nổi trội',
          finding: [
            lead
              ? `Ở tuyến này, loại phí ${HOT(lead.label)} tăng ${W(`+${money(lead.d)}`)}, chiếm ${HOT(pc(fPicks[0].share))} phần tăng của tuyến${fPicks.length > 1 ? `; ${B(fPicks[1].item.label)} đứng sau (${pc(fPicks[1].share)})` : ''}.`
              : 'Mức tăng được chia đều giữa các loại phí, không loại nào nổi trội.',
            `Khối lượng chuyển trên tuyến ${volChange >= 0 ? 'tăng' : 'giảm'} ${W(pc(Math.abs(volChange), 0))} (${fmtInt(r.prevUnits)} → ${fmtInt(r.units)} đơn vị) nhưng chi phí ${r.prevCost ? (r.cur / r.prevCost - 1 >= 0 ? 'tăng' : 'giảm') + ' ' + pc(Math.abs(r.cur / r.prevCost - 1), 0) : 'mới phát sinh'}. ${r.prevCost && Math.abs(r.cur / r.prevCost - 1) > Math.abs(volChange) + 0.05 ? `Chi phí tăng ${HOT('nhanh hơn')} khối lượng, tức là đơn giá trên mỗi đơn vị đã xấu đi.` : 'Chi phí tăng gần tương ứng với khối lượng nên phần lớn là do chở nhiều hơn.'}${meta ? ` Thời gian vận chuyển chuẩn của tuyến ${meta.transit} ngày.` : ''}`,
          ],
          evidence: [
            { label: 'Loại phí tăng nhiều nhất', value: lead ? lead.label : '–', flag: !!lead },
            { label: 'Mức tăng', value: lead ? `+${money(lead.d)}` : '–', flag: !!lead },
            { label: 'Khối lượng', value: `${volChange >= 0 ? '+' : '−'}${pc(Math.abs(volChange), 0)}` },
          ],
          chart: { kind: 'hbar', title: `Thay đổi theo loại phí, tuyến ${laneName(r.lane)}`, unit: 'VND', rows: fees.filter((f) => f.d > 0).slice(0, 5).map((f) => ({ label: f.label, value: f.d, display: `+${money(f.d)}`, hi: fPicks.some((p) => p.item.key === f.key) })) },
          chartNote: ['Mỗi cột là mức tăng của một loại phí so với kỳ trước; đây là cấp chi tiết nhất mà số liệu chi phí cho phép.'],
          stop: 'Đã tới cấp loại phí của từng tuyến, không còn chiều phân tách nào khác trong dữ liệu. Không thể tách nhỏ hơn nữa.',
          action: lead ? `Làm việc với nhà vận chuyển tuyến ${laneName(r.lane)} về khoản "${lead.label}"; xin báo giá cạnh tranh hoặc gom chuyến để giảm đơn giá.` : `Rà soát hợp đồng cước tuyến ${laneName(r.lane)}.`,
        })
      })
      return [l3]
    }
    if (modePicks.length && modePicks[0].item) {
      const mp = modePicks[0]
      const lead = mp.item
      const l2 = node({
        id: 'log.2',
        level: 2,
        title: inp.mode === 'ALL' ? 'Chi phí tăng ở phương thức nào' : `Chi phí ${MODE_LABEL[inp.mode as Mode]} so với kỳ trước`,
        trail: [...T, 'Theo phương thức'],
        severity: sev,
        brief: `${MODE_LABEL[lead.m]} +${money(lead.d)}`,
        finding: [
          inp.mode === 'ALL'
            ? `Phân tách theo phương thức: ${HOT(MODE_LABEL[lead.m])} tăng ${W(`+${money(lead.d)}`)}, chiếm ${HOT(pc(mp.share))} tổng phần tăng. ${mdelta.filter((x) => x.d < 0).length ? `Ngược lại ${mdelta.filter((x) => x.d < 0).map((x) => `${MODE_LABEL[x.m]} giảm ${money(-x.d)}`).join(', ')}, giảm bớt tác động chung.` : ''}`
            : `Báo cáo đang lọc riêng ${MODE_LABEL[inp.mode as Mode]} nên chuyển thẳng xuống cấp tuyến.`,
        ],
        evidence: mdelta.map((x) => ({ label: MODE_LABEL[x.m], value: `${x.d >= 0 ? '+' : '−'}${money(Math.abs(x.d))}`, flag: x === lead && x.d > 0 })),
        chart: { kind: 'hbar', title: 'Thay đổi chi phí theo phương thức so với 30 ngày trước', unit: 'VND', rows: mdelta.toSorted((a, b) => b.d - a.d).map((x) => ({ label: MODE_LABEL[x.m], value: Math.abs(x.d), display: `${x.d >= 0 ? '+' : '−'}${money(Math.abs(x.d))}`, hi: x === lead })) },
        chartNote: [`Cột đậm là phương thức đóng góp nhiều nhất vào phần tăng. Độ dài cột thể hiện biên độ thay đổi (không phân biệt tăng hay giảm); dấu cộng trừ nằm ở nhãn.`],
        link: `{{prev}} cho thấy tổng chi phí biến động theo thời gian; {{this}} chỉ ra biến động đó đến từ phương thức nào, giúp biết nên đàm phán với nhà vận chuyển nào trước.`,
      })
      l2.children = laneNode(lead.m, 'log.3', [...T, 'Theo phương thức'])
      if (!l2.children.length) {
        l2.stop = 'Mức tăng phân tán đều giữa các tuyến của phương thức này nên không còn điểm tập trung để đi sâu.'
        l2.action = `Đàm phán lại bảng giá chung với các nhà vận chuyển ${MODE_LABEL[lead.m]}.`
      }
      root.children = [l2]
    } else {
      root.stop = 'Mức tăng phân tán đều giữa các phương thức (không phương thức nào chiếm ≥ 30% phần tăng) nên không còn điểm tập trung.'
      root.action = 'Rà soát bảng giá chung của toàn bộ nhà vận chuyển.'
    }
  }
  out.push({ id: 'log', topic: 'LOGISTICS', title: 'Chi phí logistics', severity: sev, impact: Math.max(0, delta), headline: `Chi phí 30 ngày ${money(S.cost)}, ${dPct >= 0 ? '+' : '−'}${pc(Math.abs(dPct), 1)} so với kỳ trước.`, root })

  // --- Giao hàng trễ ---
  if (S.onTime < 0.9) {
    const ninety = inRange(inp.ships, addDays(now, -89), now)
    const ls = laneStats(ninety)
    const delayed = ninety.filter((s) => s.status === 'delayed')
    const byLane = groupBy(delayed, (s) => s.lane).map(([lane, l]) => ({ lane, n: l.length }))
    const picks = pickTop(byLane.map((x) => ({ item: x, value: x.n })), delayed.length, 0.3, 2)
    const T2 = ['Tổng quan', 'Giao hàng trễ']
    const sev2: Severity = S.onTime < 0.8 ? 'bad' : 'watch'
    const r2 = node({
      id: 'otd.1',
      level: 1,
      title: 'Tỉ lệ giao đúng hạn thấp',
      trail: T2,
      severity: sev2,
      brief: `${pc(S.onTime)} đúng hạn · ${delayed.length} chuyến trễ trong 90 ngày`,
      finding: [`Tỉ lệ chuyến giao đúng hạn trong 30 ngày là ${HOT(pc(S.onTime))}, thấp hơn mục tiêu 90%. Trong 90 ngày có ${W(`${delayed.length} chuyến trễ`)} trên ${ninety.length} chuyến.`],
      evidence: [
        { label: 'Đúng hạn 30 ngày', value: pc(S.onTime), flag: true },
        { label: 'Chuyến trễ (90 ngày)', value: fmtInt(delayed.length), flag: true },
        { label: 'Đang vận chuyển', value: fmtInt(S.inTransit) },
      ],
      chart: { kind: 'hbar', title: 'Tỉ lệ đúng hạn theo tuyến (90 ngày)', unit: '%', rows: ls.toSorted((a, b) => a.onTime - b.onTime).slice(0, 6).map((l) => ({ label: shortName(laneName(l.lane), 26), value: l.onTime * 100, display: pc(l.onTime), hi: l.onTime < 0.9 })) },
      chartNote: ['Cột đậm là tuyến dưới mục tiêu 90%. Các tuyến dài và quốc tế thường có tỉ lệ thấp hơn, nên cần xem tiếp ở cấp tuyến.'],
    })
    if (!picks.length) {
      r2.stop = 'Chuyến trễ rải đều trên các tuyến, không tuyến nào chiếm ≥ 30% nên không còn điểm tập trung.'
      r2.action = 'Rà soát quy trình bàn giao và lịch hẹn chung.'
    } else {
      r2.children = picks.map((pk, i) => {
        const st = ls.find((l) => l.lane === pk.item.lane)
        const meta = LANES.find((l) => l.id === pk.item.lane)
        const over = st && meta ? st.avgTransit - meta.transit : 0
        return node({
          id: `otd.2.${i}`,
          level: 2,
          title: `Tuyến ${laneName(pk.item.lane)}: vì sao giao trễ`,
          trail: [...T2, laneName(pk.item.lane)],
          severity: sev2,
          brief: `${pk.item.n} chuyến trễ · ${pc(st?.onTime ?? 0)} đúng hạn`,
          finding: [
            `Tuyến này có ${HOT(`${pk.item.n} chuyến trễ`)}, chiếm ${W(pc(pk.share))} tổng số chuyến trễ. Tỉ lệ đúng hạn của riêng tuyến là ${W(pc(st?.onTime ?? 0))}.`,
            meta && st ? `Thời gian vận chuyển thực tế trung bình ${W(`${fmtNum(st.avgTransit, 1)} ngày`)} so với chuẩn ${meta.transit} ngày (${over >= 0 ? 'chậm hơn' : 'nhanh hơn'} ${fmtNum(Math.abs(over), 1)} ngày). ${over > 0.5 ? `${HOT('Thời gian chạy thực tế vượt chuẩn')} là nguyên nhân trực tiếp: lịch hẹn nhận hàng cần dựa trên thời gian thực tế thay vì chuẩn.` : 'Thời gian chạy bình thường, nên nguyên nhân nằm ở lịch xuất phát và khâu bàn giao.'}` : '',
          ].filter(Boolean),
          evidence: [
            { label: 'Chuyến trễ', value: fmtInt(pk.item.n), flag: true },
            { label: 'Đúng hạn', value: pc(st?.onTime ?? 0), flag: (st?.onTime ?? 1) < 0.9 },
            { label: 'Thời gian chạy TB', value: `${fmtNum(st?.avgTransit ?? 0, 1)} ngày`, flag: over > 0.5 },
            { label: 'Chuẩn', value: meta ? `${meta.transit} ngày` : '–' },
          ],
          stop: 'Đã tới cấp tuyến, dữ liệu không có chiều nào nhỏ hơn (không có thông tin nhà xe hoặc từng điểm dừng). Không thể tách nhỏ hơn nữa.',
          action: `Tăng thời gian đệm cho tuyến ${laneName(pk.item.lane)}${over > 0.5 ? ` (thêm ${fmtNum(over, 1)} ngày so với chuẩn)` : ''} và làm việc với nhà vận chuyển về cam kết thời gian.`,
        })
      })
    }
    out.push({ id: 'otd', topic: 'LOGISTICS', title: 'Giao hàng trễ', severity: sev2, impact: delayed.length * 1e6, headline: `Chỉ ${pc(S.onTime)} chuyến giao đúng hạn; ${delayed.length} chuyến trễ trong 90 ngày.`, root: r2 })
  }
  return out
}

// ===================================================================================
// TỔNG QUAN + CHẠY TOÀN BỘ
// ===================================================================================
function overview(inp: DiagInput, issues: Issue[]): Overview {
  const { totals: t, settings: s, ships, asOf } = inp
  const now = parseISO(asOf)
  const S = summarize(inRange(ships, addDays(now, -29), now))
  const bad = issues.filter((i) => i.severity === 'bad')
  const watch = issues.filter((i) => i.severity === 'watch')
  const tVsSlow = t.turnover >= s.fastTurnover ? 'vượt ngưỡng fast' : t.turnover < s.slowTurnover ? 'dưới ngưỡng slow' : 'ở mức trung bình'
  return {
    kpis: [
      { label: 'Giá trị tồn kho', value: money(t.value), note: `${fmtInt(t.skus)} SKU` },
      { label: 'Vòng quay', value: `${fmtNum(t.turnover, 1)}x/năm`, note: tVsSlow },
      { label: 'DOH', value: `${fmtNum(t.doh, 0)} ngày`, note: 'số ngày tồn đủ bán' },
      { label: 'Chi phí logistics', value: money(S.cost), note: `${fmtInt(S.shipments)} chuyến · đúng hạn ${pc(S.onTime)}` },
    ],
    paragraphs: [
      `Tại ngày ${asOf.split('-').reverse().join('/')}, kho đang quản lý ${B(`${fmtInt(t.skus)} SKU`)} với giá trị tồn ${B(money(t.value))}. Vòng quay bình quân ${W(`${fmtNum(t.turnover, 1)} vòng/năm`)} (${tVsSlow}), DOH ${W(`${fmtNum(t.doh, 0)} ngày`)}. Cơ cấu: ${t.counts.FAST} SKU fast, ${t.counts.MEDIUM} trung bình, ${t.counts.SLOW} slow và ${t.counts.DEAD} không luân chuyển.`,
      issues.length
        ? `Quá trình phân tích đã đi từ bức tranh tổng thể xuống từng cấp chi tiết và phát hiện ${bad.length ? HOT(`${bad.length} vấn đề nghiêm trọng`) : 'không có vấn đề nghiêm trọng'}${watch.length ? ` cùng ${W(`${watch.length} vấn đề cần theo dõi`)}` : ''}. Mỗi vấn đề được tách tiếp cho tới khi không còn chiều phân tích nào (cấp SKU, lô hàng hoặc loại phí), rồi mới chuyển sang vấn đề kế tiếp.`
        : 'Các định hướng được chọn không phát hiện vấn đề nào vượt ngưỡng cảnh báo.',
    ],
    chart: { kind: 'stack', title: 'Cơ cấu SKU theo tốc độ luân chuyển', unit: 'số SKU', parts: [
      { label: 'Fast', value: t.counts.FAST, display: `${t.counts.FAST}` },
      { label: 'Trung bình', value: t.counts.MEDIUM, display: `${t.counts.MEDIUM}` },
      { label: 'Slow', value: t.counts.SLOW, display: `${t.counts.SLOW}` },
      { label: 'Không luân chuyển', value: t.counts.DEAD, display: `${t.counts.DEAD}` },
    ] },
    chartNote: [`Hàng fast chiếm ${pc(t.skus ? t.counts.FAST / t.skus : 0)} số SKU nhưng hàng slow và không luân chuyển chiếm ${pc(t.skus ? (t.counts.SLOW + t.counts.DEAD) / t.skus : 0)}. Tỉ lệ này là điểm xuất phát để chọn vấn đề cần đào sâu ở các phần sau.`],
  }
}

/** Chạy toàn bộ phân tích theo các định hướng đã chọn */
export function runDiagnosis(inp: DiagInput, focus: Topic[]): Diagnosis {
  const stages: string[] = ['Quét tổng quan tồn kho và vận tải']
  const issues: Issue[] = []
  const add = (label: string, f: () => Issue | Issue[] | null) => {
    stages.push(label)
    const r = f()
    if (r) issues.push(...(Array.isArray(r) ? r : [r]))
  }
  if (focus.includes('DEADSTOCK')) add('Tìm vốn đọng, tách theo nhóm hàng / nhà cung cấp, đi tới từng SKU', () => deadstockIssue(inp))
  if (focus.includes('STOCKOUT')) add('Tìm SKU dưới điểm đặt hàng lại, tách theo nhóm hàng, xác định nguyên nhân từng SKU', () => stockoutIssue(inp))
  if (focus.includes('AGING')) add('Kiểm tra tuổi tồn và hạn dùng, truy ra lô hàng gây rủi ro', () => aging(inp))
  if (focus.includes('LOGISTICS')) add('Phân rã chi phí: khối lượng và đơn giá, phương thức, tuyến, loại phí; kiểm tra giao trễ', () => logistics(inp))
  issues.sort((a, b) => sevRank[a.severity] - sevRank[b.severity] || b.impact - a.impact)
  stages.push('Xếp hạng vấn đề theo mức nghiêm trọng và quy mô ảnh hưởng')
  const ov = overview(inp, issues)
  const { links, overviewNote } = deepen(inp, issues, { chart: ov.chart, notes: ov.chartNote })
  if (overviewNote) ov.chartNote.push(overviewNote)
  return {
    asOf: inp.asOf,
    modeLabel: inp.mode === 'ALL' ? 'All modes' : MODE_LABEL[inp.mode],
    focus,
    overview: ov,
    links,
    issues,
    stages,
  }
}

/** Duyệt cây theo chiều sâu (thứ tự xuất hiện trong báo cáo) */
export function flatten(n: DiagNode): DiagNode[] {
  return [n, ...n.children.flatMap(flatten)]
}
export const stripMarks = (s: string) => s.replace(/\*\*(.+?)\*\*|!!(.+?)!!|\[\[(.+?)\]\]/g, (_, a, b, c) => a ?? b ?? c)

/** Ngày dùng cho input */
export const asOfIso = (d: Date) => iso(d)
export const daysBetween = diffDays

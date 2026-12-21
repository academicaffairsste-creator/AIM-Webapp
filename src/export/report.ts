/**
 * Báo cáo phân tích dạng TÀI LIỆU (pdfmake) – phong cách theo "Template (15).pdf" (design/repot - template):
 * A4 dọc, đen–trắng–xám, tiêu đề hai tông, bìa khối đen, ô số liệu nền đen, bảng kẻ chân mảnh.
 * Nội dung do core/diagnose.ts dựng: Tổng quan → từng vấn đề → breakdown tới khi không tách được nữa → hành động.
 * Quy tắc trình bày (document): chữ nhiều hơn biểu đồ; mỗi biểu đồ có "Nhận định"; ≥ 2 biểu đồ trong một vấn đề thì có
 * đoạn "Mối liên hệ"; vấn đề quan trọng / chỉ số cần xem kỹ được làm nổi bật bằng định dạng chữ (xem `rich`).
 * Chỉ tải khi mở hộp thoại Analysis report. Không có dữ liệu chiết khấu.
 */
import pdfMake from 'pdfmake/build/pdfmake'
import * as pdfFonts from 'pdfmake/build/vfs_fonts'
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces'
import { flatten, type ChartSpec, type DiagNode, type Diagnosis, type Issue, type Severity } from '../core/diagnose'

type VfsModule = { vfs?: Record<string, string>; pdfMake?: { vfs: Record<string, string> }; default?: VfsModule }
const fonts = pdfFonts as unknown as VfsModule
const vfs = fonts.pdfMake?.vfs ?? fonts.vfs ?? fonts.default?.pdfMake?.vfs ?? fonts.default?.vfs
;(pdfMake as unknown as { vfs: Record<string, string> | undefined }).vfs = vfs

export interface ReportInput {
  dx: Diagnosis
  selected: string[] // id các nút người dùng đã chọn
  generated: string // dd/mm/yyyy hh:mm
}

const C = { ink: '#111111', dark: '#171717', g1: '#9b9b9b', g2: '#b9b9b9', g3: '#d4d4d4', g4: '#ececec', g5: '#f4f4f4', muted: '#777777', line: '#bdbdbd', text: '#222222', white: '#ffffff' }
const W = 595.28
const H = 841.89
const MX = 40
const CW = W - MX * 2

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Item = any

// ---------- Chữ có định dạng ----------
// **đậm** · !!vấn đề nghiêm trọng!! (chữ trắng nền đen) · [[chỉ số cần xem kỹ]] (đậm nền xám)
const plain = (s: string) => s.replace(/\s*→\s*/g, ' – ')
function rich(s: string, size = 9.5, color: string = C.text, onDark = false): Item {
  const clean = plain(s)
  const runs: Item[] = []
  const re = /\*\*(.+?)\*\*|!!(.+?)!!|\[\[(.+?)\]\]/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(clean))) {
    if (m.index > last) runs.push({ text: clean.slice(last, m.index) })
    if (m[1] !== undefined) runs.push({ text: m[1], bold: true, color: onDark ? C.white : C.ink })
    else if (m[2] !== undefined) runs.push({ text: m[2], bold: true, color: onDark ? C.white : C.ink })
    else runs.push({ text: m[3], bold: true, color: onDark ? C.white : C.ink })
    last = m.index + m[0].length
  }
  if (last < clean.length) runs.push({ text: clean.slice(last) })
  return { text: runs, fontSize: size, color, lineHeight: 1.42, margin: [0, 0, 0, 7] }
}
const sevLabel: Record<Severity, string> = { bad: 'Nghiêm trọng', watch: 'Cần theo dõi', ok: 'Ổn định' }
const fmt = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(n)

// ---------- Biểu đồ trong dòng chảy tài liệu ----------
const SHADES = ['#111111', '#6e6e6e', '#b9b9b9', '#e4e4e4']

function hbar(c: Extract<ChartSpec, { kind: 'hbar' }>): Item {
  const max = Math.max(1, ...c.rows.map((r) => r.value))
  const BW = 200
  return {
    table: {
      widths: [130, BW + 4, '*'],
      body: c.rows.map((r) => [
        { text: plain(r.label), fontSize: 8, color: C.text, margin: [0, 2, 0, 0] },
        { canvas: [{ type: 'rect', x: 0, y: 1, w: Math.max(1.5, (r.value / max) * BW), h: 10, color: r.hi ? C.ink : C.g2 }] },
        { text: plain(r.display), fontSize: 8, bold: !!r.hi, color: C.ink, margin: [0, 2, 0, 0] },
      ]),
    },
    layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingTop: () => 2, paddingBottom: () => 2, paddingLeft: () => 0, paddingRight: () => 4 },
  }
}

function vcol(c: Extract<ChartSpec, { kind: 'vcol' }>): Item {
  const slot = CW / c.rows.length
  const max = Math.max(1, ...c.rows.map((r) => r.value))
  const h = 90
  const bars = c.rows.map((r, i) => {
    const bh = Math.max(1.5, (r.value / max) * h)
    const bw = Math.min(38, slot * 0.6)
    return { type: 'rect', x: i * slot + (slot - bw) / 2, y: h - bh, w: bw, h: bh, color: r.hi ? C.ink : C.g2 }
  })
  return {
    stack: [
      { canvas: [...bars, { type: 'line', x1: 0, y1: h, x2: CW, y2: h, lineWidth: 0.8, lineColor: C.ink }] },
      { columns: c.rows.map((r) => ({ width: slot, stack: [{ text: plain(r.label), fontSize: 7.5, alignment: 'center', color: C.muted }, { text: plain(r.display), fontSize: 8, bold: true, alignment: 'center', color: C.ink }] })), margin: [0, 4, 0, 0] },
    ],
  }
}

function lineChart(c: Extract<ChartSpec, { kind: 'line' }>): Item {
  const h = 90
  const max = Math.max(1, ...c.series.flatMap((s) => s.values)) * 1.1
  const n = c.labels.length
  const px = (i: number) => (i / Math.max(1, n - 1)) * (CW - 8) + 4
  const py = (v: number) => h - (v / max) * h
  const shapes: Item[] = [0, 0.5, 1].map((g) => ({ type: 'line', x1: 0, y1: h * g, x2: CW, y2: h * g, lineWidth: 0.4, lineColor: C.g3 }))
  c.series.forEach((s) => {
    shapes.push({ type: 'polyline', lineWidth: s.strong ? 2 : 1.2, lineColor: s.strong ? C.ink : C.g1, closePath: false, points: s.values.map((v, i) => ({ x: px(i), y: py(v) })) })
    s.values.forEach((v, i) => shapes.push({ type: 'ellipse', x: px(i), y: py(v), color: s.strong ? C.ink : C.g1, r1: 1.8, r2: 1.8 }))
  })
  const last = c.series.map((s) => `${s.name}: ${fmt(s.values[s.values.length - 1] ?? 0)}`).join('   ·   ')
  return {
    stack: [
      { canvas: shapes },
      { columns: c.labels.map((l) => ({ width: CW / n, text: l, fontSize: 7, alignment: 'center', color: C.muted })), margin: [0, 4, 0, 2] },
      { text: `Điểm cuối – ${last}`, fontSize: 7.5, color: C.muted },
    ],
  }
}

function stackChart(c: Extract<ChartSpec, { kind: 'stack' }>): Item {
  const total = c.parts.reduce((a, p) => a + p.value, 0) || 1
  const idx = c.parts.map((p, i) => ({ p, i })).filter((x) => x.p.value > 0)
  return {
    stack: [
      {
        table: {
          widths: idx.map((x) => (x.p.value / total) * (CW - 2)),
          body: [idx.map((x) => ({ text: x.p.value / total >= 0.08 ? `${Math.round((x.p.value / total) * 100)}%` : '', fontSize: 9, bold: true, alignment: 'center', color: x.i % 4 >= 2 ? C.ink : C.white, fillColor: SHADES[x.i % 4], margin: [0, 6, 0, 6] }))],
        },
        layout: { hLineWidth: () => 0, vLineWidth: () => 1, vLineColor: () => C.white, paddingLeft: () => 0, paddingRight: () => 0 },
      },
      { columns: c.parts.map((p, i) => ({ width: '*', text: [{ text: '   ', background: SHADES[i % 4] }, { text: '  ' }, { text: `${plain(p.label)}\n`, fontSize: 7.5, color: C.muted }, { text: plain(p.display), fontSize: 8, bold: true, color: C.ink }], fontSize: 8 })), margin: [0, 6, 0, 0] },
    ],
  }
}

/** Một biểu đồ + chú thích "Hình n" + phần "Nhận định" (luôn đi kèm). Chỉ phần biểu đồ không bị cắt trang; lời nhận định chảy tự do để không để trống trang */
function figure(c: ChartSpec, n: number, note: string[] | undefined): Item[] {
  const body = c.kind === 'hbar' ? hbar(c) : c.kind === 'vcol' ? vcol(c) : c.kind === 'line' ? lineChart(c) : stackChart(c)
  const out: Item[] = [
    {
      unbreakable: true,
      margin: [0, 4, 0, 6],
      stack: [{ text: [{ text: `Hình ${n}. ${plain(c.title)} `, bold: true }, { text: `(${plain(c.unit)})`, color: C.muted }], fontSize: 8.5, margin: [0, 0, 0, 5], color: C.ink }, body],
    },
  ]
  if (note?.length) {
    out.push({ text: 'Nhận định về biểu đồ', fontSize: 7.5, bold: true, color: C.muted, margin: [8, 2, 0, 3] })
    note.forEach((t) => out.push({ ...rich(t, 9), margin: [8, 0, 0, 6] }))
    out.push({ text: '', margin: [0, 0, 0, 4] })
  }
  return out
}

/** Hàng ô số liệu: ô cần chú ý nền đen */
function evidence(rows: DiagNode['evidence']): Item {
  const list = rows.slice(0, 4)
  const cells = list.map((r) => ({
    fillColor: r.flag ? C.dark : C.g5,
    margin: [7, 6, 7, 6],
    stack: [
      { text: plain(r.label), fontSize: 7, color: r.flag ? '#b0b0b0' : C.muted },
      { text: plain(r.value), fontSize: 11, bold: true, color: r.flag ? C.white : C.ink, margin: [0, 2, 0, 0] },
    ],
  }))
  return { margin: [0, 2, 0, 10], table: { widths: list.map(() => '*'), body: [cells] }, layout: { hLineWidth: () => 0, vLineWidth: () => 3, vLineColor: () => C.white } }
}

function callout(label: string, text: string, dark = false): Item {
  return {
    margin: [0, 4, 0, 10],
    unbreakable: true,
    table: { widths: ['*'], body: [[{ fillColor: dark ? C.dark : C.g4, margin: [10, 8, 10, 3], stack: [{ text: label, fontSize: 7.5, bold: true, color: dark ? '#b0b0b0' : C.muted, margin: [0, 0, 0, 3] }, rich(text, 9, dark ? '#e8e8e8' : C.text, dark)] }]] },
    layout: { hLineWidth: () => 0, vLineWidth: () => 0 },
  }
}

// ---------- Bìa ----------
function cover(dx: Diagnosis, generated: string, hasLogo: boolean): Item[] {
  const words: [string, string][] = [
    ['Overview', '#8a8a8a'],
    ['Findings', '#bdbdbd'],
    ['Analysis Report', C.white],
    ['Root causes', '#9a9a9a'],
    ['Evidence', '#7d7d7d'],
    ['Actions', '#666666'],
  ]
  const at = (x: number, y: number) => ({ absolutePosition: { x, y } })
  const t = (s: string, x: number, y: number, w: number, o: Item): Item => ({ columns: [{ width: w, text: s, ...o }], ...at(x, y) })
  const r = (x: number, y: number, w: number, h: number, color: string, rad = 0): Item => ({ canvas: [{ type: 'rect', x: 0, y: 0, w, h, r: rad, color }], ...at(x, y) })
  const out: Item[] = words.map(([w, c], i) => t(w, MX, 52 + i * 52, CW, { fontSize: 47, bold: true, color: c, lineHeight: 0.9 }))
  out.push(t('Từ tổng quan đến nguyên nhân gốc: phân tích từng lớp cho tới khi không thể tách nhỏ hơn, kèm hành động đề xuất.', 300, 392, 235, { fontSize: 9, color: '#bdbdbd', lineHeight: 1.3 }))
  const tiles: [number, number, string][] = [[0, 505, '#dedede'], [76, 505, '#e4e4e4'], [30, 581, '#cfcfcf'], [106, 581, '#d9d9d9'], [0, 657, '#d6d6d6'], [76, 733, '#e0e0e0']]
  for (const [x, y, c] of tiles) out.push(r(x, y, 70, 70, c, 14))
  out.push(r(246, 628, 44, 44, '#555555', 8), r(258, 640, 20, 20, '#8a8a8a', 5))
  out.push(t('StockWise', 246, 690, 300, { fontSize: 20, bold: true, color: C.ink }), t(`Analysis report · ${dx.modeLabel}`, 246, 714, 300, { fontSize: 12, bold: true, color: C.ink }))
  out.push(t(`Data as of ${dx.asOf.split('-').reverse().join('/')} · generated ${generated}`, 246, 732, 300, { fontSize: 8.5, color: C.muted }))
  if (hasLogo) out.push({ image: 'logo', width: 120, ...at(W - MX - 120, H - 70) })
  return out
}

const twoTone = (l1: string, l2: string, size = 40, brk = true): Item[] => [
  { text: plain(l1), fontSize: size, bold: true, color: C.g1, lineHeight: 0.95, ...(brk ? { pageBreak: 'before' } : { margin: [0, 26, 0, 0] }) },
  { text: plain(l2), fontSize: size, bold: true, color: C.ink, lineHeight: 0.95, margin: [0, 0, 0, 14] },
]

const sub = (h: string): Item => ({ text: plain(h), fontSize: 9.5, bold: true, color: C.ink, margin: [0, 6, 0, 3] })
const WHEN: Record<string, string> = { '48h': '48 giờ', '7d': '7 ngày', '30d': '30 ngày' }

function actsTable(acts: NonNullable<DiagNode['acts']>): Item {
  return {
    margin: [0, 2, 0, 10],
    table: {
      headerRows: 1,
      widths: [44, 78, '*', 92],
      body: [
        ['Thời hạn', 'Phụ trách', 'Việc cần làm', 'Chỉ tiêu theo dõi'].map((h) => ({ text: h, fontSize: 7.5, bold: true, color: C.muted })),
        ...acts.map((a) => [
          { text: WHEN[a.when], fontSize: 8.5, bold: true, color: a.when === '48h' ? C.white : C.ink, fillColor: a.when === '48h' ? C.dark : C.g4, alignment: 'center', margin: [0, 2, 0, 2] },
          { text: plain(a.owner), fontSize: 8, color: C.text },
          rich(a.text, 8.5),
          { text: plain(a.kpi), fontSize: 8, color: C.muted, lineHeight: 1.3 },
        ]),
      ],
    },
    layout: { hLineWidth: (i: number, n: { table: { body: unknown[] } }) => (i <= 1 || i === n.table.body.length ? 0.8 : 0.4), hLineColor: () => C.line, vLineWidth: () => 0, paddingTop: () => 5, paddingBottom: () => 1 },
  }
}

// ---------- Tóm tắt điều hành ----------
function summaryPage(dx: Diagnosis, selected: Set<string>, counter: { n: number }): Item[] {
  const o = dx.overview
  const out: Item[] = [...twoTone('Executive', 'Summary')]
  o.paragraphs.forEach((p) => out.push(rich(p)))
  out.push({
    margin: [0, 4, 0, 10],
    table: { widths: ['*', '*', '*', '*'], body: [o.kpis.map((k) => ({ fillColor: C.dark, margin: [8, 8, 8, 8], stack: [{ text: plain(k.value), fontSize: 14, bold: true, color: C.white }, { text: plain(k.label), fontSize: 8, bold: true, color: '#d0d0d0', margin: [0, 3, 0, 0] }, { text: plain(k.note), fontSize: 7, color: '#9a9a9a', margin: [0, 2, 0, 0] }] }))] },
    layout: { hLineWidth: () => 0, vLineWidth: () => 3, vLineColor: () => C.white },
  })
  out.push(...figure(o.chart, ++counter.n, o.chartNote))
  out.push({ text: 'Vấn đề phát hiện', fontSize: 12, bold: true, color: C.ink, margin: [0, 6, 0, 6] })
  const rows = dx.issues.map((i, k) => [
    { text: String(k + 1).padStart(2, '0'), fontSize: 9, bold: true, color: C.g1 },
    { stack: [{ text: plain(i.title), fontSize: 9.5, bold: true, color: C.ink }, { text: plain(i.headline.replace(/\*\*|!!|\[\[|\]\]/g, '')), fontSize: 8.5, color: C.text, margin: [0, 2, 0, 0], lineHeight: 1.3 }] },
    { text: sevLabel[i.severity], fontSize: 8, bold: i.severity === 'bad', color: i.severity === 'bad' ? C.white : C.ink, fillColor: i.severity === 'bad' ? C.dark : i.severity === 'watch' ? C.g3 : C.g5, alignment: 'center', margin: [0, 3, 0, 3] },
    { text: selected.has(i.root.id) ? 'Có trong báo cáo' : 'Không chọn', fontSize: 8, color: selected.has(i.root.id) ? C.ink : C.muted, alignment: 'right' },
  ])
  out.push({
    table: { widths: [22, '*', 72, 78], body: rows.length ? rows : [[{ text: 'Không phát hiện vấn đề vượt ngưỡng ở các định hướng đã chọn.', colSpan: 4, fontSize: 9, color: C.muted }, {}, {}, {}]] },
    layout: { hLineWidth: (i: number, n: { table: { body: unknown[] } }) => (i === 0 || i === n.table.body.length ? 0.8 : 0.4), hLineColor: () => C.line, vLineWidth: () => 0, paddingTop: () => 6, paddingBottom: () => 6 },
  })
  if (dx.links.length) {
    out.push({ text: 'Mối liên hệ giữa các vấn đề', fontSize: 12, bold: true, color: C.ink, margin: [0, 16, 0, 4] })
    dx.links.forEach((l) => {
      out.push(sub(l.h))
      l.body.forEach((b) => out.push(rich(b)))
    })
  }
  out.push(callout('Cách đọc báo cáo', 'Mỗi vấn đề bắt đầu ở **cấp tổng**, rồi được **tách theo từng lớp** (nhóm hàng, nhà cung cấp, phương thức vận tải, tuyến, SKU, loại phí). Phần đóng góp lớn nhất được đi sâu tiếp, **cho tới khi không còn chiều nào để tách**: lúc đó báo cáo ghi rõ lý do dừng, nguyên nhân, tác động nếu không xử lý và hành động có người phụ trách, thời hạn. Xong một vấn đề mới sang vấn đề tiếp theo.'))
  return out
}

// ---------- Chương cho từng vấn đề ----------
function nodeBlock(nd: DiagNode, first: boolean, selected: Set<string>, counter: { n: number }, prevFig: number): { items: Item[]; fig?: number } {
  const items: Item[] = []
  const size = nd.level <= 1 ? 13 : nd.level === 2 ? 12 : 11
  // đầu mục + đoạn đầu đi liền nhau, tránh tiêu đề mồ côi cuối trang
  const [p0, ...rest] = nd.finding
  items.push({
    unbreakable: true,
    stack: [
      { text: nd.trail.map(plain).join('  ›  '), fontSize: 7.5, color: C.g1, margin: [0, first ? 0 : 14, 0, 2] },
      { text: plain(nd.title), fontSize: size, bold: true, color: C.ink, margin: [0, 0, 0, 3] },
      { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CW, y2: 0, lineWidth: 0.8, lineColor: C.ink }], margin: [0, 0, 0, 7] },
      ...(p0 ? [rich(p0)] : []),
    ],
  })
  rest.forEach((p) => items.push(rich(p)))
  if (nd.evidence.length) items.push(evidence(nd.evidence))
  let fig: number | undefined
  if (nd.chart) {
    fig = ++counter.n
    items.push(...figure(nd.chart, fig, nd.chartNote))
    if (nd.link && prevFig) items.push(callout(`Mối liên hệ giữa Hình ${prevFig} và Hình ${fig}`, nd.link.replace(/\{\{prev\}\}/g, `Hình ${prevFig}`).replace(/\{\{this\}\}/g, `Hình ${fig}`)))
  }
  nd.sections?.forEach((sc) => {
    items.push(sub(sc.h))
    sc.body.forEach((b) => items.push(rich(b)))
  })
  const hasKids = nd.children.some((c) => selected.has(c.id))
  if (nd.stop && !hasKids) items.push(callout('Dừng breakdown tại đây', nd.stop, true))
  if (nd.acts?.length) {
    items.push(sub('Hành động đề xuất'))
    items.push(actsTable(nd.acts))
  } else if (nd.action) items.push(callout('Hành động đề xuất', nd.action))
  return { items, fig }
}

function conclusion(issue: Issue): Item[] {
  if (!issue.conclusion?.length) return []
  const rows = [
    [{ fillColor: C.dark, margin: [12, 10, 12, 2], text: `Kết luận: ${plain(issue.title)}`, fontSize: 11, bold: true, color: C.white }],
    ...issue.conclusion.map((c) => [{ fillColor: C.dark, margin: [12, 4, 12, 0], stack: [{ text: plain(c.h), fontSize: 8, bold: true, color: '#b0b0b0', margin: [0, 0, 0, 3] }, ...c.body.map((b) => rich(b, 9, '#e8e8e8', true))] }]),
    [{ fillColor: C.dark, text: '', margin: [0, 0, 0, 6] }],
  ]
  return [{ margin: [0, 14, 0, 6], table: { widths: ['*'], body: rows }, layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingTop: () => 0, paddingBottom: () => 0 } }]
}

function chapter(issue: Issue, idx: number, selected: Set<string>, counter: { n: number }): Item[] {
  const words = issue.title.split(' ')
  const half = Math.ceil(words.length / 2)
  const out: Item[] = [...twoTone(`${String(idx + 1).padStart(2, '0')}  ${words.slice(0, half).join(' ')}`, words.slice(half).join(' ') || ' ', 30, false)]
  out.push({ text: ` ${sevLabel[issue.severity]} `, bold: true, fontSize: 8.5, color: issue.severity === 'bad' ? C.white : C.ink, background: issue.severity === 'bad' ? C.dark : C.g3, margin: [0, 0, 0, 6] }, rich(issue.headline, 10.5))
  let lastFig = 0
  flatten(issue.root)
    .filter((n) => selected.has(n.id))
    .forEach((nd, k) => {
      const b = nodeBlock(nd, k === 0, selected, counter, lastFig)
      out.push(...b.items)
      if (b.fig) lastFig = b.fig
    })
  out.push(...conclusion(issue))
  return out
}

// ---------- Kế hoạch hành động ----------
function actionsPage(dx: Diagnosis, selected: Set<string>): Item[] {
  type Row = { sev: Severity; where: string; a: NonNullable<DiagNode['acts']>[number] }
  const rows: Row[] = []
  const seen = new Set<string>()
  dx.issues.forEach((i) =>
    flatten(i.root).forEach((n) => {
      if (!selected.has(n.id)) return
      n.acts?.forEach((a) => {
        const key = `${a.when}|${a.text}`
        if (seen.has(key)) return
        seen.add(key)
        rows.push({ sev: i.severity, where: n.trail.slice(-2).join(' › '), a })
      })
    }),
  )
  const rank = (s: Severity) => (s === 'bad' ? 0 : s === 'watch' ? 1 : 2)
  const out: Item[] = [...twoTone('Action', 'Plan')]
  const n48 = rows.filter((r) => r.a.when === '48h').length
  out.push(rich(rows.length ? `Kế hoạch gồm **${rows.length} việc** chia theo thời hạn: **${n48} việc trong 48 giờ**, ${rows.filter((r) => r.a.when === '7d').length} việc trong 7 ngày và ${rows.filter((r) => r.a.when === '30d').length} việc trong 30 ngày. Trong mỗi mốc, việc thuộc vấn đề **nghiêm trọng** được xếp trước. Mỗi việc có người phụ trách và chỉ tiêu để kiểm tra đã xong chưa; sau 30 ngày nên chạy lại báo cáo này để so sánh các chỉ số đầu mục.` : 'Các đầu mục đã chọn không phát sinh hành động cụ thể.'))
  for (const when of ['48h', '7d', '30d'] as const) {
    const list = rows.filter((r) => r.a.when === when).toSorted((a, b) => rank(a.sev) - rank(b.sev))
    if (!list.length) continue
    out.push({ text: { '48h': 'Trong 48 giờ tới', '7d': 'Trong 7 ngày', '30d': 'Trong 30 ngày' }[when], fontSize: 12, bold: true, color: C.ink, margin: [0, 10, 0, 5] })
    out.push({
      table: {
        headerRows: 1,
        widths: [18, 46, 86, '*', 70, 80],
        body: [
          ['#', 'Mức', 'Đối tượng', 'Việc cần làm', 'Phụ trách', 'Chỉ tiêu'].map((h) => ({ text: h, fontSize: 7.5, bold: true, color: C.muted })),
          ...list.map((r, i) => [
            { text: String(i + 1), fontSize: 8, bold: true, color: C.g1 },
            { text: r.sev === 'bad' ? 'Cao' : r.sev === 'watch' ? 'Vừa' : 'Thấp', fontSize: 8, bold: true, color: r.sev === 'bad' ? C.white : C.ink, fillColor: r.sev === 'bad' ? C.dark : C.g4, alignment: 'center', margin: [0, 2, 0, 2] },
            { text: plain(r.where), fontSize: 8, bold: true, color: C.ink },
            rich(r.a.text, 8.5),
            { text: plain(r.a.owner), fontSize: 8, color: C.text },
            { text: plain(r.a.kpi), fontSize: 7.5, color: C.muted, lineHeight: 1.3 },
          ]),
        ],
      },
      layout: { hLineWidth: (i: number, n: { table: { body: unknown[] } }) => (i <= 1 || i === n.table.body.length ? 0.8 : 0.4), hLineColor: () => C.line, vLineWidth: () => 0, paddingTop: () => 5, paddingBottom: () => 1 },
    })
  }
  out.push(callout('Phương pháp và dữ liệu', 'Phân tích chạy **ngay trong trình duyệt** bằng bộ quy tắc cố định (không gọi dịch vụ AI bên ngoài, dữ liệu không rời máy). Số liệu là **dữ liệu mẫu**; vận tải suy ra từ phiếu nhập/xuất. Công thức: SS = Z·√(LT·σd² + d²·σLT²); ROP = d·LT + SS; vòng quay = (Σ xuất × 365 / kỳ) ÷ tồn bình quân; tuổi tồn tính theo FIFO. Các kịch bản xả hàng và chi phí giữ hàng 20%/năm là **giả định minh họa**, cần thay bằng số của doanh nghiệp.', true))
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

export async function reportDefinition(input: ReportInput): Promise<TDocumentDefinitions> {
  const { dx } = input
  const selected = new Set(input.selected)
  const logo = await toDataUrl('/images/logo-starttrain-light.png')
  const counter = { n: 0 }
  const content: Item[] = [...cover(dx, input.generated, !!logo), ...summaryPage(dx, selected, counter)]
  let k = 0
  for (const issue of dx.issues) {
    if (!selected.has(issue.root.id)) continue
    content.push(...chapter(issue, k++, selected, counter))
  }
  content.push(...actionsPage(dx, selected))
  return {
    info: { title: `StockWise – Analysis report (${dx.modeLabel})`, author: 'StockWise', subject: `Data as of ${dx.asOf}` },
    pageSize: 'A4',
    pageMargins: [MX, 56, MX, 56],
    defaultStyle: { font: 'Roboto', fontSize: 9, color: C.text },
    images: logo ? { logo } : {},
    background: (page: number) => (page === 1 ? { canvas: [{ type: 'rect', x: 0, y: 0, w: W, h: 485, color: '#171717' }, { type: 'rect', x: 0, y: 485, w: W, h: H - 485, color: '#ececec' }] } : null),
    header: (page: number) => (page === 1 ? null : { text: 'StockWise analysis report', fontSize: 7, color: C.g1, margin: [MX, 24, 0, 0] }),
    footer: (page: number) => (page === 1 ? null : { text: `StockWise  |  ${String(page).padStart(2, '0')}`, fontSize: 7, color: C.g1, alignment: 'right', margin: [0, 14, MX, 0] }),
    content: content as Content[],
  } as TDocumentDefinitions
}

export async function buildReportBlob(input: ReportInput): Promise<Blob> {
  const def = await reportDefinition(input)
  return new Promise((res) => pdfMake.createPdf(def).getBlob((b: Blob) => res(b)))
}

export function reportFileName(dx: Diagnosis) {
  return `StockWise-Analysis-${dx.modeLabel.replace(/\s+/g, '')}-${dx.asOf.replace(/-/g, '')}.pdf`
}

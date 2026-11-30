/** Phiếu nhập/xuất kho dạng Word (.docx) – cùng nội dung/bố cục với bản PDF, sửa được trước khi in/ký. */
import {
  AlignmentType,
  BorderStyle,
  Document,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  type IParagraphOptions,
} from 'docx'
import { DOC, slipText, type SlipDocInput } from './slipDoc'

const hex = (c: string) => c.replace('#', '')
const FONT = 'Arial'
const W = 10466 // A4 (11906) trừ lề 0,5 inch mỗi bên (720 × 2)
const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const NO_BORDERS = { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE }

const run = (text: string, o: { bold?: boolean; italics?: boolean; size?: number; color?: string } = {}) =>
  new TextRun({ text, font: FONT, bold: o.bold, italics: o.italics, size: o.size ?? 19, color: hex(o.color ?? DOC.text) })
const para = (children: TextRun[], o: IParagraphOptions = {}) => new Paragraph({ children, spacing: { after: 40 }, ...o })

function cell(children: (Paragraph | Table)[], width: number, o: { fill?: string; borders?: object; margins?: number[]; vAlign?: 'top' | 'center' | 'bottom' } = {}) {
  const [t, r, b, l] = o.margins ?? [80, 100, 80, 100]
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders: (o.borders as never) ?? NO_BORDERS,
    shading: o.fill ? { fill: hex(o.fill), type: ShadingType.CLEAR, color: 'auto' } : undefined,
    margins: { top: t, right: r, bottom: b, left: l },
    verticalAlign: o.vAlign === 'center' ? VerticalAlign.CENTER : o.vAlign === 'bottom' ? VerticalAlign.BOTTOM : undefined,
    children,
  })
}

function table(cols: number[], rows: TableRow[], borders: object = NO_BORDERS) {
  return new Table({ width: { size: cols.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: cols, layout: TableLayoutType.FIXED, borders: borders as never, rows })
}

/** Nhãn nhỏ có vạch xanh bên trái */
const label = (text: string) =>
  new Paragraph({
    children: [run(text, { size: 16, color: DOC.muted })],
    border: { left: { style: BorderStyle.SINGLE, size: 12, color: hex(DOC.blue), space: 4 } },
    shading: { fill: hex(DOC.band), type: ShadingType.CLEAR, color: 'auto' },
    spacing: { after: 100 },
  })

const kvLines = (rows: [string, string][]) => rows.map(([k, v]) => para([run(`${k}   `, { bold: true, size: 17 }), run(v, { size: 17, color: DOC.muted })]))

export async function slipDocxBlob(input: SlipDocInput): Promise<Blob> {
  const t = slipText(input)
  const n = t.headers.length

  // ---------- Dải đầu ----------
  const head = table(
    [W],
    [
      new TableRow({
        children: [
          cell(
            [
              table(
                [5000, 3300, 2166],
                [
                  new TableRow({
                    children: [
                      cell([para([run(t.title, { size: 44, color: DOC.blue })]), para([run(t.subtitle, { size: 18, color: DOC.muted })])], 5000, { margins: [0, 0, 0, 0] }),
                      cell([para([run(t.issuerLabel, { size: 15, color: DOC.muted })]), para([run(t.issuer[0], { bold: true, size: 22 })]), ...t.issuer.slice(1).map((l) => para([run(l, { size: 16, color: DOC.muted })]))], 3300, {
                        margins: [0, 0, 0, 0],
                      }),
                      cell([para([new TextRun({ text: ' S ', font: FONT, bold: true, size: 30, color: 'FFFFFF', shading: { fill: hex(DOC.blue), type: ShadingType.CLEAR, color: 'auto' } }), run('  STOCKWISE', { bold: true, italics: true, size: 20, color: DOC.blue })])], 2166, {
                        margins: [0, 0, 0, 0],
                      }),
                    ],
                  }),
                ],
              ),
            ],
            W,
            { fill: DOC.band, margins: [360, 300, 300, 300] },
          ),
        ],
      }),
    ],
  )

  // ---------- 3 cột thông tin ----------
  const info = table(
    [4166, 3150, 3150],
    [
      new TableRow({
        children: [
          cell([label(t.partyLabel), para([run(t.party, { bold: true, size: 26 })]), para([run(t.partyNote, { size: 16, color: DOC.muted })])], 4166, { margins: [0, 120, 0, 0] }),
          cell([label(t.infoLabel), ...kvLines(t.info)], 3150, { margins: [0, 120, 0, 0] }),
          cell([label(t.valueLabel), ...kvLines(t.valueRows), para([run(t.bigLabel, { size: 16, color: DOC.muted })], { spacing: { before: 80, after: 0 } }), para([run(t.big, { size: 34, color: DOC.blue })])], 3150, { margins: [0, 0, 0, 0] }),
        ],
      }),
    ],
  )

  // ---------- Bảng hàng ----------
  const cols = t.withDisc ? [640, 1200, 3176, 700, 950, 1250, 700, 1850] : [640, 1300, 3726, 750, 1000, 1300, 1750]
  const blueLine = { style: BorderStyle.SINGLE, size: 6, color: hex(DOC.blue) }
  const right = (i: number) => (i >= t.numericFrom ? AlignmentType.RIGHT : AlignmentType.LEFT)
  const items = table(
    cols,
    [
      new TableRow({
        tableHeader: true,
        children: t.headers.map((h, i) => cell([para([run(h, { bold: true, size: 17, color: '#FFFFFF' })], { alignment: right(i), spacing: { after: 0 } })], cols[i], { fill: DOC.blue, margins: [90, 90, 90, 90] })),
      }),
      ...t.rows.map(
        (r, ri) =>
          new TableRow({
            cantSplit: true,
            children: r.map((c, i) => cell([para([run(c, { size: 17, bold: i === 2 || i === n - 1 })], { alignment: right(i), spacing: { after: 0 } })], cols[i], { fill: ri % 2 ? DOC.zebra : undefined, margins: [80, 90, 80, 90] })),
          }),
      ),
    ],
    { top: blueLine, bottom: blueLine, left: blueLine, right: blueLine, insideHorizontal: NONE, insideVertical: NONE },
  )

  // ---------- Tổng bằng chữ + ô tổng ----------
  const totalsTable = table(
    [2200, 1866],
    [
      ...t.totals.map(([k, v]) => new TableRow({ children: [cell([para([run(k, { size: 18, color: DOC.muted })])], 2200, { margins: [40, 0, 40, 0] }), cell([para([run(v, { size: 18, bold: true })], { alignment: AlignmentType.RIGHT })], 1866, { margins: [40, 0, 40, 0] })] })),
      new TableRow({
        children: [
          cell([para([run(t.totalLabel, { size: 24 })])], 2200, { margins: [140, 0, 40, 0], borders: { ...NO_BORDERS, top: { style: BorderStyle.SINGLE, size: 6, color: hex(DOC.line) } } }),
          cell([para([run(t.big, { size: 30, color: DOC.blue })], { alignment: AlignmentType.RIGHT })], 1866, { margins: [120, 0, 40, 0], borders: { ...NO_BORDERS, top: { style: BorderStyle.SINGLE, size: 6, color: hex(DOC.line) } } }),
        ],
      }),
    ],
  )
  const summary = table(
    [6400, 4066],
    [
      new TableRow({
        children: [
          cell(
            [
              para([run('Tổng tiền bằng chữ', { bold: true, size: 19 })]),
              para([run(t.words, { size: 23, color: DOC.blue })], { spacing: { after: 160 } }),
              para([run('Ghi chú', { bold: true, size: 18 })]),
              para([run(t.note, { size: 16, color: DOC.muted })]),
            ],
            6400,
            { margins: [0, 200, 0, 0] },
          ),
          cell([totalsTable], 4066, { margins: [0, 0, 0, 0] }),
        ],
      }),
    ],
  )

  // ---------- Khối ký tên (ô Thủ kho nền xanh nhạt) ----------
  const sw = Math.floor(W / 3)
  const signs = table(
    [sw, sw, W - sw * 2],
    [
      new TableRow({
        cantSplit: true,
        children: t.signers.map((s, i) =>
          cell(
            [
              para([run(s.role.toUpperCase(), { bold: true, size: 18, color: s.keeper ? DOC.blue : DOC.text })], { alignment: AlignmentType.CENTER }),
              para([run(s.sub || ' ', { size: 15, color: DOC.muted })], { alignment: AlignmentType.CENTER }),
              para([run(t.signHint, { italics: true, size: 15, color: DOC.muted })], { alignment: AlignmentType.CENTER, spacing: { after: 1100 } }),
              para([run(s.name || '…………………………………', { bold: !!s.name, size: 18, color: s.name ? DOC.text : DOC.line })], { alignment: AlignmentType.CENTER }),
            ],
            i === 2 ? W - sw * 2 : sw,
            { fill: s.keeper ? DOC.band : undefined, margins: [160, 80, 160, 80] },
          ),
        ),
      }),
    ],
  )

  // ---------- Dải chân trang ----------
  const foot = table(
    [W],
    [
      new TableRow({
        cantSplit: true,
        children: [
          cell(
            [
              table(
                [6200, 3866],
                [
                  new TableRow({
                    children: [
                      cell([para([run('Điều khoản', { bold: true, size: 19 })], { spacing: { after: 100 } }), ...t.terms.map((x) => new Paragraph({ children: [run(x, { size: 16, color: DOC.muted })], numbering: { reference: 'terms', level: 0 }, spacing: { after: 50 } }))], 6200, { margins: [0, 0, 200, 0] }),
                      cell(
                        [
                          para([run('Thông tin thêm', { bold: true, size: 19 })], { spacing: { after: 100 } }),
                          para([run(`Phiếu số ${input.slip.ref} gồm ${input.slip.lines.length} dòng hàng.`, { size: 16, color: DOC.muted })]),
                          para([run('Vui lòng ghi số phiếu khi đối chiếu, khiếu nại.', { size: 16, color: DOC.muted })]),
                        ],
                        3866,
                        { margins: [0, 0, 0, 0] },
                      ),
                    ],
                  }),
                ],
              ),
            ],
            W,
            { fill: DOC.band, margins: [260, 300, 260, 300] },
          ),
        ],
      }),
    ],
  )

  const doc = new Document({
    creator: 'StockWise',
    title: `${t.title} ${input.slip.ref}`,
    styles: { default: { document: { run: { font: FONT, size: 19 } } } },
    numbering: { config: [{ reference: 'terms', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 300 } } } }] }] },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
        children: [
          head,
          new Paragraph({ children: [], spacing: { after: 200 } }),
          info,
          new Paragraph({ children: [], spacing: { after: 240 } }),
          items,
          summary,
          para([run(t.signDate, { italics: true, size: 17 })], { alignment: AlignmentType.RIGHT, spacing: { before: 320, after: 120 } }),
          signs,
          new Paragraph({ children: [], spacing: { after: 300 } }),
          foot,
        ],
      },
    ],
  })
  return Packer.toBlob(doc)
}

/** Phiếu nhập/xuất kho dạng PDF (pdfmake + font Roboto có đủ dấu tiếng Việt) – chỉ tải khi người dùng bấm "Tải PDF". */
import pdfMake from 'pdfmake/build/pdfmake'
import * as pdfFonts from 'pdfmake/build/vfs_fonts'
import type { Content, ContentTable, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces'
import { DOC, slipText, type SlipDocInput } from './slipDoc'

type VfsModule = { vfs?: Record<string, string>; pdfMake?: { vfs: Record<string, string> }; default?: VfsModule }
const fonts = pdfFonts as unknown as VfsModule
const vfs = fonts.pdfMake?.vfs ?? fonts.vfs ?? fonts.default?.pdfMake?.vfs ?? fonts.default?.vfs
;(pdfMake as unknown as { vfs: Record<string, string> | undefined }).vfs = vfs

const M = 40 // lề trang (pt)

/** Nhãn nhỏ có vạch xanh bên trái – giống "Order By / Order To" trong mẫu */
function label(text: string): ContentTable {
  return {
    table: { body: [[{ text, fontSize: 8.5, color: DOC.muted, fillColor: DOC.band }]] },
    layout: { hLineWidth: () => 0, vLineWidth: (i) => (i === 0 ? 1.5 : 0), vLineColor: () => DOC.blue, paddingLeft: () => 5, paddingRight: () => 6, paddingTop: () => 1.5, paddingBottom: () => 1.5 },
    margin: [0, 0, 0, 6],
  }
}

function kv(rows: [string, string][]): ContentTable {
  return {
    table: { widths: ['auto', '*'], body: rows.map(([k, v]) => [{ text: k, bold: true, fontSize: 9 }, { text: v, fontSize: 9, color: DOC.muted }]) },
    layout: 'noBorders',
  }
}

export function slipPdfDefinition(input: SlipDocInput): TDocumentDefinitions {
  const t = slipText(input)
  const n = t.headers.length
  const widths = t.withDisc ? [18, 42, '*', 26, 36, 44, 26, 58] : [20, 48, '*', 30, 42, 52, 66]

  const header: TableCell[] = t.headers.map((h, i) => ({ text: h, bold: true, color: '#FFFFFF', fontSize: 9, alignment: i >= t.numericFrom ? 'right' : 'left', margin: [0, 3, 0, 3] }))
  const body: TableCell[][] = t.rows.map((r, ri) =>
    r.map((c, i) => ({ text: c, fontSize: 9, bold: i === 2 || i === n - 1, alignment: i >= t.numericFrom ? 'right' : 'left', fillColor: ri % 2 ? DOC.zebra : null, margin: [0, 2, 0, 2] }) as TableCell),
  )

  const content: Content[] = [
    // ---------- Dải đầu (tràn lề) ----------
    {
      margin: [-M, -M, -M, 0],
      table: {
        widths: ['*'],
        body: [
          [
            {
              fillColor: DOC.band,
              margin: [M, 20, M, 16],
              columns: [
                {
                  width: '*',
                  stack: [
                    { text: t.title, fontSize: 24, color: DOC.blue },
                    { text: t.subtitle, fontSize: 9.5, color: DOC.muted, margin: [0, 2, 0, 0] },
                  ],
                },
                {
                  width: 170,
                  stack: [{ text: t.issuerLabel, fontSize: 8, color: DOC.muted }, { text: t.issuer[0], bold: true, fontSize: 11.5, margin: [0, 2, 0, 3] }, ...t.issuer.slice(1).map((l) => ({ text: l, fontSize: 8.5, color: DOC.muted }))],
                },
                {
                  width: 112,
                  columns: [
                    { width: 26, table: { widths: [18], body: [[{ text: 'S', bold: true, fontSize: 16, color: '#FFFFFF', alignment: 'center', fillColor: DOC.blue, margin: [0, 2, 0, 2] }]] }, layout: 'noBorders' },
                    { width: '*', text: 'STOCKWISE', bold: true, italics: true, fontSize: 13, color: DOC.blue, margin: [4, 6, 0, 0] },
                  ],
                },
              ],
            },
          ],
        ],
      },
      layout: 'noBorders',
    },

    // ---------- 3 cột thông tin ----------
    {
      margin: [0, 16, 0, 14],
      columns: [
        { width: '*', stack: [label(t.partyLabel), { text: t.party, bold: true, fontSize: 13 }, { text: t.partyNote, fontSize: 8.5, color: DOC.muted, margin: [0, 3, 0, 0] }] },
        { width: 150, stack: [label(t.infoLabel), kv(t.info)] },
        { width: 150, stack: [label(t.valueLabel), kv(t.valueRows), { text: t.bigLabel, fontSize: 8.5, color: DOC.muted, margin: [0, 6, 0, 0] }, { text: t.big, fontSize: 18, color: DOC.blue }] },
      ],
    },

    // ---------- Bảng hàng ----------
    {
      table: { headerRows: 1, widths, body: [header.map((c) => ({ ...(c as object), fillColor: DOC.blue }) as TableCell), ...body] },
      layout: {
        hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 0.8 : 0),
        vLineWidth: (i, node) => (i === 0 || i === (node.table.widths?.length ?? 0) ? 0.8 : 0),
        hLineColor: () => DOC.blue,
        vLineColor: () => DOC.blue,
        paddingLeft: () => 6,
        paddingRight: () => 6,
      },
    },

    // ---------- Tổng tiền bằng chữ + ô tổng ----------
    {
      margin: [0, 18, 0, 0],
      columns: [
        {
          width: '*',
          stack: [
            { text: 'Tổng tiền bằng chữ', bold: true, fontSize: 10 },
            { text: t.words, fontSize: 12, color: DOC.blue, margin: [0, 4, 0, 10] },
            { text: 'Ghi chú', bold: true, fontSize: 9.5 },
            { text: t.note, fontSize: 8.5, color: DOC.muted, margin: [0, 3, 18, 0] },
          ],
        },
        {
          width: 210,
          table: {
            widths: ['*', 'auto'],
            body: [
              ...t.totals.map(([k, v]) => [{ text: k, fontSize: 9.5, color: DOC.muted, margin: [0, 2, 0, 2] }, { text: v, fontSize: 9.5, bold: true, alignment: 'right', margin: [0, 2, 0, 2] }]),
              [{ text: t.totalLabel, fontSize: 12, margin: [0, 8, 0, 0] }, { text: t.big, fontSize: 16, color: DOC.blue, alignment: 'right', margin: [0, 6, 0, 0] }],
            ] as TableCell[][],
          },
          layout: { hLineWidth: (i, node) => (i === node.table.body.length - 1 ? 0.8 : 0), vLineWidth: () => 0, hLineColor: () => DOC.line },
        },
      ],
    },

    // ---------- Khối ký tên ----------
    { text: t.signDate, italics: true, fontSize: 9, alignment: 'right', margin: [0, 16, 0, 6] },
    {
      unbreakable: true,
      table: {
        widths: ['*', '*', '*'],
        body: [
          t.signers.map((s) => ({
            fillColor: s.keeper ? DOC.band : null,
            alignment: 'center',
            margin: [4, 8, 4, 8],
            stack: [
              { text: s.role.toUpperCase(), bold: true, fontSize: 9.5, color: s.keeper ? DOC.blue : DOC.text },
              { text: s.sub || ' ', fontSize: 8, color: DOC.muted, margin: [0, 1, 0, 0] },
              { text: t.signHint, italics: true, fontSize: 8, color: DOC.muted, margin: [0, 2, 0, 0] },
              { text: ' ', margin: [0, 0, 0, 34] },
              { text: s.name || '…………………………………', fontSize: 9.5, bold: !!s.name, color: s.name ? DOC.text : DOC.line },
            ],
          })),
        ] as TableCell[][],
      },
      layout: { hLineWidth: () => 0, vLineWidth: () => 0 },
    },

    // ---------- Dải chân trang ----------
    {
      margin: [-M, 20, -M, 0],
      unbreakable: true,
      table: {
        widths: ['*'],
        body: [
          [
            {
              fillColor: DOC.band,
              margin: [M, 12, M, 14],
              columns: [
                { width: '*', stack: [{ text: 'Điều khoản', bold: true, fontSize: 10, margin: [0, 0, 0, 6] }, { ol: t.terms.map((x) => ({ text: x, fontSize: 8.5, color: DOC.muted, margin: [0, 0, 12, 3] })) }] },
                {
                  width: 200,
                  stack: [
                    { text: 'Thông tin thêm', bold: true, fontSize: 10, margin: [0, 0, 0, 6] },
                    { text: `Phiếu số ${input.slip.ref} gồm ${input.slip.lines.length} dòng hàng.`, fontSize: 8.5, color: DOC.muted },
                    { text: 'Vui lòng ghi số phiếu khi đối chiếu, khiếu nại.', fontSize: 8.5, color: DOC.muted, margin: [0, 3, 0, 0] },
                  ],
                },
              ],
            },
          ],
        ],
      },
      layout: 'noBorders',
    },
  ]

  return {
    pageSize: 'A4',
    pageMargins: [M, M, M, 40],
    info: { title: `${t.title} ${input.slip.ref}`, author: 'StockWise' },
    defaultStyle: { font: 'Roboto', fontSize: 10, color: DOC.text, lineHeight: 1.1 },
    footer: (page, pages) => ({ text: `${input.slip.ref} · trang ${page}/${pages}`, alignment: 'center', fontSize: 7.5, color: DOC.muted, margin: [0, 14, 0, 0] }),
    content,
  }
}

export function slipPdfBlob(input: SlipDocInput): Promise<Blob> {
  return new Promise((resolve) => pdfMake.createPdf(slipPdfDefinition(input)).getBlob(resolve))
}

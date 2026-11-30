/**
 * Nội dung chung cho file phiếu nhập/xuất kho (PDF + Word) – bố cục theo mẫu design/template/template1.jpg:
 * dải đầu (tiêu đề · đơn vị phát hành · logo) → 3 cột thông tin → bảng hàng (tiêu đề xanh, dòng xen kẽ) →
 * tổng tiền bằng chữ + ô tổng bên phải → KHỐI KÝ TÊN (thay cho bảng Payments của mẫu, có ô riêng cho Thủ kho) →
 * dải chân trang: điều khoản + ghi chú.
 */
import { COMPANY } from '../core/company'
import { moneyInWords } from '../core/numwords'
import { SLIP_TITLE, type Slip } from '../core/slips'

export const DOC = {
  blue: '#1E7BE0',
  band: '#EEF4FD',
  zebra: '#F4F8FE',
  text: '#1F2937',
  muted: '#6B7280',
  line: '#C9D7EE',
}

export interface SlipDocInput {
  slip: Slip
  byName: string // tên người lập phiếu (hiển thị)
}

const vnd = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })
export const money = (v: number) => `${vnd.format(Math.round(v))} ₫`
export const qtyFmt = (v: number) => vnd.format(v)
export const dateVN = (isoDate: string) => isoDate.split('-').reverse().join('/')

/** Mọi chữ trên phiếu – dùng chung cho PDF và Word để 2 định dạng luôn khớp nhau */
export function slipText({ slip, byName }: SlipDocInput) {
  const isIn = slip.type === 'IN'
  const [y, m, d] = slip.date.split('-')
  const withDisc = isIn && slip.discount > 0
  return {
    isIn,
    withDisc,
    title: SLIP_TITLE[slip.type],
    subtitle: isIn ? 'Goods Receipt Note' : 'Goods Issue Note',
    issuerLabel: isIn ? 'Đơn vị nhận hàng' : 'Đơn vị xuất hàng',
    issuer: [COMPANY.name, COMPANY.warehouse, COMPANY.address, [COMPANY.phone, COMPANY.email].filter(Boolean).join(' · ')].filter(Boolean),
    partyLabel: isIn ? 'Nhà cung cấp' : 'Giao cho',
    party: (isIn ? slip.supplier : slip.partner) || '—',
    partyNote: isIn ? 'Hàng nhập theo đơn mua (PO)' : 'Nơi nhận hàng',
    infoLabel: 'Thông tin phiếu',
    info: [
      ['Số phiếu', slip.ref],
      [isIn ? 'Ngày nhập' : 'Ngày xuất', dateVN(slip.date)],
      ['Người lập', byName || '—'],
    ] as [string, string][],
    valueLabel: 'Giá trị phiếu',
    valueRows: [
      ['Số dòng hàng', String(slip.lines.length)],
      ['Tổng số lượng', qtyFmt(slip.totalQty)],
    ] as [string, string][],
    bigLabel: isIn ? 'Phải trả' : 'Tổng giá trị',
    big: money(slip.total),
    headers: withDisc
      ? ['STT', 'Mã SKU', 'Tên hàng', 'ĐVT', 'Số lượng', 'Đơn giá', 'CK', 'Thành tiền']
      : ['STT', 'Mã SKU', 'Tên hàng', 'ĐVT', 'Số lượng', isIn ? 'Đơn giá' : 'Giá vốn', 'Thành tiền'],
    rows: slip.lines.map((l, i) =>
      withDisc
        ? [String(i + 1), l.sku, l.name, l.unit, qtyFmt(l.qty), vnd.format(l.price), `${(l.discountPct * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`, vnd.format(Math.round(l.amount))]
        : [String(i + 1), l.sku, l.name, l.unit, qtyFmt(l.qty), vnd.format(l.price), vnd.format(Math.round(l.amount))],
    ),
    numericFrom: 4, // từ cột "Số lượng" trở đi căn phải
    totals: [
      ['Tổng số lượng', qtyFmt(slip.totalQty)],
      ['Tổng tiền hàng', money(slip.gross)],
      ...(withDisc ? [['Chiết khấu', `− ${money(slip.discount)}`]] : []),
    ] as [string, string][],
    totalLabel: isIn ? 'Phải trả' : 'Tổng cộng',
    words: moneyInWords(slip.total),
    signDate: `${COMPANY.city}, ngày ${d} tháng ${m} năm ${y}`,
    // Khối ký tên – cột Thủ kho được làm nổi bật (ô nền xanh nhạt) theo yêu cầu
    signers: (isIn
      ? [
          { role: 'Người lập phiếu', sub: '(Thu mua)', name: byName, keeper: false },
          { role: 'Người giao hàng', sub: '(Nhà cung cấp)', name: '', keeper: false },
          { role: 'Thủ kho', sub: '(Xác nhận đã nhận đủ hàng)', name: '', keeper: true },
        ]
      : [
          { role: 'Người lập phiếu', sub: '', name: byName, keeper: false },
          { role: 'Thủ kho', sub: '(Xác nhận đã xuất đủ hàng)', name: '', keeper: true },
          { role: 'Người nhận hàng', sub: '', name: '', keeper: false },
        ]) as { role: string; sub: string; name: string; keeper: boolean }[],
    signHint: '(Ký, ghi rõ họ tên)',
    terms: isIn
      ? [
          'Hàng nhập được kiểm đếm theo đơn mua (PO); chênh lệch số lượng hoặc hàng lỗi phải lập biên bản ngay khi nhận.',
          'Hàng mát / đông lạnh phải kiểm tra nhiệt độ và hạn dùng trước khi nhập kho.',
          'Phiếu lập thành 2 liên: liên 1 lưu kho, liên 2 chuyển Thu mua / Kế toán.',
        ]
      : [
          'Hàng xuất theo nguyên tắc FIFO / FEFO (nhập trước – hết hạn trước xuất trước).',
          'Người nhận kiểm đếm số lượng và tình trạng hàng trước khi ký nhận.',
          'Phiếu lập thành 2 liên: liên 1 lưu kho, liên 2 giao người nhận hàng.',
        ],
    note: `Phiếu được tạo từ hệ thống StockWise. Đơn giá phiếu ${isIn ? 'nhập theo giá niêm yết của nhà cung cấp, đã trừ chiết khấu' : 'xuất tính theo giá vốn'}.`,
    fileName: `${slip.ref}`,
  }
}

export function saveBlob(blob: Blob, fileName: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

/** Tải phiếu dạng PDF hoặc Word – thư viện chỉ được tải khi bấm (tách chunk riêng) */
export async function downloadSlip(input: SlipDocInput, format: 'pdf' | 'docx') {
  if (format === 'pdf') {
    const { slipPdfBlob } = await import('./slipPdf')
    saveBlob(await slipPdfBlob(input), `${input.slip.ref}.pdf`)
  } else {
    const { slipDocxBlob } = await import('./slipDocx')
    saveBlob(await slipDocxBlob(input), `${input.slip.ref}.docx`)
  }
}

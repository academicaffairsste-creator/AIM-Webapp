// Màu cho biểu đồ Recharts (thuộc tính SVG không đọc được biến CSS ở mọi nơi) – khớp token trong styles/tokens.css
export const C = {
  sea: '#5aa9ff', // xanh tuyến biển – dòng nhập / nhóm trung bình
  amber: '#f2a54a', // cam hổ phách – dòng xuất / điểm nhấn
  ok: '#46c08a',
  warn: '#e8b13c',
  crit: '#ff6b5b',
  frost: '#9fb8ff', // hàng đông lạnh (biểu đồ điều kiện bảo quản)
}

export const AGE_COLORS = [C.ok, '#8cc96a', C.warn, C.amber, C.crit]

/**
 * Bảng màu biểu đồ theo chuẩn IBCS® (design/reference/IBCS - Standard.docx) – khớp token --ibcs-* trong tokens.css.
 * ac = kịch bản Thực tế (AC, "xám đậm" = tương phản cao nhất với nền) · g2..g4 = thang xám cho phân đoạn
 * (đậm → nhạt) · good/bad = CHỈ dùng cho độ lệch thuận lợi / bất lợi · on* = màu chữ đặt trên nền đó.
 * Nền tối: "đậm" nghĩa là sáng (tương phản cao), nên thang được đảo.
 */
export interface IbcsPalette {
  ac: string
  g2: string
  g3: string
  g4: string
  axis: string
  text: string
  muted: string
  onAc: string
  onSoft: string
  good: string
  bad: string
  sep: string // đường viền ngăn cách phân đoạn (màu nền)
}
export const IBCS: Record<'light' | 'dark', IbcsPalette> = {
  light: { ac: '#2d3648', g2: '#6b7a90', g3: '#a9b4c4', g4: '#d5dce6', axis: '#2d3648', text: '#1a2233', muted: '#6b7a90', onAc: '#ffffff', onSoft: '#1a2233', good: '#38A169', bad: '#E53E3E', sep: '#ffffff' },
  dark: { ac: '#e3e9f2', g2: '#9fadc2', g3: '#66758d', g4: '#3b475c', axis: '#c9d2e3', text: '#eef2f8', muted: '#9aa7bf', onAc: '#0a1322', onSoft: '#eef2f8', good: '#38A169', bad: '#E53E3E', sep: '#101c31' },
}

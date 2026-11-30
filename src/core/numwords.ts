/** Đọc số tiền thành chữ tiếng Việt – dùng cho dòng "Tổng tiền bằng chữ" trên phiếu nhập/xuất kho. */
const D = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']
const UNITS = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ']

/** Đọc nhóm 3 chữ số; full = đọc cả "không trăm" / "lẻ" khi nhóm không đứng đầu */
function read3(n: number, full: boolean): string {
  const h = Math.floor(n / 100)
  const t = Math.floor((n % 100) / 10)
  const u = n % 10
  const out: string[] = []
  if (h > 0 || full) out.push(`${D[h]} trăm`)
  if (t > 1) {
    out.push(`${D[t]} mươi`)
    if (u === 1) out.push('mốt')
    else if (u === 4) out.push('tư')
    else if (u === 5) out.push('lăm')
    else if (u > 0) out.push(D[u])
  } else if (t === 1) {
    out.push('mười')
    if (u === 5) out.push('lăm')
    else if (u > 0) out.push(D[u])
  } else if (u > 0) {
    if (h > 0 || full) out.push('lẻ')
    out.push(D[u])
  }
  return out.join(' ')
}

export function numberToVietnamese(value: number): string {
  let n = Math.round(Math.abs(value))
  if (n === 0) return 'Không'
  const groups: number[] = []
  while (n > 0) {
    groups.push(n % 1000)
    n = Math.floor(n / 1000)
  }
  const parts: string[] = []
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i]
    if (g === 0) continue
    const words = read3(g, i < groups.length - 1)
    parts.push(UNITS[i] ? `${words} ${UNITS[i]}` : words)
  }
  const s = (value < 0 ? 'âm ' : '') + parts.join(' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** "Một trăm hai mươi lăm triệu đồng" (+ "chẵn" khi số tròn nghìn) */
export function moneyInWords(value: number): string {
  const n = Math.round(value)
  return `${numberToVietnamese(n)} đồng${n % 1000 === 0 && n !== 0 ? ' chẵn' : ''}`
}

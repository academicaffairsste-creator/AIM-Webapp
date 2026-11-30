export const iso = (d: Date) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
export const parseISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (d: Date, n: number) => {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}
export const diffDays = (a: Date, b: Date) =>
  Math.round((a.getTime() - b.getTime()) / 86400000)
export const today = () => {
  const t = new Date()
  return new Date(t.getFullYear(), t.getMonth(), t.getDate())
}

const nf = new Intl.NumberFormat('vi-VN')
export const fmtInt = (n: number) => nf.format(Math.round(n))
export const fmtNum = (n: number, d = 1) =>
  Number.isFinite(n) ? new Intl.NumberFormat('vi-VN', { maximumFractionDigits: d }).format(n) : '∞'
export const fmtMoney = (n: number) => {
  const a = Math.abs(n)
  if (a >= 1e9) return `${fmtNum(n / 1e9, 2)} tỷ`
  if (a >= 1e6) return `${fmtNum(n / 1e6, 1)} tr`
  if (a >= 1e3) return `${fmtNum(n / 1e3, 0)}k`
  return fmtInt(n)
}
export const fmtDate = (s: string) => {
  const [y, m, d] = s.split('-')
  return `${d}/${m}/${y}`
}
export const fmtDays = (n: number) => (Number.isFinite(n) && n < 999 ? `${fmtNum(n, 0)} ngày` : '> 999 ngày')

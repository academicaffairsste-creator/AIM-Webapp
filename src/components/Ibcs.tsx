/**
 * Bộ thành phần biểu đồ theo chuẩn IBCS® (design/reference/IBCS - Standard.docx) – chỉ dùng trong trang Dashboard (lazy).
 * Quy ước: không lưới, không trục số (nhãn giá trị trực tiếp), baseline 1px, Thực tế (AC) = xám đậm đặc,
 * phân đoạn = thang xám đậm → nhạt, xanh/đỏ CHỈ cho độ lệch thuận lợi/bất lợi, thanh ngang sắp giảm dần.
 */
import type { ReactNode } from 'react'
import { useScene } from '../state/scene'
import { IBCS, type IbcsPalette } from '../styles/palette'

export function useIbcs(): IbcsPalette {
  return IBCS[useScene().theme]
}

/** Phụ đề chuẩn IBCS: đơn vị · kịch bản · kỳ (ghi đơn vị ở đây thay vì lặp ở từng nhãn) */
export const ibcsSub = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join('  |  ')

/** Độ lệch so với kỳ trước, kèm đánh giá thuận lợi/bất lợi (chi phí tăng = bất lợi) */
export function variance(cur: number, prev: number, goodWhen: 'up' | 'down' = 'up'): { text: string; good: boolean } | null {
  if (!prev) return null
  const d = (cur - prev) / prev
  if (Math.abs(d) < 0.0005) return { text: '±0%', good: true }
  const pct = Math.round(d * 1000) / 10
  return { text: `${pct > 0 ? '+' : '−'}${Math.abs(pct).toLocaleString('vi-VN')}%`, good: goodWhen === 'up' ? d > 0 : d < 0 }
}

/* ============================ Thanh ngang (danh mục phi thời gian) ============================ */
export interface BarRow {
  key: string
  label: ReactNode
  value: number
  display: string // nhãn giá trị đặt ngay cuối thanh
  note?: ReactNode // chú thích nhỏ dưới tên
  delta?: { text: string; good: boolean } | null // độ lệch (cột phải, xanh/đỏ)
}

/**
 * Biểu đồ thanh ngang IBCS: tên căn trái bên trái thanh, giá trị ngay sau đầu thanh, không trục X/lưới,
 * mọi thanh cùng chiều cao, khoảng cách < chiều cao thanh. Người gọi tự sắp giảm dần (trừ danh mục có thứ tự tự nhiên).
 */
export function IbcsBars({ rows, deltaLabel, ariaLabel }: { rows: BarRow[]; deltaLabel?: string; ariaLabel: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  const hasDelta = rows.some((r) => r.delta !== undefined)
  return (
    <div className="ibcs-bars" role="group" aria-label={ariaLabel}>
      {hasDelta && deltaLabel ? (
        <div className="ib-row ib-head" aria-hidden="true">
          <span />
          <span />
          <span className="ib-delta">{deltaLabel}</span>
        </div>
      ) : null}
      <ul>
        {rows.map((r) => (
          <li key={r.key} className="ib-row">
            <span className="ib-name">
              {r.label}
              {r.note ? <small>{r.note}</small> : null}
            </span>
            <span className="ib-track">
              {/* chừa 72px cho nhãn giá trị để không tràn sang cột độ lệch kể cả khi thẻ hẹp */}
              <i style={{ width: `calc((100% - 72px) * ${Math.max(0, r.value) / max})` }} aria-hidden="true" />
              <b className="ib-val">{r.display}</b>
            </span>
            {hasDelta ? <span className={`ib-delta ${r.delta ? (r.delta.good ? 'good' : 'bad') : ''}`}>{r.delta?.text ?? '—'}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ============================ Thanh xếp chồng 100% (cơ cấu) ============================ */
/** Làm tròn % theo phần dư lớn nhất để tổng đúng 100 */
export function roundTo100(values: number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0)
  if (!total) return values.map(() => 0)
  const raw = values.map((v) => (v / total) * 100)
  const floor = raw.map(Math.floor)
  let rest = 100 - floor.reduce((a, b) => a + b, 0)
  raw
    .map((v, i) => ({ i, r: v - Math.floor(v) }))
    .sort((a, b) => b.r - a.r)
    .forEach(({ i }) => {
      if (rest > 0) {
        floor[i]++
        rest--
      }
    })
  return floor
}

const SEG = ['var(--ibcs-ac)', 'var(--ibcs-g2)', 'var(--ibcs-g3)', 'var(--ibcs-g4)']

/**
 * Thanh 100% IBCS: tối đa 4 phân đoạn (thang xám đậm → nhạt, thứ tự cố định), % ghi trực tiếp trong đoạn,
 * tên phân đoạn ghi một lần phía trên, không trục/chú giải.
 */
export function IbcsStack100({ parts, ariaLabel }: { parts: { key: string; label: string; value: number; extra?: string }[]; ariaLabel: string }) {
  const pct = roundTo100(parts.map((p) => p.value))
  // đoạn quá hẹp (< 12%) không đủ chỗ ghi tên phía trên → ghi "tên % (giá trị)" ở dòng chú thích ngay dưới thanh
  const WIDE = 12
  const small = parts.map((p, i) => ({ p, i })).filter(({ i }) => pct[i] < WIDE && parts[i].value > 0)
  return (
    <div className="ibcs-stack" role="img" aria-label={`${ariaLabel}: ${parts.map((p, i) => `${p.label} ${pct[i]}%`).join(', ')}`}>
      <div className="is-names" aria-hidden="true">
        {parts.map((p, i) => (
          <span key={p.key} style={{ flexGrow: Math.max(pct[i], 0.0001) }} title={`${p.label}${p.extra ? ` · ${p.extra}` : ''}`}>
            {pct[i] >= WIDE ? (
              <>
                {p.label}
                {p.extra ? <small> {p.extra}</small> : null}
              </>
            ) : null}
          </span>
        ))}
      </div>
      <div className="is-bar" aria-hidden="true">
        {parts.map((p, i) => (
          <span key={p.key} className={i < 2 ? 'on-strong' : 'on-soft'} style={{ flexGrow: Math.max(pct[i], 0.0001), background: SEG[i] }}>
            {pct[i] >= 6 ? `${pct[i]}%` : ''}
          </span>
        ))}
      </div>
      {small.length ? (
        <p className="is-small" aria-hidden="true">
          {small.map(({ p, i }) => (
            <span key={p.key}>
              <i style={{ background: SEG[i] }} />
              {p.label} <b>{pct[i]}%</b>
              {p.extra ? ` · ${p.extra}` : ''}
            </span>
          ))}
        </p>
      ) : null}
    </div>
  )
}

/* ============================ Nhãn trực tiếp cho Recharts ============================ */
// Recharts truyền các giá trị này với kiểu rộng (số, chuỗi, null…) → nhận unknown rồi ép sang số
interface LblProps {
  x?: unknown
  y?: unknown
  width?: unknown
  height?: unknown
  index?: number
  value?: unknown
}
const num = (v: unknown) => Number(v ?? 0) || 0

/**
 * Biểu đồ đường IBCS: không marker; chỉ gắn nhãn điểm mốc (đầu, cuối, cao nhất) cùng màu đường,
 * tên chuỗi gắn ở đầu mút bên phải thay cho chú giải.
 */
export function lineLabels(values: number[], color: string, name: string, fmt: (v: number) => string, opts: { upper?: boolean; firstUpper?: boolean } = {}) {
  // upper / firstUpper: chuỗi này nằm trên chuỗi kia ở điểm cuối / điểm đầu → nhãn đặt phía trên, ngược lại phía dưới
  // (tránh hai nhãn đè nhau khi hai đường gần nhau)
  const { upper = true, firstUpper = true } = opts
  const last = values.length - 1
  const maxI = values.indexOf(Math.max(...values))
  const Lbl = (p: LblProps) => {
    const i = p.index ?? -1
    if (i !== 0 && i !== last && i !== maxI) return null
    const x = num(p.x)
    const y = num(p.y)
    if (i === last) {
      // điểm cuối: tên chuỗi + giá trị đặt ngay bên phải đầu mút (thay cho chú giải)
      const dy = upper ? -3 : 13
      return (
        <text x={x + 8} y={y + dy} textAnchor="start" fill={color} fontSize={11.5}>
          <tspan fontWeight={700}>{name}</tspan>
          <tspan dx={5} fontWeight={600}>
            {fmt(num(p.value))}
          </tspan>
        </text>
      )
    }
    const below = i === 0 ? !firstUpper : false
    return (
      <text x={x} y={below ? y + 17 : y - 9} textAnchor={i === 0 ? 'start' : 'middle'} fill={color} fontSize={11.5} fontWeight={600}>
        {fmt(num(p.value))}
      </text>
    )
  }
  return Lbl
}

/** Nhãn giá trị cho mọi điểm (đường trong biểu đồ kết hợp) + tên chuỗi ở mép phải */
export function everyPointLabel(count: number, color: string, name: string, fmt: (v: number) => string) {
  const Lbl = (p: LblProps) => {
    const i = p.index ?? -1
    const x = num(p.x)
    const y = num(p.y)
    return (
      <g>
        <text x={x} y={y - 9} textAnchor="middle" fill={color} fontSize={10.5} fontWeight={600}>
          {fmt(num(p.value))}
        </text>
        {i === count - 1 ? (
          <text x={x + 14} y={y + 4} textAnchor="start" fill={color} fontSize={11.5} fontWeight={700}>
            {name}
          </text>
        ) : null}
      </g>
    )
  }
  return Lbl
}

/** Nhãn trong cột (chỉ khi đoạn đủ cao) – chữ tương phản với màu cột; tuỳ chọn tên phân đoạn ở mép phải cột cuối */
export function insideLabel(color: string, fmt: (v: number) => string, opts: { minH?: number; lastIndex?: number; name?: string; nameColor?: string; at?: 'top' | 'middle' } = {}) {
  const { minH = 14, lastIndex, name, nameColor, at = 'middle' } = opts
  const Lbl = (p: LblProps) => {
    const x = num(p.x)
    const y = num(p.y)
    const w = num(p.width)
    const h = num(p.height)
    const v = num(p.value)
    const showVal = v > 0 && h >= minH
    const cy = at === 'top' ? y + 13 : y + h / 2 + 4
    return (
      <g>
        {showVal ? (
          <text x={x + w / 2} y={cy} textAnchor="middle" fill={color} fontSize={10.5} fontWeight={600}>
            {fmt(v)}
          </text>
        ) : null}
        {name && p.index === lastIndex ? (
          <text x={x + w + 8} y={y + h / 2 + 4} textAnchor="start" fill={nameColor ?? color} fontSize={11.5} fontWeight={700}>
            {name}
          </text>
        ) : null}
      </g>
    )
  }
  return Lbl
}

/**
 * Gắn vào đoạn GỐC của cột xếp chồng 2 tầng (luôn được vẽ kể cả khi đoạn trên = 0):
 * tổng in đậm trên đỉnh cột + (ở cột cuối) tên đoạn trên đặt ở mép phải.
 * above[i] = giá trị đoạn trên của cột i (để tính vị trí đỉnh cột theo tỉ lệ pixel/đơn vị của đoạn gốc).
 */
export function stackTopLabel(totals: number[], above: number[], color: string, fmt: (v: number) => string, top?: { lastIndex: number; name: string; color: string }) {
  const Lbl = (p: LblProps) => {
    const i = p.index ?? -1
    const t = totals[i]
    const v = num(p.value)
    const h = num(p.height)
    const x = num(p.x)
    const w = num(p.width)
    const upH = v > 0 ? (above[i] ?? 0) * (h / v) : 0 // chiều cao đoạn trên (px)
    const yTop = num(p.y) - upH
    return (
      <g>
        {t ? (
          <text x={x + w / 2} y={yTop - 6} textAnchor="middle" fill={color} fontSize={11} fontWeight={700}>
            {fmt(t)}
          </text>
        ) : null}
        {top && i === top.lastIndex ? (
          <text x={x + w + 8} y={num(p.y) - Math.max(upH / 2, 6) + 4} textAnchor="start" fill={top.color} fontSize={11.5} fontWeight={700}>
            {top.name}
          </text>
        ) : null}
      </g>
    )
  }
  return Lbl
}

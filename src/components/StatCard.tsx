import type { LucideIcon } from 'lucide-react'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { fmtNum } from '../core/format'

export type Tone = 'amber' | 'sea' | 'ok' | 'crit' | 'warn'

/** Đường xu hướng nhỏ – SVG thuần (không cần thư viện biểu đồ) */
export function Sparkline({ data, tone = 'sea' }: { data: number[]; tone?: Tone }) {
  if (data.length < 2) return null
  const w = 96
  const h = 36
  const min = Math.min(...data)
  const max = Math.max(...data)
  const span = max - min || 1
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 3 - ((v - min) / span) * (h - 6)])
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  return (
    <svg className={`spark tone-${tone}`} viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" focusable="false">
      <path d={`${d} L${w} ${h} L0 ${h}Z`} className="spark-fill" />
      <path d={d} className="spark-line" />
    </svg>
  )
}

/**
 * Thẻ chỉ số kiểu dashboard: ô biểu tượng · nhãn · giá trị lớn · % so với kỳ trước · sparkline.
 * `goodWhen`: hướng nào là tốt (vd chi phí giảm là tốt → 'down').
 */
export function StatCard({
  icon: Icon,
  label,
  value,
  delta,
  goodWhen = 'up',
  tone = 'sea',
  hint,
}: {
  icon: LucideIcon
  label: string
  value: string
  delta?: number
  goodWhen?: 'up' | 'down'
  spark?: number[]
  tone?: Tone
  hint?: string
}) {
  const up = (delta ?? 0) >= 0
  const good = delta === undefined ? true : up === (goodWhen === 'up')
  return (
    <section className="stat-card">
      <span className={`stat-ico tone-${tone}`} aria-hidden="true">
        <Icon size={18} />
      </span>
      <div className="stat-body">
        <p className="stat-label">{label}</p>
        <p className="stat-value">{value}</p>
      </div>
      <div className="stat-foot">
        {delta !== undefined && Number.isFinite(delta) ? (
          <p className={`stat-delta ${good ? 'is-good' : 'is-bad'}`} title="So với 30 ngày trước đó">
            {up ? <ArrowUpRight size={13} aria-hidden="true" /> : <ArrowDownRight size={13} aria-hidden="true" />}
            {fmtNum(Math.abs(delta) * 100, 0)}%<span className="muted">so với 30 ngày trước</span>
          </p>
        ) : hint ? (
          <p className="stat-delta muted">{hint}</p>
        ) : (
          <span />
        )}
        {/* sparkline đã bỏ khỏi thẻ (2026-12-10): thẻ chỉ giữ nhãn · số · độ lệch, xu hướng xem ở biểu đồ Goods flow */}
      </div>
    </section>
  )
}

/** % thay đổi an toàn (kỳ trước = 0 → undefined) */
export const pctChange = (cur: number, prev: number) => (prev ? (cur - prev) / prev : undefined)

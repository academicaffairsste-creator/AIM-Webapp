import type { ReactNode } from 'react'
import type { Level, MoveClass } from '../core/types'
import { CLASS_LABEL } from '../core/engine'

export const ClassBadge = ({ c }: { c: MoveClass }) => <span className={`badge ${c}`}>{CLASS_LABEL[c]}</span>

const STATUS_LABEL: Record<Level | 'ok', string> = {
  critical: 'Nghiêm trọng',
  warning: 'Cảnh báo',
  info: 'Lưu ý',
  ok: 'Ổn định',
}
export const StatusBadge = ({ s }: { s: Level | 'ok' }) => <span className={`badge ${s}`}>{STATUS_LABEL[s]}</span>

export const Card = ({ title, sub, right, children, className = '' }: { title?: string; sub?: string; right?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`card ${className}`}>
    {(title || right) && (
      <div className="card-head">
        <div>
          {/* tiêu đề + tiêu đề phụ của thẻ viết bằng tiếng Anh */}
          {title ? (
            <h2 className="h-card-t" lang="en">
              {title}
            </h2>
          ) : null}
          {sub ? (
            <p className="muted small" lang="en">
              {sub}
            </p>
          ) : null}
        </div>
        {right}
      </div>
    )}
    {children}
  </section>
)

export const ChartTip = ({ active, payload, label, fmt }: { active?: boolean; payload?: { name: string; value: number; color: string; dataKey?: string | number }[]; label?: string; fmt?: (v: number, key?: string) => string }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tip">
      <b>{label}</b>
      {payload.map((p) => (
        <div key={p.name} style={{ color: p.color }}>
          {p.name}: {fmt ? fmt(p.value, p.dataKey != null ? String(p.dataKey) : undefined) : p.value}
        </div>
      ))}
    </div>
  )
}

export function downloadCSV(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const blob = new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}

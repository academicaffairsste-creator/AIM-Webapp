import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { iso } from '../core/format'

const WD = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

/**
 * Lịch tháng nhỏ: chấm màu = có chuyến trong ngày (màu theo phương thức), viền = hôm nay, nền = ngày đang chọn.
 * `marks`: ngày ISO → danh sách class chấm (vd 'm-AIR').
 */
export function MiniCalendar({
  today,
  marks,
  selected,
  onSelect,
}: {
  today: Date
  marks: Map<string, string[]>
  selected: string | null
  onSelect: (d: string | null) => void
}) {
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const y = cursor.getFullYear()
  const m = cursor.getMonth()
  const first = new Date(y, m, 1)
  const offset = (first.getDay() + 6) % 7 // tuần bắt đầu thứ 2
  const start = new Date(y, m, 1 - offset)
  const cells = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))
  const todayIso = iso(today)
  const title = new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' }).format(cursor)

  return (
    <div className="mcal">
      <div className="mcal-head">
        <b>{title}</b>
        <div className="mcal-nav">
          <button type="button" className="icon-btn" aria-label="Tháng trước" onClick={() => setCursor(new Date(y, m - 1, 1))}>
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button type="button" className="icon-btn" aria-label="Tháng sau" onClick={() => setCursor(new Date(y, m + 1, 1))}>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="mcal-grid" role="grid" aria-label={title}>
        {WD.map((w) => (
          <span key={w} className="mcal-wd" role="columnheader">
            {w}
          </span>
        ))}
        {cells.map((d) => {
          const k = iso(d)
          const dots = marks.get(k) ?? []
          const out = d.getMonth() !== m
          const isSel = selected === k
          return (
            <button
              type="button"
              key={k}
              role="gridcell"
              className={`mcal-day${out ? ' is-out' : ''}${k === todayIso ? ' is-today' : ''}${isSel ? ' is-sel' : ''}`}
              aria-pressed={isSel}
              aria-label={`${d.getDate()}/${d.getMonth() + 1}${dots.length ? `, ${dots.length} chuyến` : ''}`}
              onClick={() => onSelect(isSel ? null : k)}
            >
              {d.getDate()}
              {dots.length ? (
                <span className="mcal-dots" aria-hidden="true">
                  {[...new Set(dots)].slice(0, 3).map((c) => (
                    <i key={c} className={c} />
                  ))}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

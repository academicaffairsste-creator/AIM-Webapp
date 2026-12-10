import { useMemo, useState } from 'react'
import { AlertOctagon, AlertTriangle, CalendarClock, Download, ShoppingCart } from 'lucide-react'
import { StatCard } from '../components/StatCard'
import { Card, ClassBadge, downloadCSV } from '../components/ui'
import { CLASS_LABEL, levelRank } from '../core/engine'
import { fmtInt, fmtMoney } from '../core/format'
import { href } from '../state/router'
import { useStore } from '../state/store'
import type { PageKey } from '../App'
import type { Level } from '../core/types'

export default function Alerts({ go }: { go: (p: PageKey, sku?: string) => void }) {
  const { metrics, totals } = useStore()
  const [lv, setLv] = useState<'' | Level>('')
  const [cat, setCat] = useState('')

  const items = useMemo(
    () =>
      metrics
        .flatMap((m) => m.alerts.map((a) => ({ m, a })))
        .filter((x) => (!lv || x.a.level === lv) && (!cat || x.m.product.category === cat))
        .sort((x, y) => levelRank[x.a.level] - levelRank[y.a.level] || y.m.value - x.m.value),
    [metrics, lv, cat],
  )
  const orders = metrics.filter((m) => m.suggestOrder > 0 && m.class !== 'DEAD').sort((a, b) => b.suggestOrder * b.product.cost - a.suggestOrder * a.product.cost)
  const cats = [...new Set(metrics.map((m) => m.product.category))]
  const count = (l: Level) => metrics.flatMap((m) => m.alerts).filter((a) => a.level === l).length

  return (
    <>
      <h1 className="h-page" lang="en">Today’s action list</h1>
      <p className="lead" lang="en" style={{ marginBottom: 26 }}>
        {totals.critical} critical SKUs, {totals.warning} to watch. Every alert comes with a concrete recommended action.
      </p>

      <div className="stat-row">
        <StatCard icon={AlertOctagon} tone="crit" label="SKU nghiêm trọng" value={fmtInt(totals.critical)} hint={`${count('critical')} cảnh báo cần xử lý ngay`} />
        <StatCard icon={AlertTriangle} tone="warn" label="SKU cần theo dõi" value={fmtInt(totals.warning)} hint={`${count('warning')} cảnh báo`} />
        <StatCard icon={ShoppingCart} tone="amber" label="Đề xuất đặt hàng" value={`${fmtMoney(totals.suggestValue)}₫`} hint={`${orders.length} SKU`} />
        <StatCard icon={CalendarClock} tone="sea" label="Lô cận / quá hạn" value={fmtInt(metrics.filter((m) => m.expiredQty > 0 || m.atRiskQty >= 1).length)} hint="SKU có lô cần xả theo FEFO" />
      </div>

      <Card title="Reorder suggestions" sub={`${orders.length} SKUs to replenish · total ≈ ${fmtMoney(totals.suggestValue)}₫ (up to order-up-to level)`}
        right={
          <button
            className="btn sm"
            onClick={() =>
              downloadCSV('de-xuat-dat-hang.csv', [
                ['SKU', 'Tên', 'NCC', 'Tồn', 'ROP', 'Số lượng đặt', 'ĐVT', 'Giá trị'],
                ...orders.map((m) => [m.product.sku, m.product.name, m.product.supplier, Math.round(m.onHand), Math.round(m.reorderPoint), m.suggestOrder, m.product.unit, Math.round(m.suggestOrder * m.product.cost)]),
              ])
            }
          >
            <Download size={14} aria-hidden="true" /> Xuất CSV
          </button>
        }
      >
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Bảng đề xuất đặt hàng" style={{ maxHeight: 340, overflowY: 'auto' }}>
          <table style={{ minWidth: 720 }}>
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th>NCC</th>
                <th className="num">Tồn</th>
                <th className="num">ROP</th>
                <th className="num">Đặt</th>
                <th className="num">Giá trị</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((m) => (
                <tr key={m.product.sku} className="click" onClick={() => go('inventory', m.product.sku)}>
                  <td>
                    <a className="row-link" href={href('inventory', { sku: m.product.sku })} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go('inventory', m.product.sku) }}>{m.product.name}</a> <ClassBadge c={m.class} />
                  </td>
                  <td className="muted">{m.product.supplier}</td>
                  <td className="num">{fmtInt(m.onHand)}</td>
                  <td className="num">{fmtInt(m.reorderPoint)}</td>
                  <td className="num">
                    <b>{fmtInt(m.suggestOrder)}</b> {m.product.unit}
                  </td>
                  <td className="num">{fmtMoney(m.suggestOrder * m.product.cost)}₫</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!orders.length && <div className="empty">Chưa cần đặt thêm.</div>}
        </div>
      </Card>

      <div style={{ height: 18 }} />
      <Card title="Alert list">
        <div className="toolbar">
          <div className="seg">
            {([['', `Tất cả ${count('critical') + count('warning') + count('info')}`], ['critical', `Nghiêm trọng ${count('critical')}`], ['warning', `Cảnh báo ${count('warning')}`]] as const).map(([v, l]) => (
              <button key={v} aria-pressed={lv === v} className={lv === v ? 'on' : ''} onClick={() => setLv(v as '' | Level)}>
                {l}
              </button>
            ))}
          </div>
          <select className="input" aria-label="Lọc theo nhóm hàng" name="cat" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">Mọi nhóm hàng</option>
            {cats.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <ul className="list" style={{ padding: 0, margin: 0, listStyle: 'none' }}>
          {items.map(({ m, a }, i) => (
            <li key={i} className={`alert-item ${a.level}`}>
              <span className="bar" aria-hidden="true" />
              <div>
                <div className="t">
                  <b>{m.product.name}</b>
                  <span className="sku">{m.product.sku}</span>
                  <span className={`badge ${a.level}`}>{a.title}</span>
                  {/* bỏ nhãn phân loại khi tiêu đề cảnh báo đã nói cùng ý (vd "Hàng không luân chuyển" + "Không luân chuyển") */}
                  {a.title.toLowerCase().includes(CLASS_LABEL[m.class].toLowerCase()) ? null : <ClassBadge c={m.class} />}
                </div>
                <div className="muted" style={{ marginTop: 4 }}>
                  {a.detail}
                </div>
                <div className="act">{a.action}</div>
              </div>
              <button className="btn sm" onClick={() => go('inventory', m.product.sku)} aria-label={`Chi tiết ${m.product.name}`}>
                Chi tiết
              </button>
            </li>
          ))}
          {!items.length ? <li className="empty">Không có cảnh báo khớp bộ lọc.</li> : null}
        </ul>
      </Card>
    </>
  )
}

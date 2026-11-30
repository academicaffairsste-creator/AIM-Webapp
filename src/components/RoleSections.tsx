/**
 * Mục phân tích theo vai trò trên trang Dashboard (chỉ import từ Dashboard – trang lazy, nên Recharts vẫn ở chunk riêng).
 *  - DiscountSection: chiết khấu mua hàng → Admin + Thu mua
 *  - WarehouseSection: vận hành kho (thay thế mục chiết khấu) → Thủ kho
 * Biểu đồ theo chuẩn IBCS (components/Ibcs.tsx): không lưới/trục số, nhãn trực tiếp, thang xám, xanh/đỏ chỉ cho độ lệch.
 */
import { useMemo, useState } from 'react'
import { Bar, BarChart, ComposedChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, ChartTip } from './ui'
import { prefersReducedMotion } from './feedback'
import { everyPointLabel, ibcsSub, IbcsBars, IbcsStack100, insideLabel, stackTopLabel, useIbcs, variance } from './Ibcs'
import { bySupplier, byCategory, discountSummary, purchaseLines, weeklyDiscount } from '../core/discount'
import { addDays, fmtDate, fmtInt, fmtMoney, fmtNum, iso, today } from '../core/format'
import { STORAGE_LABEL, type Product, type SkuMetrics, type Storage, type Txn } from '../core/types'

const STORAGE_ORDER: Storage[] = ['ambient', 'chilled', 'frozen']

function SecHead({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="sec-head">
      <div>
        <p className="kicker" lang="en">
          {kicker}
        </p>
        <h2 className="sec-h2" lang="en">
          {title}
        </h2>
      </div>
    </div>
  )
}

/* ============================ Chiết khấu mua hàng ============================ */
export function DiscountSection({ txns, products }: { txns: Txn[]; products: Product[] }) {
  const [by, setBy] = useState<'sup' | 'cat'>('sup')
  const animate = !prefersReducedMotion()
  const K = useIbcs()
  const now = today()
  const from = iso(addDays(now, -89))
  const to = iso(now)
  const pFrom = iso(addDays(now, -179))
  const pTo = iso(addDays(now, -90))

  const lines = useMemo(() => purchaseLines(txns, from, to), [txns, from, to])
  const prevLines = useMemo(() => purchaseLines(txns, pFrom, pTo), [txns, pFrom, pTo])
  const sum = useMemo(() => discountSummary(lines), [lines])
  const trend = useMemo(() => weeklyDiscount(txns, now, 12), [txns])
  const groups = useMemo(() => (by === 'sup' ? bySupplier(lines) : byCategory(lines, products)).slice(0, 7), [lines, products, by])
  const prevGroups = useMemo(() => new Map((by === 'sup' ? bySupplier(prevLines) : byCategory(prevLines, products)).map((g) => [g.key, g.discount])), [prevLines, products, by])
  const best = useMemo(() => lines.toSorted((a, b) => (b.discountPct ?? 0) - (a.discountPct ?? 0)).slice(0, 5), [lines])
  const pname = useMemo(() => new Map(products.map((p) => [p.sku, p.name])), [products])
  const last = trend[trend.length - 1]

  // Biểu đồ kết hợp không trục phụ: cột chiếm nửa dưới, đường nằm tầng trên (hai tầng tách bạch)
  const vMax = Math.max(1, ...trend.map((r) => r.discount))
  const rates = trend.map((r) => r.rate)
  const rMin = Math.min(...rates)
  const rMax = Math.max(...rates)
  const rSpan = Math.max(0.5, rMax - rMin)

  return (
    <>
      <SecHead kicker="Purchasing" title="Purchase discounts" />
      <div className="dash-grid">
        <Card title="Discount trend" sub={ibcsSub('VND (columns), % (line)', 'AC', 'last 12 weeks')}>
          <dl className="cost-total mini-stats">
            <div>
              <dt>Giá trị mua niêm yết (90 ngày)</dt>
              <dd>{fmtMoney(sum.gross)}₫</dd>
            </div>
            <div>
              <dt>Chiết khấu nhận được</dt>
              <dd>{fmtMoney(sum.discount)}₫</dd>
            </div>
            <div>
              <dt>Tỉ lệ chiết khấu TB</dt>
              <dd>{fmtNum(sum.rate * 100, 2)}%</dd>
            </div>
            <div>
              <dt>Số phiếu nhập</dt>
              <dd>{fmtInt(sum.receipts)}</dd>
            </div>
          </dl>
          <div className="ibcs-chart" style={{ height: 270 }} role="img" aria-label={`Chiết khấu 12 tuần; tuần gần nhất ${fmtMoney(last.discount)} đồng, tỉ lệ ${fmtNum(last.rate, 1)}%.`}>
            <ResponsiveContainer>
              <ComposedChart data={trend} margin={{ left: 8, right: 76, top: 18, bottom: 0 }}>
                <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: K.axis, strokeWidth: 1 }} tick={{ fill: K.muted, fontSize: 11 }} />
                <YAxis yAxisId="v" hide domain={[0, vMax * 1.9]} />
                <YAxis yAxisId="r" hide domain={[rMin - rSpan * 2.4, rMax + rSpan * 0.45]} />
                <Tooltip content={<ChartTip fmt={(v, k) => (k === 'rate' ? `${fmtNum(v, 2)}%` : `${fmtMoney(v)}₫`)} />} cursor={{ fill: 'var(--accent-soft)' }} />
                <Bar yAxisId="v" dataKey="discount" name="Chiết khấu" fill={K.g4} barSize={26} isAnimationActive={animate} animationDuration={500} animationEasing="ease-out">
                  <LabelList dataKey="discount" content={insideLabel(K.onSoft, (v) => fmtMoney(v), { minH: 16, at: 'top', lastIndex: trend.length - 1, name: 'Tiền CK', nameColor: K.muted })} />
                </Bar>
                <Line yAxisId="r" type="linear" dataKey="rate" name="Tỉ lệ" stroke={K.ac} strokeWidth={2} dot={false} activeDot={{ r: 3 }} isAnimationActive={animate} animationDuration={500} animationEasing="ease-out">
                  <LabelList dataKey="rate" content={everyPointLabel(trend.length, K.ac, 'Tỉ lệ CK', (v) => fmtNum(v, 1))} />
                </Line>
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title={by === 'sup' ? 'Top suppliers' : 'By category'}
          sub={ibcsSub('VND', 'AC, 90 days')}
          right={
            <div className="seg" role="group" aria-label="Nhóm theo">
              <button type="button" className={by === 'sup' ? 'on' : ''} aria-pressed={by === 'sup'} onClick={() => setBy('sup')}>
                NCC
              </button>
              <button type="button" className={by === 'cat' ? 'on' : ''} aria-pressed={by === 'cat'} onClick={() => setBy('cat')}>
                Nhóm hàng
              </button>
            </div>
          }
        >
          {/* IBCS – thanh ngang giảm dần; độ lệch: chiết khấu nhận được TĂNG = thuận lợi (xanh) */}
          <IbcsBars
            ariaLabel={by === 'sup' ? 'Chiết khấu theo nhà cung cấp' : 'Chiết khấu theo nhóm hàng'}
            deltaLabel="ΔPP %"
            rows={groups.map((g) => ({ key: g.key, label: g.label, value: g.discount, display: fmtMoney(g.discount), note: `tỉ lệ ${fmtNum(g.rate * 100, 1)}%`, delta: variance(g.discount, prevGroups.get(g.key) ?? 0, 'up') }))}
          />
          <h3 className="mini-h">Phiếu có chiết khấu cao nhất</h3>
          <ul className="task-list">
            {best.map((t) => (
              <li key={t.id} className="task">
                <span className="pill tone-muted">{fmtNum((t.discountPct ?? 0) * 100, 1)}%</span>
                <div className="task-body">
                  <b>{pname.get(t.sku)}</b>
                  <small>
                    {t.supplier} · {fmtDate(t.date)} · {fmtInt(t.qty)} đv
                  </small>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}

/* ============================ Vận hành kho (Thủ kho) ============================ */
export function WarehouseSection({ txns, products, metrics }: { txns: Txn[]; products: Product[]; metrics: SkuMetrics[] }) {
  const animate = !prefersReducedMotion()
  const K = useIbcs()
  const now = today()

  // Số phiếu nhập/xuất mỗi ngày – 14 ngày
  const daily = useMemo(() => {
    const rows = Array.from({ length: 14 }, (_, i) => {
      const d = addDays(now, i - 13)
      return { date: iso(d), label: `${d.getDate()}/${d.getMonth() + 1}`, in: 0, out: 0 }
    })
    const idx = new Map(rows.map((r, i) => [r.date, i]))
    for (const t of txns) {
      const i = idx.get(t.date)
      if (i != null) rows[i][t.type === 'IN' ? 'in' : 'out']++
    }
    return rows
  }, [txns])
  const totals = daily.map((r) => r.in + r.out)
  const dMax = Math.max(1, ...totals)

  // SKU luân chuyển nhiều nhất 30 ngày + so với 30 ngày trước
  const movers = useMemo(() => {
    const from = iso(addDays(now, -29))
    const pFrom = iso(addDays(now, -59))
    const m = new Map<string, { in: number; out: number; prevOut: number }>()
    for (const t of txns) {
      if (t.date < pFrom) continue
      const c = m.get(t.sku) ?? { in: 0, out: 0, prevOut: 0 }
      if (t.date >= from) c[t.type === 'IN' ? 'in' : 'out'] += t.qty
      else if (t.type === 'OUT') c.prevOut += t.qty
      m.set(t.sku, c)
    }
    const prod = new Map(products.map((p) => [p.sku, p]))
    return [...m.entries()]
      .map(([sku, v]) => ({ sku, p: prod.get(sku), ...v }))
      .toSorted((a, b) => b.out - a.out)
      .slice(0, 7)
  }, [txns, products])

  // Cơ cấu điều kiện bảo quản (theo số lượng tồn) – thứ tự cố định
  const storage = useMemo(() => {
    const s: Record<Storage, number> = { ambient: 0, chilled: 0, frozen: 0 }
    for (const m of metrics) s[m.product.storage ?? 'ambient'] += m.onHand
    return STORAGE_ORDER.map((k) => ({ key: k, label: STORAGE_LABEL[k], value: s[k], extra: `${fmtInt(s[k])} đv` }))
  }, [metrics])
  const totIn = daily.reduce((a, r) => a + r.in, 0)
  const totOut = daily.reduce((a, r) => a + r.out, 0)

  return (
    <>
      <SecHead kicker="Warehouse" title="Warehouse operations" />
      <div className="dash-grid">
        <Card title="Slips per day" sub={ibcsSub('Slip lines', 'AC', `last 14 days · ${fmtInt(totIn)} in · ${fmtInt(totOut)} out`)}>
          {/* IBCS – cột xếp chồng: đoạn lớn (Xuất) ở gốc màu đậm, Nhập nhạt phía trên, viền mảnh màu nền,
              tổng in đậm trên đỉnh, tên phân đoạn gắn ở mép phải cột cuối; không trục Y, không chú giải */}
          <div className="ibcs-chart" style={{ height: 260 }} role="img" aria-label={`Số dòng phiếu 14 ngày: ${totIn} nhập, ${totOut} xuất.`}>
            <ResponsiveContainer>
              <BarChart data={daily} margin={{ left: 4, right: 52, top: 22, bottom: 0 }} barCategoryGap="22%">
                <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: K.axis, strokeWidth: 1 }} tick={{ fill: K.muted, fontSize: 11 }} interval={0} />
                <YAxis hide domain={[0, dMax * 1.1]} />
                <Tooltip content={<ChartTip fmt={(v) => `${fmtInt(v)} dòng`} />} cursor={{ fill: 'var(--accent-soft)' }} />
                <Bar dataKey="out" name="Xuất" stackId="s" fill={K.ac} stroke={K.sep} strokeWidth={1} isAnimationActive={animate} animationDuration={500} animationEasing="ease-out">
                  <LabelList dataKey="out" content={insideLabel(K.onAc, (v) => fmtInt(v), { lastIndex: daily.length - 1, name: 'Xuất', nameColor: K.ac })} />
                  <LabelList
                    dataKey="out"
                    content={stackTopLabel(
                      totals,
                      daily.map((r) => r.in),
                      K.text,
                      (v) => fmtInt(v),
                      { lastIndex: daily.length - 1, name: 'Nhập', color: K.muted },
                    )}
                  />
                </Bar>
                <Bar dataKey="in" name="Nhập" stackId="s" fill={K.g3} stroke={K.sep} strokeWidth={1} isAnimationActive={animate} animationDuration={500} animationEasing="ease-out">
                  <LabelList dataKey="in" content={insideLabel(K.onSoft, (v) => fmtInt(v))} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <h3 className="mini-h">Tồn theo điều kiện bảo quản</h3>
          <IbcsStack100 ariaLabel="Tồn theo điều kiện bảo quản" parts={storage} />
        </Card>

        <Card title="Top moving SKUs" sub={ibcsSub('Units picked out', 'AC 30 days', 'Δ vs. previous 30 days')}>
          <IbcsBars
            ariaLabel="SKU xuất nhiều nhất 30 ngày"
            deltaLabel="ΔPP %"
            rows={movers.map((x) => ({
              key: x.sku,
              label: x.p?.name ?? x.sku,
              value: x.out,
              display: fmtInt(x.out),
              note: `${x.sku} · nhập ${fmtInt(x.in)}`,
              delta: variance(x.out, x.prevOut, 'up'),
            }))}
          />
        </Card>
      </div>
    </>
  )
}

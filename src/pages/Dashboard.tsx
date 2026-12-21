import { useMemo, useState } from 'react'
import { LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowRight, Boxes, Clock3, FileText, Layers, Package, Plane, RefreshCw, Ship, Truck, Wallet, type LucideIcon } from 'lucide-react'
import { Card, ChartTip, ClassBadge } from '../components/ui'
import { prefersReducedMotion } from '../components/feedback'
import { ThemedImageSlot } from '../components/ImageSlot'
import { ReportDialog } from '../components/ReportDialog'
import type { ReportData } from '../export/report'
import { MiniCalendar } from '../components/MiniCalendar'
import { pctChange, StatCard } from '../components/StatCard'
import { AGE_BUCKETS, levelRank } from '../core/engine'
import { addDays, diffDays, fmtDate, fmtInt, fmtMoney, fmtNum, iso, parseISO, today } from '../core/format'
import {
  costBreakdown,
  inRange,
  laneName,
  laneStats,
  MODE_LABEL,
  MODES,
  SHIP_STATUS_LABEL,
  summarize,
  type Mode,
  type ShipStatus,
  type Shipment,
} from '../core/logistics'
import { href, useRoute } from '../state/router'
import { useScene } from '../state/scene'
import { useStore } from '../state/store'
import { useAuth } from '../state/auth'
import { DiscountSection, WarehouseSection } from '../components/RoleSections'
import { ibcsSub, IbcsBars, IbcsStack100, lineLabels, useIbcs, variance } from '../components/Ibcs'
import type { PageKey } from '../App'

type ModeFilter = Mode | 'ALL'
const MODE_ICON: Record<Mode, LucideIcon> = { AIR: Plane, ROAD: Truck, SEA: Ship }
// Chỉ trạng thái cần chú ý mới có màu; đang chạy / đã giao / lên lịch để màu trung tính
const STATUS_TONE: Record<ShipStatus, string> = { delivered: 'muted', delayed: 'warn', transit: 'muted', scheduled: 'muted' }
const CLASSES = ['FAST', 'MEDIUM', 'SLOW', 'DEAD'] as const
const CLASS_NAME: Record<(typeof CLASSES)[number], string> = { FAST: 'Fast', MEDIUM: 'Trung bình', SLOW: 'Slow', DEAD: 'Không luân chuyển' }
const WEEKDAY = new Intl.DateTimeFormat('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })

/** Chuỗi theo tuần (8 tuần gần nhất) cho sparkline */
function weekly(list: Shipment[], now: Date, pick: (s: Shipment) => number, weeks = 8) {
  const out = Array<number>(weeks).fill(0)
  for (const s of list) {
    const ago = diffDays(now, parseISO(s.depart))
    const w = Math.floor(ago / 7)
    if (w >= 0 && w < weeks) out[weeks - 1 - w] += pick(s)
  }
  return out
}

export default function Dashboard({ go }: { go: (p: PageKey, sku?: string) => void }) {
  const { totals: t, cats, metrics, settings, shipments, schedule, txns, products } = useStore()
  const { can } = useAuth()
  const { time } = useScene()
  const { params, navigate } = useRoute()
  const [weeks, setWeeks] = useState(12)
  const [day, setDay] = useState<string | null>(null)
  const [report, setReport] = useState<ReportData | null>(null) // ảnh chụp số liệu lúc mở hộp thoại → PDF không dựng lại mỗi lần vẽ
  const animate = !prefersReducedMotion()
  const K = useIbcs()
  const now = today()

  // Bộ lọc phương thức nằm trên URL (#/dashboard?mode=ROAD) – chia sẻ được
  const mode: ModeFilter = (MODES as string[]).includes(params.mode ?? '') ? (params.mode as Mode) : 'ALL'
  const setMode = (m: ModeFilter) => {
    setDay(null)
    navigate('dashboard', m === 'ALL' ? {} : { mode: m }, { replace: true })
  }

  const ships = useMemo(() => (mode === 'ALL' ? shipments : shipments.filter((s) => s.mode === mode)), [shipments, mode])
  const runs = useMemo(() => (mode === 'ALL' ? schedule : schedule.filter((r) => r.mode === mode)), [schedule, mode])

  const cur = useMemo(() => inRange(ships, addDays(now, -29), now), [ships])
  const prev = useMemo(() => inRange(ships, addDays(now, -59), addDays(now, -30)), [ships])
  const S = summarize(cur)
  const P = summarize(prev)

  // Dòng hàng theo tuần (đơn vị nhập vs xuất)
  const flow = useMemo(() => {
    const rows = Array.from({ length: weeks }, (_, i) => {
      const s = addDays(now, -(weeks - i) * 7 + 1)
      return { start: iso(s), end: iso(addDays(s, 6)), label: `${s.getDate()}/${s.getMonth() + 1}`, in: 0, out: 0 }
    })
    for (const s of ships) {
      const r = rows.find((w) => s.depart >= w.start && s.depart <= w.end)
      if (r) r[s.dir === 'IN' ? 'in' : 'out'] += s.units
    }
    return rows
  }, [ships, weeks])

  // Chi phí theo phương thức (All) hoặc theo loại phí (1 phương thức) – sắp giảm dần, kèm độ lệch so với 30 ngày trước
  const costRows = useMemo(() => {
    const sum = (list: Shipment[], m: Mode) => list.filter((s) => s.mode === m).reduce((a, s) => a + s.cost, 0)
    if (mode === 'ALL') return MODES.map((m) => ({ key: m, label: MODE_LABEL[m], cur: sum(cur, m), prev: sum(prev, m) })).toSorted((a, b) => b.cur - a.cur)
    const pb = new Map(costBreakdown(prev).map((c) => [c.key, c.amount]))
    return costBreakdown(cur)
      .map((c) => ({ key: c.key, label: c.label, cur: c.amount, prev: pb.get(c.key) ?? 0 }))
      .filter((c) => c.cur > 0 || c.prev > 0)
      .toSorted((a, b) => b.cur - a.cur)
  }, [cur, prev, mode])
  const lanes = useMemo(() => laneStats(inRange(ships, addDays(now, -89), now)).slice(0, 6), [ships])
  const recent = useMemo(() => ships.toSorted((a, b) => (a.depart < b.depart ? 1 : -1)).slice(0, 8), [ships])

  // Lịch: chấm cho chuyến đã/đang chạy + lịch chạy tương lai
  const marks = useMemo(() => {
    const m = new Map<string, string[]>()
    const add = (d: string, md: Mode) => m.set(d, [...(m.get(d) ?? []), `m-${md}`])
    for (const s of ships) if (diffDays(now, parseISO(s.depart)) <= 45) add(s.depart, s.mode)
    for (const r of runs) add(r.depart, r.mode)
    return m
  }, [ships, runs])
  const upcoming = (day ? runs.filter((r) => r.depart === day) : runs).slice(0, 5)
  const dayShips = day ? ships.filter((s) => s.depart === day) : []

  // Sức khỏe tồn kho (giữ các chỉ số cũ)
  const ageData = AGE_BUCKETS.map((l, i) => ({ name: l, value: t.ageBuckets[i] }))
  const catData = cats.map((c) => ({ name: c.name, turnover: +c.turnover.toFixed(1) })).toSorted((a, b) => b.turnover - a.turnover)
  const topAlerts = useMemo(
    () =>
      metrics
        .flatMap((m) => m.alerts.map((a) => ({ m, a })))
        .toSorted((x, y) => levelRank[x.a.level] - levelRank[y.a.level] || y.m.value - x.m.value)
        .slice(0, 5),
    [metrics],
  )
  const modeName = mode === 'ALL' ? 'all modes' : MODE_LABEL[mode]
  const flowMax = Math.max(1, ...flow.map((r) => Math.max(r.in, r.out)))
  // đường nào nằm trên ở điểm đầu/cuối → nhãn của nó đặt phía trên, đường kia phía dưới
  const outUpperStart = flow[0].out >= flow[0].in
  const outUpperEnd = flow[flow.length - 1].out >= flow[flow.length - 1].in

  /** Gom số liệu đang hiển thị (đúng bộ lọc phương thức) thành dữ liệu báo cáo PDF – không có chiết khấu */
  const openReport = () => {
    const d = new Date()
    const p2 = (n: number) => String(n).padStart(2, '0')
    const orders = metrics.filter((m) => m.suggestOrder > 0 && m.class !== 'DEAD').toSorted((a, b) => b.suggestOrder * b.product.cost - a.suggestOrder * a.product.cost)
    const alerts = metrics
      .flatMap((m) => m.alerts.map((a) => ({ m, a })))
      .toSorted((x, y) => levelRank[x.a.level] - levelRank[y.a.level] || y.m.value - x.m.value)
    setReport({
      mode: mode === 'ALL' ? 'All modes' : MODE_LABEL[mode],
      generated: `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`,
      asOf: fmtDate(iso(now)),
      inv: {
        value: t.value,
        skus: t.skus,
        doh: t.doh,
        turnover: t.turnover,
        counts: { FAST: t.counts.FAST, MEDIUM: t.counts.MEDIUM, SLOW: t.counts.SLOW, DEAD: t.counts.DEAD },
        ageLabels: AGE_BUCKETS,
        ageBuckets: t.ageBuckets,
        cats: catData,
        slowThreshold: settings.slowTurnover,
      },
      tr: {
        shipments: S.shipments,
        prevShipments: P.shipments,
        units: S.units,
        cost: S.cost,
        prevCost: P.cost,
        onTime: S.onTime,
        costPerUnit: S.costPerUnit,
        costPct: S.value ? (S.cost / S.value) * 100 : 0,
        flow: flow.map((r) => ({ label: r.label, in: r.in, out: r.out })),
        costRows: costRows.map((c) => ({ label: c.label, cur: c.cur, prev: c.prev })),
        lanes: lanes.map((l) => ({ name: laneName(l.lane), shipments: l.shipments, units: l.units, onTime: l.onTime })),
      },
      al: {
        critical: t.critical,
        warning: t.warning,
        criticalAlerts: alerts.filter((x) => x.a.level === 'critical').length,
        warningAlerts: alerts.filter((x) => x.a.level === 'warning').length,
        priority: alerts.slice(0, 7).map(({ m, a }) => ({ name: m.product.name, sku: m.product.sku, title: a.title, action: a.action, level: a.level })),
        reorderN: orders.length,
        reorderValue: t.suggestValue,
        reorder: orders.slice(0, 6).map((m) => ({ name: m.product.name, supplier: m.product.supplier, onHand: m.onHand, rop: m.reorderPoint, qty: m.suggestOrder, unit: m.product.unit, value: m.suggestOrder * m.product.cost })),
      },
    })
  }

  return (
    <div className="dash">
      {/* ---------- Banner chào ---------- */}
      <section className="banner" aria-labelledby="dash-title">
        <div className="banner-copy">
          <p className="banner-hi" lang="en">
            Ho Chi Minh City · <time>{time}</time> GMT+7
          </p>
          <h1 id="dash-title" className="banner-title" lang="en">
            Stock and transport overview
          </h1>
          <p className="banner-sub" lang="en">
            Stock value, turnover and shipments across Air, Road and Sea
          </p>
        </div>
        {/* Ảnh banner tràn nửa phải theo bộ lọc: All = ghép 3, còn lại chỉ ảnh của phương thức đó; tự đổi sáng/tối.
            Gradient ở mép trái ảnh hòa vào nền banner. */}
        <div className={`banner-art${mode === 'ALL' ? ' is-collage' : ''}`} key={mode} aria-hidden="true">
          {(mode === 'ALL' ? MODES : [mode]).map((m) => {
            // 1 phương thức: ảnh banner 3:1 đã cắt riêng; All: ô gần vuông dùng ảnh thẻ 10:7
            const k = m.toLowerCase()
            const base = mode === 'ALL' ? 'card' : 'banner'
            return (
              <div className="banner-tile" key={m}>
                <ThemedImageSlot
                  className="banner-img"
                  light={`/images/${base}-${k}-light.jpg`}
                  dark={`/images/${base}-${k}-dark.jpg`}
                  label={MODE_LABEL[m]}
                  size={mode === 'ALL' ? '960 × 672 px' : '1200 × 400 px'}
                />
              </div>
            )
          })}
        </div>
      </section>

      {/* ---------- Bộ lọc phương thức ---------- */}
      <div className="dash-filter" role="group" aria-label="Lọc theo phương thức vận tải">
        <span className="kicker" lang="en">Transport mode</span>
        <div className="seg seg-lg">
          {(['ALL', ...MODES] as ModeFilter[]).map((m) => {
            const Icon = m === 'ALL' ? Layers : MODE_ICON[m]
            return (
              <button key={m} type="button" className={mode === m ? 'on' : ''} aria-pressed={mode === m} onClick={() => setMode(m)}>
                <Icon size={15} aria-hidden="true" /> {m === 'ALL' ? 'All' : MODE_LABEL[m]}
              </button>
            )
          })}
        </div>
        <span className="muted small">30 ngày gần nhất · dữ liệu vận tải mẫu</span>
        <button type="button" className="btn sm dash-report" onClick={openReport}>
          <FileText size={15} aria-hidden="true" /> <span lang="en">Analysis report</span>
        </button>
      </div>

      {/* ---------- 4 thẻ chỉ số ---------- */}
      <div className="stat-row">
        {mode === 'ALL' ? (
          <>
            <StatCard icon={Wallet} tone="amber" label="Giá trị tồn kho" value={`${fmtMoney(t.value)}₫`} hint={`${t.skus} SKU · DOH ${fmtNum(t.doh, 0)} ngày`} />
            <StatCard icon={RefreshCw} tone="ok" label="Vòng quay / năm" value={`${fmtNum(t.turnover, 1)}x`} hint={`${t.counts.FAST} fast · ${t.counts.SLOW + t.counts.DEAD} slow/dead`} />
            <StatCard icon={Package} tone="sea" label="Chuyến vận tải" value={fmtInt(S.shipments)} delta={pctChange(S.shipments, P.shipments)} spark={weekly(ships, now, () => 1)} />
            <StatCard icon={Boxes} tone="warn" label="Chi phí logistics" value={`${fmtMoney(S.cost)}₫`} delta={pctChange(S.cost, P.cost)} goodWhen="down" spark={weekly(ships, now, (s) => s.cost)} />
          </>
        ) : (
          <>
            <StatCard icon={MODE_ICON[mode]} tone="sea" label={`Chuyến ${MODE_LABEL[mode]}`} value={fmtInt(S.shipments)} delta={pctChange(S.shipments, P.shipments)} spark={weekly(ships, now, () => 1)} />
            <StatCard icon={Package} tone="ok" label="Sản lượng luân chuyển" value={`${fmtInt(S.units)} đv`} delta={pctChange(S.units, P.units)} spark={weekly(ships, now, (s) => s.units)} />
            <StatCard icon={Wallet} tone="amber" label="Chi phí vận tải" value={`${fmtMoney(S.cost)}₫`} delta={pctChange(S.cost, P.cost)} goodWhen="down" spark={weekly(ships, now, (s) => s.cost)} />
            <StatCard icon={Clock3} tone={S.onTime >= 0.9 ? 'ok' : 'warn'} label="Đúng hạn" value={`${fmtNum(S.onTime * 100, 0)}%`} delta={pctChange(S.onTime, P.onTime)} hint={`${S.inTransit} chuyến đang chạy`} />
          </>
        )}
      </div>

      {/* ---------- Hai cột so le: mỗi cột xếp thẻ nối tiếp, thẻ cuối giãn để hai cột cao bằng nhau (không còn ô trống) ---------- */}
      <div className="dash-cols">
        <div className="dash-col">
          <Card
          title="Goods flow"
          sub={ibcsSub('Units per week', 'AC', modeName)}
          right={
            <select className="input input-sm" aria-label="Khoảng thời gian" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
              <option value={8}>8 tuần</option>
              <option value={12}>12 tuần</option>
              <option value={26}>26 tuần</option>
            </select>
          }
        >
          {/* IBCS – biểu đồ đường: nối đoạn thẳng, không marker, không lưới/trục Y; nhãn điểm mốc + tên chuỗi ở cuối đường */}
          <div className="ibcs-chart chart-fill" role="img" aria-label={`Dòng hàng ${weeks} tuần, ${modeName}: tuần gần nhất nhập ${fmtInt(flow[flow.length - 1].in)}, xuất ${fmtInt(flow[flow.length - 1].out)} đơn vị.`}>
            <ResponsiveContainer>
              <LineChart data={flow} margin={{ left: 16, right: 96, top: 24, bottom: 0 }}>
                <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: K.axis, strokeWidth: 1 }} tick={{ fill: K.muted, fontSize: 11 }} interval="preserveStartEnd" minTickGap={12} />
                <YAxis hide domain={[0, flowMax * 1.12]} />
                <Tooltip content={<ChartTip fmt={(v) => `${fmtInt(v)} đv`} />} cursor={{ stroke: K.g3, strokeWidth: 1 }} />
                <Line type="linear" dataKey="out" name="Xuất" stroke={K.ac} strokeWidth={2.25} dot={false} activeDot={{ r: 3 }} isAnimationActive={animate} animationDuration={500} animationEasing="ease-out">
                  <LabelList dataKey="out" content={lineLabels(flow.map((r) => r.out), K.ac, 'Xuất', (v) => fmtInt(v), { upper: outUpperEnd, firstUpper: outUpperStart })} />
                </Line>
                <Line type="linear" dataKey="in" name="Nhập" stroke={K.g3} strokeWidth={2.25} dot={false} activeDot={{ r: 3 }} isAnimationActive={animate} animationDuration={500} animationEasing="ease-out">
                  <LabelList dataKey="in" content={lineLabels(flow.map((r) => r.in), K.g3, 'Nhập', (v) => fmtInt(v), { upper: !outUpperEnd, firstUpper: !outUpperStart })} />
                </Line>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

          <Card title="Logistics cost breakdown" sub={ibcsSub('VND', 'AC last 30 days', 'Δ vs. previous 30 days', modeName)}>
          <div className="cost-wrap">
            <dl className="cost-total">
              <div>
                <dt>Tổng chi phí</dt>
                <dd>{fmtMoney(S.cost)}₫</dd>
              </div>
              <div>
                <dt>Chi phí / đơn vị</dt>
                <dd>{fmtInt(S.costPerUnit)}₫</dd>
              </div>
              <div>
                <dt>% giá trị hàng</dt>
                <dd>{fmtNum(S.value ? (S.cost / S.value) * 100 : 0, 2)}%</dd>
              </div>
              <div>
                <dt>Số chuyến</dt>
                <dd>{fmtInt(S.shipments)}</dd>
              </div>
            </dl>
            {/* IBCS – thanh ngang giảm dần, giá trị ngay cuối thanh; độ lệch: chi phí TĂNG = bất lợi (đỏ) */}
            <IbcsBars
              ariaLabel={mode === 'ALL' ? 'Chi phí logistics theo phương thức' : `Chi phí ${MODE_LABEL[mode]} theo loại phí`}
              deltaLabel="ΔPP %"
              rows={costRows.map((c) => ({
                key: c.key,
                label: c.label,
                value: c.cur,
                display: `${fmtMoney(c.cur)}`,
                note: `${fmtNum(S.cost ? (c.cur / S.cost) * 100 : 0, 0)}% tổng`,
                delta: variance(c.cur, c.prev, 'down'),
              }))}
            />
          </div>
          {mode === 'ALL' ? <p className="muted small" style={{ marginTop: 12 }}>ΔPP = so với 30 ngày trước (xanh = giảm chi phí, đỏ = tăng). Chọn Air, Road hoặc Sea để xem từng loại phí.</p> : <p className="muted small" style={{ marginTop: 12 }}>ΔPP = so với 30 ngày trước (xanh = giảm chi phí, đỏ = tăng).</p>}
        </Card>

          <Card title="Recent shipments" sub={modeName === 'all modes' ? 'Latest departures across all modes' : `Latest ${modeName} departures`}>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Chuyến gần đây">
            <table className="table-compact">
              <thead>
                <tr>
                  <th>Chuyến</th>
                  <th>Trạng thái</th>
                  <th>Tiến độ</th>
                  <th>Đến (dự kiến)</th>
                  <th className="num">Chi phí</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((s) => {
                  const Icon = MODE_ICON[s.mode]
                  const span = Math.max(1, diffDays(parseISO(s.eta), parseISO(s.depart)))
                  const pct = s.status === 'transit' ? Math.min(0.95, Math.max(0.05, diffDays(now, parseISO(s.depart)) / span)) : 1
                  return (
                    <tr key={s.id}>
                      <td>
                        <div className="ship-cell">
                          <span className={`task-dot m-${s.mode}`} aria-hidden="true">
                            <Icon size={13} />
                          </span>
                          <div>
                            <b>{laneName(s.lane)}</b>
                            <div className="sku" translate="no">
                              {s.id} · {fmtInt(s.units)} đv · {fmtInt(s.kg / 1000)} tấn
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`pill tone-${STATUS_TONE[s.status]}`}>{SHIP_STATUS_LABEL[s.status]}</span>
                      </td>
                      <td>
                        <span className="progress" role="img" aria-label={`${fmtNum(pct * 100, 0)}%`}>
                          <i style={{ width: `${pct * 100}%` }} />
                        </span>
                        <span className="small muted"> {fmtNum(pct * 100, 0)}%</span>
                      </td>
                      <td>{fmtDate(s.arrived ?? s.eta)}</td>
                      <td className="num">{fmtMoney(s.cost)}₫</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
        </div>
        <div className="dash-col">
          <Card title="Upcoming runs" sub={day ? `Departures on ${fmtDate(day)}` : `Next departures · ${modeName}`} right={day ? <button className="link-btn" onClick={() => setDay(null)}>Bỏ chọn ngày</button> : null}>
          <ul className="task-list">
            {upcoming.map((r) => {
              const Icon = MODE_ICON[r.mode]
              const inDays = diffDays(parseISO(r.depart), now)
              return (
                <li key={r.id} className="task">
                  <span className={`task-dot m-${r.mode}`} aria-hidden="true">
                    <Icon size={14} />
                  </span>
                  <div className="task-body">
                    <b>{laneName(r.lane)}</b>
                    <small>
                      {MODE_LABEL[r.mode]} · {WEEKDAY.format(parseISO(r.depart))} · ~{fmtInt(r.units)} đv
                    </small>
                  </div>
                  <span className={inDays <= 0 ? 'pill tone-warn' : 'when'}>{inDays <= 0 ? 'Hôm nay' : inDays === 1 ? 'Ngày mai' : `${inDays} ngày`}</span>
                </li>
              )
            })}
            {upcoming.length === 0 ? <li className="empty">Không có chuyến lên lịch{day ? ' trong ngày này' : ''}.</li> : null}
          </ul>
        </Card>

          <Card title="Schedule" sub="Chấm màu = ngày có chuyến · chọn ngày để xem">
          <MiniCalendar today={now} marks={marks} selected={day} onSelect={setDay} />
          <div className="legend-row" aria-hidden="true" style={{ marginTop: 12 }}>
            {MODES.map((m) => (
              <span key={m}>
                <i className={`m-${m}`} /> {MODE_LABEL[m]}
              </span>
            ))}
          </div>
          {day && dayShips.length ? (
            <p className="muted small" style={{ marginTop: 8 }}>
              {dayShips.length} chuyến đã khởi hành ngày {fmtDate(day)} · {fmtInt(dayShips.reduce((a, s) => a + s.units, 0))} đv
            </p>
          ) : null}
        </Card>

          <Card title="Top lanes" sub="Last 90 days · by volume">
          <ul className="lane-list">
            {lanes.map((l) => (
              <li key={l.lane}>
                <span className={`task-dot m-${l.mode}`} aria-hidden="true" />
                <div className="task-body">
                  <b>{laneName(l.lane)}</b>
                  <small>
                    {l.shipments} chuyến · {fmtInt(l.units)} đv · TB {fmtNum(l.avgTransit, 1)} ngày
                  </small>
                </div>
                <span className={l.onTime >= 0.9 ? 'when' : 'pill tone-warn'} title="Tỉ lệ đúng hạn">
                  {fmtNum(l.onTime * 100, 0)}%
                </span>
              </li>
            ))}
          </ul>
        </Card>
        </div>
      </div>

      {/* ---------- Theo vai trò: chiết khấu (Admin, Thu mua) hoặc vận hành kho (Thủ kho – không thấy chiết khấu) ---------- */}
      {can('see:discount') ? <DiscountSection txns={txns} products={products} /> : <WarehouseSection txns={txns} products={products} metrics={metrics} />}

      {/* ---------- Sức khỏe tồn kho (chỉ số cũ) ---------- */}
      <div className="sec-head">
        <div>
          <p className="kicker">Inventory</p>
          <h2 className="sec-h2" lang="en">
            Inventory health
          </h2>
        </div>
        <a className="link-arrow" href={href('inventory')}>
          Mở Inventory <ArrowRight size={15} aria-hidden="true" />
        </a>
      </div>

      <div className="dash-grid is-fill">
        <Card title="Portfolio mix by movement speed" sub={ibcsSub('% of SKUs', 'AC', `${t.skus} SKUs`)}>
          {/* IBCS – thanh 100%: 4 phân đoạn thang xám, thứ tự cố định, % trong đoạn, tên phía trên */}
          <IbcsStack100 ariaLabel="Cơ cấu SKU theo tốc độ luân chuyển" parts={CLASSES.map((c) => ({ key: c, label: CLASS_NAME[c], value: t.counts[c], extra: String(t.counts[c]) }))} />
          <div className="toolbar" style={{ marginTop: 12, marginBottom: 20 }}>
            {CLASSES.map((c) => (
              <a key={c} className="inline-flex" href={href('inventory', { cls: c })}>
                <ClassBadge c={c} /> <b>{t.counts[c]}</b>
              </a>
            ))}
          </div>
          <h3 className="mini-h">Turnover by category</h3>
          <p className="muted small" style={{ marginBottom: 10 }} lang="en">
            {ibcsSub('Turns per year', 'AC', `slow < ${settings.slowTurnover}`)}
          </p>
          {/* IBCS – thanh ngang sắp giảm dần, không trục */}
          <IbcsBars
            ariaLabel="Vòng quay theo nhóm hàng"
            rows={catData.map((c) => ({ key: c.name, label: c.name, value: c.turnover, display: fmtNum(c.turnover, 1), note: c.turnover < settings.slowTurnover ? 'dưới ngưỡng slow' : undefined }))}
          />
        </Card>

        <Card title="Stock age" sub={ibcsSub('VND', 'AC', 'stock value by days in storage (FIFO)')}>
          {/* IBCS – nhóm tuổi có thứ tự tự nhiên nên giữ thứ tự 0 → >180 (không sắp xếp lại) */}
          <IbcsBars
            ariaLabel="Giá trị tồn theo tuổi tồn"
            rows={ageData.map((d) => ({ key: d.name, label: `${d.name} ngày`, value: d.value, display: fmtMoney(d.value), note: `${fmtNum(t.value ? (d.value / t.value) * 100 : 0, 0)}% giá trị tồn` }))}
          />
          <h3 className="mini-h">Ưu tiên xử lý</h3>
          <ul className="task-list">
            {topAlerts.map(({ m, a }, i) => (
              <li key={i} className="task">
                <span className={`task-dot lvl-${a.level}`} aria-hidden="true" />
                <div className="task-body">
                  <a
                    className="row-link"
                    href={href('inventory', { sku: m.product.sku })}
                    onClick={(e) => {
                      e.preventDefault()
                      go('inventory', m.product.sku)
                    }}
                  >
                    {m.product.name}
                  </a>
                  <small>
                    {a.title} · <span translate="no">{m.product.sku}</span>
                  </small>
                </div>
              </li>
            ))}
          </ul>
          <a className="link-arrow" href={href('alerts')}>
            Xem tất cả cảnh báo <ArrowRight size={15} aria-hidden="true" />
          </a>
        </Card>
      </div>
      <p className="muted small">
        Kỳ phân tích tồn kho {settings.windowDays} ngày · mức phục vụ {fmtNum(settings.serviceLevel * 100, 1)}%. Số liệu vận tải là dữ liệu mẫu suy ra từ phiếu nhập/xuất.
      </p>

      {report ? <ReportDialog data={report} onClose={() => setReport(null)} /> : null}
    </div>
  )
}

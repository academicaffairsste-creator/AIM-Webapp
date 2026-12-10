import { lazy, memo, Suspense, useDeferredValue, useMemo, useState } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp, Boxes, Download, Hourglass, Plus, Search, ShoppingCart, X } from 'lucide-react'
import { Card, ClassBadge, StatusBadge, downloadCSV } from '../components/ui'
import { Sheet, useToast } from '../components/feedback'
import { StatCard } from '../components/StatCard'
import { CLASS_LABEL, dailyBalance, levelRank } from '../core/engine'
import { fmtDate, fmtDays, fmtInt, fmtMoney, fmtNum } from '../core/format'
import { href, useRoute } from '../state/router'
import { useStore } from '../state/store'
import { useAuth } from '../state/auth'
import { barcodeOf, isValidEan13 } from '../core/barcode'
import type { MoveClass, Product, SkuMetrics, Txn } from '../core/types'

const StockChart = lazy(() => import('../components/StockChart'))

type SortKey = 'sku' | 'onHand' | 'value' | 'avgDaily' | 'doh' | 'turnover' | 'avgAge' | 'safetyStock' | 'status'
const SORT_KEYS: SortKey[] = ['sku', 'onHand', 'value', 'avgDaily', 'doh', 'turnover', 'avgAge', 'safetyStock', 'status']

const Row = memo(function Row({ m, onOpen }: { m: SkuMetrics; onOpen: (sku: string) => void }) {
  return (
    <tr className="click" onClick={() => onOpen(m.product.sku)}>
      <td>
        <a
          className="row-link"
          href={href('inventory', { sku: m.product.sku })}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onOpen(m.product.sku)
          }}
        >
          {m.product.name}
        </a>
        <div className="sku" translate="no">
          {m.product.sku} · {m.product.category}
        </div>
      </td>
      <td className="num">
        {fmtInt(m.onHand)} <span className="muted small">{m.product.unit}</span>
      </td>
      <td className="num">{fmtMoney(m.value)}</td>
      <td className="num">{fmtNum(m.avgDaily)}</td>
      <td className="num">{fmtNum(m.doh, 0)}</td>
      <td className="num">{fmtNum(m.turnover)}x</td>
      <td className="num">{fmtNum(m.avgAge, 0)}d</td>
      <td className="num">{fmtInt(m.safetyStock)}</td>
      <td className="cls-cell">
        <ClassBadge c={m.class} /><span className={`abc ${m.abc}`} title={`Nhóm ABC: ${m.abc}`}>{m.abc}</span>
      </td>
      <td>
        <StatusBadge s={m.status} />
      </td>
    </tr>
  )
})

function Chip({ on, count, tone, onClick, children }: { on: boolean; count?: number; tone?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={`chip${on ? ' on' : ''}${tone ? ` tone-${tone}` : ''}`} aria-pressed={on} onClick={onClick}>
      {children}
      {count !== undefined ? <span className="chip-n">{count}</span> : null}
    </button>
  )
}

export default function Inventory({ sku }: { sku: string | null }) {
  const { metrics, cats, txns, totals } = useStore()
  const { can } = useAuth()
  const { params, navigate } = useRoute()
  // Bộ lọc nằm trên URL: chia sẻ được, nút Back hoạt động
  const q = params.q ?? ''
  const cat = params.cat ?? ''
  const cls = (params.cls ?? '') as MoveClass | ''
  const st = params.st ?? ''
  const sortKey = (SORT_KEYS as string[]).includes(params.sort ?? '') ? (params.sort as SortKey) : 'status'
  const dir: 1 | -1 = params.dir === 'desc' ? -1 : 1
  const [adding, setAdding] = useState(false)
  const dq = useDeferredValue(q)

  const setParam = (patch: Record<string, string>) => navigate('inventory', { ...params, ...patch }, { replace: true })

  const rows = useMemo(() => {
    const s = dq.toLowerCase()
    const f = metrics.filter(
      (m) =>
        (!s || (m.product.name + m.product.sku).toLowerCase().includes(s)) &&
        (!cat || m.product.category === cat) &&
        (!cls || m.class === cls) &&
        (!st || m.status === st),
    )
    const val = (m: SkuMetrics): number | string =>
      sortKey === 'sku' ? m.product.sku : sortKey === 'status' ? levelRank[m.status] : (m[sortKey] as number)
    return f.toSorted((a, b) => {
      const x = val(a)
      const y = val(b)
      return (x < y ? -1 : x > y ? 1 : 0) * dir
    })
  }, [metrics, dq, cat, cls, st, sortKey, dir])

  const open = (s: string) => navigate('inventory', { ...params, sku: s })
  const close = () => {
    const { sku: _omit, ...rest } = params
    void _omit
    navigate('inventory', rest, { replace: true })
  }

  const th = (k: SortKey, label: string, num = true) => {
    const on = sortKey === k
    return (
      <th className={num ? 'num' : ''} aria-sort={on ? (dir === 1 ? 'ascending' : 'descending') : 'none'}>
        <button className="th-btn" onClick={() => setParam({ sort: k, dir: on && dir === 1 ? 'desc' : 'asc' })}>
          {label}
          {on ? dir === 1 ? <ArrowUp size={11} aria-hidden="true" /> : <ArrowDown size={11} aria-hidden="true" /> : null}
        </button>
      </th>
    )
  }

  // Lọc nhanh: số đếm tính theo các bộ lọc "phía trên" (nhóm → tốc độ → trạng thái)
  const inCat = cat ? metrics.filter((m) => m.product.category === cat) : metrics
  const inCls = cls ? inCat.filter((m) => m.class === cls) : inCat
  const catStat = cat ? cats.find((c) => c.name === cat) : undefined
  const below = metrics.filter((m) => m.alerts.some((a) => a.code === 'BELOW_SS' || a.code === 'STOCKOUT')).length
  const slowDead = metrics.filter((m) => m.class === 'SLOW' || m.class === 'DEAD')
  const anyFilter = Boolean(q || cat || cls || st)

  const sel = sku ? metrics.find((m) => m.product.sku === sku) : undefined

  return (
    <>
      <h1 className="h-page" lang="en">
        Inventory health
      </h1>
      <p className="lead" lang="en" style={{ marginBottom: 26 }}>
        Fast/slow classification, ABC, safety stock, reorder point and stock age for every SKU. Select a row to see its batches and recommendations.
      </p>

      <div className="stat-row">
        <StatCard icon={Boxes} tone="sea" label="SKU đang quản lý" value={fmtInt(metrics.length)} hint={`Giá trị ${fmtMoney(totals.value)}₫`} />
        <StatCard icon={AlertTriangle} tone="crit" label="Dưới tồn an toàn" value={fmtInt(below)} hint="Gồm cả SKU đã hết hàng" />
        <StatCard icon={ShoppingCart} tone="amber" label="Cần đặt hàng" value={`${fmtMoney(totals.suggestValue)}₫`} hint={`${metrics.filter((m) => m.suggestOrder > 0 && m.class !== 'DEAD').length} SKU dưới mức đặt`} />
        <StatCard icon={Hourglass} tone="warn" label="Slow & không luân chuyển" value={fmtInt(slowDead.length)} hint={`${fmtMoney(slowDead.reduce((a, m) => a + m.value, 0))}₫ vốn đọng`} />
      </div>

      <Card
        title="Quick filters"
        sub="Filter by category, movement speed and status"
        right={
          anyFilter ? (
            <button className="link-btn" onClick={() => navigate('inventory', {}, { replace: true })}>
              Xóa bộ lọc
            </button>
          ) : null
        }
      >
        <div className="chip-group" role="group" aria-label="Nhóm hàng">
          <span className="chip-label">Nhóm hàng</span>
          <Chip on={!cat} count={metrics.length} onClick={() => setParam({ cat: '' })}>
            Tất cả
          </Chip>
          {cats.map((c) => (
            <Chip key={c.name} on={cat === c.name} count={c.skus} onClick={() => setParam({ cat: cat === c.name ? '' : c.name })}>
              {c.name}
            </Chip>
          ))}
        </div>
        <div className="chip-group" role="group" aria-label="Tốc độ luân chuyển">
          <span className="chip-label">Tốc độ</span>
          <Chip on={!cls} count={inCat.length} onClick={() => setParam({ cls: '' })}>
            Tất cả
          </Chip>
          {(Object.keys(CLASS_LABEL) as MoveClass[]).map((c) => (
            <Chip key={c} on={cls === c} tone={c} count={inCat.filter((m) => m.class === c).length} onClick={() => setParam({ cls: cls === c ? '' : c })}>
              {CLASS_LABEL[c]}
            </Chip>
          ))}
        </div>
        <div className="chip-group" role="group" aria-label="Trạng thái">
          <span className="chip-label">Trạng thái</span>
          <Chip on={!st} count={inCls.length} onClick={() => setParam({ st: '' })}>
            Tất cả
          </Chip>
          {([['critical', 'Nghiêm trọng'], ['warning', 'Cảnh báo'], ['ok', 'Ổn định']] as const).map(([v, l]) => (
            <Chip key={v} on={st === v} tone={v} count={inCls.filter((m) => m.status === v).length} onClick={() => setParam({ st: st === v ? '' : v })}>
              {l}
            </Chip>
          ))}
        </div>
        {catStat ? (
          <div className="cat-summary" aria-live="polite">
            <dl className="cost-total">
              <div>
                <dt>Giá trị tồn</dt>
                <dd>{fmtMoney(catStat.value)}₫</dd>
              </div>
              <div>
                <dt>Vòng quay / năm</dt>
                <dd>{fmtNum(catStat.turnover)}x</dd>
              </div>
              <div>
                <dt>DOH</dt>
                <dd>{fmtNum(catStat.doh, 0)} ngày</dd>
              </div>
              <div>
                <dt>Tuổi tồn TB</dt>
                <dd>{fmtNum(catStat.avgAge, 0)} ngày</dd>
              </div>
              <div>
                <dt>Nghiêm trọng / cảnh báo</dt>
                <dd>
                  {catStat.critical} / {catStat.warning}
                </dd>
              </div>
            </dl>
            <ul className="bullets">
              {catStat.recommendations.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
              {catStat.suggestValue > 0 ? <li>Ngân sách đặt hàng bổ sung đề xuất: {fmtMoney(catStat.suggestValue)}₫.</li> : null}
            </ul>
          </div>
        ) : null}
      </Card>

      <div style={{ height: 16 }} />
      <Card>
        <div className="toolbar" role="search">
          <div className="search-box">
            <Search size={15} aria-hidden="true" />
            <input
              className="input"
              type="search"
              name="q"
              aria-label="Tìm theo SKU hoặc tên hàng"
              placeholder="Tìm SKU, tên hàng…"
              autoComplete="off"
              spellCheck={false}
              value={q}
              onChange={(e) => setParam({ q: e.target.value })}
            />
          </div>
          <span className="muted small toolbar-end" aria-live="polite">
            {rows.length}/{metrics.length} SKU
          </span>
          <button
            className="btn sm"
            onClick={() =>
              downloadCSV('ton-kho.csv', [
                ['SKU', 'Tên', 'Nhóm', 'Tồn', 'ĐVT', 'Giá trị', 'Bình quân/ngày', 'DOH', 'Vòng quay/năm', 'Tuổi tồn TB', 'Tồn an toàn', 'ROP', 'Phân loại', 'ABC', 'Đề xuất đặt'],
                ...rows.map((m) => [m.product.sku, m.product.name, m.product.category, Math.round(m.onHand), m.product.unit, Math.round(m.value), +m.avgDaily.toFixed(2), Math.round(m.doh), +m.turnover.toFixed(2), Math.round(m.avgAge), Math.round(m.safetyStock), Math.round(m.reorderPoint), CLASS_LABEL[m.class], m.abc, m.suggestOrder]),
              ])
            }
          >
            <Download size={14} aria-hidden="true" /> Xuất CSV
          </button>
          {can('sku:add') ? (
            <button className="btn sm primary" onClick={() => setAdding(true)}>
              <Plus size={14} aria-hidden="true" /> Thêm SKU
            </button>
          ) : null}
        </div>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Bảng tồn kho theo SKU">
          <table className="table-inv">
            <caption className="visually-hidden">Tồn kho theo SKU, sắp xếp theo cột đã chọn</caption>
            <thead>
              <tr>
                {th('sku', 'Sản phẩm', false)}
                {th('onHand', 'Tồn')}
                {th('value', 'Giá trị')}
                {th('avgDaily', 'Bán/ngày')}
                {th('doh', 'DOH')}
                {th('turnover', 'Vòng quay')}
                {th('avgAge', 'Tuổi tồn')}
                {th('safetyStock', 'Tồn AT')}
                <th>Phân loại</th>
                {th('status', 'Trạng thái', false)}
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <Row key={m.product.sku} m={m} onOpen={open} />
              ))}
            </tbody>
          </table>
          {rows.length === 0 ? (
            <div className="empty">
              Không có SKU khớp bộ lọc.{' '}
              <button className="link-btn" onClick={() => navigate('inventory', {}, { replace: true })}>
                Xóa bộ lọc
              </button>
            </div>
          ) : null}
        </div>
      </Card>

      {sel ? <Detail m={sel} txns={txns.filter((t) => t.sku === sel.product.sku)} onClose={close} /> : null}
      {adding ? <AddProduct onClose={() => setAdding(false)} /> : null}
    </>
  )
}

function Detail({ m, txns, onClose }: { m: SkuMetrics; txns: Txn[]; onClose: () => void }) {
  const p = m.product
  const series = useMemo(() => dailyBalance(txns, 90).map((d) => ({ ...d, label: d.date.slice(5).split('-').reverse().join('/') })), [txns])
  return (
    <Sheet label={`Chi tiết ${p.name}`} onClose={onClose}>
      <header className="sheet-head">
        <div>
          <p className="kicker" translate="no">
            {p.sku} · {p.category}
          </p>
          <h2 className="h-section" style={{ fontSize: 26, margin: '8px 0' }}>
            {p.name}
          </h2>
          <div className="badges">
            <ClassBadge c={m.class} />
            <StatusBadge s={m.status} />
            <span className={`abc ${m.abc}`} title={`Nhóm ABC: ${m.abc}`}>{m.abc}</span>
            <span className="muted small">NCC: {p.supplier}</span>
            <span className="muted small" translate="no">
              Mã vạch: {barcodeOf(p)}
            </span>
          </div>
        </div>
        <button className="btn sm icon" onClick={onClose} aria-label="Đóng chi tiết">
          <X size={16} aria-hidden="true" />
        </button>
      </header>

      <dl className="kv" style={{ margin: '22px 0' }}>
        {(
          [
            ['Tồn hiện tại', `${fmtInt(m.onHand)} ${p.unit}`],
            ['Giá trị tồn', `${fmtMoney(m.value)}₫`],
            ['Bán TB / ngày', fmtNum(m.avgDaily)],
            ['DOH', fmtDays(m.doh)],
            ['Vòng quay / năm', `${fmtNum(m.turnover)}x`],
            ['Tuổi tồn TB / cũ nhất', `${fmtNum(m.avgAge, 0)} / ${m.oldestAge}d`],
            ['Tồn an toàn', fmtInt(m.safetyStock)],
            ['Điểm đặt lại (ROP)', fmtInt(m.reorderPoint)],
            ['Đề xuất đặt', m.suggestOrder ? `${fmtInt(m.suggestOrder)} ${p.unit}` : '—'],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <Card title="Recommendations">
        <ul className="bullets">
          {m.recommendations.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
        <div className="toolbar" style={{ margin: '16px 0 0' }}>
          <a className="btn sm primary" href={href('transactions', { sku: p.sku })}>
            Ghi nhận nhập/xuất
          </a>
        </div>
      </Card>

      {m.alerts.length > 0 ? (
        <ul className="list" style={{ margin: '16px 0', padding: 0, listStyle: 'none' }}>
          {m.alerts.map((a, i) => (
            <li key={i} className={`alert-item ${a.level} compact`}>
              <span className="bar" aria-hidden="true" />
              <div>
                <div className="t">
                  <b>{a.title}</b>
                </div>
                <div className="muted small">{a.detail}</div>
                <div className="act small">{a.action}</div>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <Card title="Stock level, last 90 days" sub="Against safety stock and reorder point">
        <div role="img" aria-label={`Biểu đồ tồn cuối ngày 90 ngày gần nhất. Hiện tại ${fmtInt(m.onHand)} ${p.unit}, tồn an toàn ${fmtInt(m.safetyStock)}, điểm đặt lại ${fmtInt(m.reorderPoint)}.`} style={{ height: 220 }}>
          <Suspense fallback={<div className="skeleton" style={{ height: 220 }} />}>
            <StockChart data={series} safety={m.safetyStock} reorder={m.reorderPoint} unit={p.unit} />
          </Suspense>
        </div>
      </Card>

      <div style={{ height: 16 }} />
      <Card title="Batches on hand (FIFO)" sub={`Shelf life ${p.shelfLife} days · Lead time ${p.leadTime}±${p.leadTimeStd} days`}>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Lô hàng đang tồn">
          <table style={{ minWidth: 480 }}>
            <thead>
              <tr>
                <th>Ngày nhập</th>
                <th className="num">SL</th>
                <th className="num">Tuổi</th>
                <th>Hết hạn</th>
                <th className="num">Còn lại</th>
              </tr>
            </thead>
            <tbody>
              {m.batches.map((b, i) => (
                <tr key={i}>
                  <td>{fmtDate(b.receivedOn)}</td>
                  <td className="num">{fmtInt(b.qty)}</td>
                  <td className="num">{b.age}d</td>
                  <td>{fmtDate(b.expiry)}</td>
                  <td className="num" style={{ color: b.daysToExpiry <= 0 ? 'var(--crit)' : b.lifeLeftPct < 0.3 ? 'var(--warn-text)' : undefined }}>
                    {b.daysToExpiry}d ({fmtNum(b.lifeLeftPct * 100, 0)}%)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {m.batches.length === 0 ? <div className="empty">Hết hàng. Tạo phiếu nhập để bổ sung.</div> : null}
        </div>
      </Card>
    </Sheet>
  )
}

function AddProduct({ onClose }: { onClose: () => void }) {
  const { products, cats, addProduct } = useStore()
  const toast = useToast()
  const [err, setErr] = useState<{ id: string; msg: string } | null>(null)

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const g = (k: string) => String(f.get(k) ?? '').trim()
    const n = (k: string) => Number(g(k))
    const sku = g('sku').toUpperCase()
    const barcode = g('barcode')
    if (products.some((p) => p.sku === sku)) return setErr({ id: 'f-sku', msg: `Mã ${sku} đã tồn tại. Nhập mã khác.` })
    if (barcode && !isValidEan13(barcode)) return setErr({ id: 'f-barcode', msg: 'Mã vạch phải là EAN-13 hợp lệ (13 chữ số, đúng số kiểm tra). Để trống để hệ thống tự tạo.' })
    if (barcode && products.some((p) => barcodeOf(p) === barcode)) return setErr({ id: 'f-barcode', msg: `Mã vạch ${barcode} đã gán cho SKU khác.` })
    for (const [k, label] of [['cost', 'Giá vốn'], ['shelfLife', 'Hạn dùng'], ['leadTime', 'Lead time'], ['packSize', 'Quy cách đặt']] as const)
      if (!(n(k) > 0)) return setErr({ id: `f-${k}`, msg: `${label} phải lớn hơn 0.` })
    const p: Product = {
      sku,
      name: g('name'),
      category: g('category'),
      unit: g('unit') || 'thùng',
      cost: n('cost'),
      shelfLife: n('shelfLife'),
      leadTime: n('leadTime'),
      leadTimeStd: n('leadTimeStd') || 0,
      packSize: n('packSize'),
      supplier: g('supplier') || '—',
      ...(barcode ? { barcode } : {}),
    }
    addProduct(p)
    toast(`Đã thêm SKU ${sku}. Tạo phiếu nhập để bắt đầu theo dõi tồn.`)
    onClose()
  }

  return (
    <Sheet label="Add new SKU" variant="center" onClose={onClose}>
      <form onSubmit={submit} className="sheet-form">
        <header className="sheet-head">
          <h2 className="h-section" lang="en" style={{ fontSize: 24 }}>
            Add new SKU
          </h2>
          <button type="button" className="btn sm icon" onClick={onClose} aria-label="Đóng">
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="form-grid two">
          <Field err={err} id="sku" label="Mã SKU" required placeholder="VD: DU-007…" spellCheck={false} autoFocus />
          <Field err={err} id="name" label="Tên sản phẩm" required placeholder="VD: Nước cam 330ml (24 lon)…" />
          <div className="field">
            <label htmlFor="f-category">Nhóm hàng</label>
            <input id="f-category" name="category" className="input" list="cats" required autoComplete="off" placeholder="Chọn hoặc nhập nhóm mới…" />
            <datalist id="cats">
              {cats.map((c) => (
                <option key={c.name} value={c.name} />
              ))}
            </datalist>
          </div>
          <Field err={err} id="unit" label="Đơn vị tính" defaultValue="thùng" />
          <Field err={err} id="cost" label="Giá vốn / đơn vị (₫)" type="number" inputMode="numeric" min={1} required placeholder="VD: 185000…" />
          <Field err={err} id="packSize" label="Quy cách đặt (bội số)" type="number" inputMode="numeric" min={1} defaultValue={10} required />
          <Field err={err} id="shelfLife" label="Hạn dùng (ngày)" type="number" inputMode="numeric" min={1} defaultValue={365} required />
          <Field err={err} id="leadTime" label="Lead time (ngày)" type="number" inputMode="numeric" min={1} defaultValue={7} required />
          <Field err={err} id="leadTimeStd" label="Độ lệch lead time (ngày)" type="number" inputMode="decimal" min={0} step="0.5" defaultValue={1} />
          <Field err={err} id="supplier" label="Nhà cung cấp" placeholder="Tên nhà cung cấp…" />
          <Field err={err} id="barcode" label="Mã vạch EAN-13 (tuỳ chọn)" inputMode="numeric" spellCheck={false} placeholder="Quét mã trên bao bì… hoặc để trống" onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
        </div>
        {err ? (
          <p id="f-err" role="alert" className="form-error">
            {err.msg}
          </p>
        ) : null}
        <div className="toolbar" style={{ margin: '18px 0 0', justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>
            Hủy
          </button>
          <button type="submit" className="btn primary">
            Thêm SKU
          </button>
        </div>
      </form>
    </Sheet>
  )
}

function Field({ id, label, err, ...rest }: { id: string; label: string; err: { id: string; msg: string } | null } & React.InputHTMLAttributes<HTMLInputElement>) {
  const bad = err?.id === `f-${id}`
  return (
    <div className="field">
      <label htmlFor={`f-${id}`}>{label}</label>
      <input id={`f-${id}`} name={id} className="input" autoComplete="off" aria-invalid={bad || undefined} aria-describedby={bad ? 'f-err' : undefined} {...rest} />
    </div>
  )
}

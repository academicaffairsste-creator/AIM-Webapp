import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, BadgePercent, Download, Eye, FileText, PackageMinus, PackagePlus, Search, Truck, Upload, Wallet } from 'lucide-react'
import { pctChange, StatCard } from '../components/StatCard'
import { Card, downloadCSV } from '../components/ui'
import { useToast } from '../components/feedback'
import { DownloadButtons, InboundDialog, nameOf, OutboundDialog, SlipViewer } from '../components/SlipDialogs'
import { buildSlips, type Slip } from '../core/slips'
import { addDays, fmtDate, fmtInt, fmtMoney, fmtNum, iso, today } from '../core/format'
import { discountSummary, purchaseLines } from '../core/discount'
import { useStore } from '../state/store'
import { useAuth } from '../state/auth'
import { useRoute } from '../state/router'
import type { TxnType } from '../core/types'

export default function Transactions({ presetSku }: { presetSku?: string }) {
  const { products, txns, shipments, addTxns } = useStore()
  const { user, can } = useAuth()
  const toast = useToast()
  const canIn = can('txn:in')
  const canOut = can('txn:out')
  const seeDisc = can('see:discount')
  const purchasing = user?.role === 'purchasing'

  // #/transactions?new=IN|OUT mở sẵn pop-up tạo phiếu (link tắt / bookmark)
  const { params } = useRoute()
  const [open, setOpen] = useState<null | 'IN' | 'OUT'>(() =>
    params.new === 'IN' && canIn ? 'IN' : params.new === 'OUT' && canOut ? 'OUT' : null,
  )
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [fType, setFType] = useState<'' | TxnType>(purchasing ? 'IN' : '')
  // Lịch sử phiếu: tìm theo số phiếu / đối tác / người lập; lọc loại; mở lại để tải PDF/Word
  const [q, setQ] = useState('')
  const dq = useDeferredValue(q)
  const [hType, setHType] = useState<'' | TxnType>('')
  const [limit, setLimit] = useState(15)
  const [viewing, setViewing] = useState<Slip | null>(null)
  const [fSku, setFSku] = useState('')
  const file = useRef<HTMLInputElement>(null)

  // Chỉ số 30 ngày gần nhất so với 30 ngày trước đó
  const kpi = useMemo(() => {
    const now = today()
    const a = iso(addDays(now, -29))
    const b = iso(addDays(now, -59))
    const z = { in: 0, out: 0, slips: 0, inSlips: 0 }
    const cur = { ...z }
    const prev = { ...z }
    const spark = { in: Array<number>(8).fill(0), out: Array<number>(8).fill(0) }
    const nowIso = iso(now)
    for (const t of txns) {
      const bucket = t.date >= a ? cur : t.date >= b ? prev : null
      if (bucket) {
        bucket.slips++
        if (t.type === 'IN') {
          bucket.in += t.qty
          bucket.inSlips++
        } else bucket.out += t.qty
      }
      const ago = Math.floor((Date.parse(nowIso) - Date.parse(t.date)) / 86400000 / 7)
      if (ago >= 0 && ago < 8) spark[t.type === 'IN' ? 'in' : 'out'][7 - ago] += t.qty
    }
    const dCur = discountSummary(purchaseLines(txns, a, nowIso))
    const dPrev = discountSummary(purchaseLines(txns, b, iso(addDays(now, -30))))
    return { cur, prev, spark, dCur, dPrev }
  }, [txns])
  const transit = shipments.filter((s) => s.status === 'transit').length
  const pmap = useMemo(() => new Map(products.map((p) => [p.sku, p])), [products])

  // Phiếu đã ghi: gom dòng cùng số chứng từ; chỉ hiện loại phiếu tài khoản được tạo
  // (Thủ kho: phiếu xuất · Thu mua: phiếu nhập – có chiết khấu · Admin: cả hai)
  const allSlips = useMemo(() => buildSlips(txns, products).filter((x) => (x.type === 'IN' ? canIn : canOut)), [txns, products, canIn, canOut])
  const slips = useMemo(() => {
    const s = dq.trim().toLowerCase()
    return allSlips.filter((x) => (!hType || x.type === hType) && (!s || `${x.ref} ${x.partner ?? ''} ${x.supplier ?? ''} ${nameOf(x.by)}`.toLowerCase().includes(s)))
  }, [allSlips, dq, hType])

  const onImport = async (f: File | undefined) => {
    if (!f) return
    const text = (await f.text()).replace(/^﻿/, '')
    const lines = text.split(/\r?\n/).filter(Boolean)
    const rows: { sku: string; date: string; type: TxnType; qty: number; ref?: string }[] = []
    let bad = 0
    for (const [i, line] of lines.entries()) {
      const c = line.split(/[,;\t]/).map((x) => x.replace(/^"|"$/g, '').trim())
      if (i === 0 && /sku/i.test(c[0])) continue
      const t = c[2]?.toUpperCase()
      const typ: TxnType | null = t === 'IN' || t === 'NHAP' || t === 'NHẬP' ? 'IN' : t === 'OUT' || t === 'XUAT' || t === 'XUẤT' ? 'OUT' : null
      const q = Number(c[3])
      if (!pmap.has(c[0]) || !/^\d{4}-\d{2}-\d{2}$/.test(c[1]) || !typ || !(q > 0) || (typ === 'IN' ? !canIn : !canOut)) {
        bad++
        continue
      }
      rows.push({ sku: c[0], date: c[1], type: typ, qty: q, ref: c[4] })
    }
    if (rows.length) addTxns(rows)
    if (rows.length) toast(`Đã import ${rows.length} dòng.`)
    setMsg({ ok: rows.length > 0, text: `Import ${rows.length} dòng${bad ? `, bỏ qua ${bad} dòng lỗi` : ''}. Định dạng: sku,yyyy-mm-dd,IN|OUT,số lượng,chứng từ` })
    if (file.current) file.current.value = ''
  }

  const exportCSV = () =>
    downloadCSV(
      'phieu-xuat-nhap.csv',
      seeDisc
        ? [
            ['sku', 'date', 'type', 'qty', 'ref', 'partner', 'supplier', 'list_price', 'discount_pct'],
            ...txns.map((t) => [t.sku, t.date, t.type, t.qty, t.ref ?? '', t.partner ?? '', t.supplier ?? '', t.listPrice ?? '', t.discountPct != null ? +(t.discountPct * 100).toFixed(1) : '']),
          ]
        : [['sku', 'date', 'type', 'qty', 'ref', 'partner'], ...txns.map((t) => [t.sku, t.date, t.type, t.qty, t.ref ?? '', t.partner ?? ''])],
    )

  const list = useMemo(
    () =>
      [...txns]
        .reverse()
        .filter((t) => (!fType || t.type === fType) && (!fSku || t.sku === fSku))
        .slice(0, 120),
    [txns, fType, fSku],
  )

  return (
    <>
      <h1 className="h-page" lang="en">
        {purchasing ? 'Purchase receipts' : canIn ? 'Stock movements' : 'Goods issue'}
      </h1>
      <p className="lead" lang="en" style={{ marginBottom: 26 }}>
        {purchasing
          ? 'Record a whole purchase order at once – supplier, list prices and discounts for every line.'
          : canIn
            ? 'Create goods receipts and goods issues with many products per slip – totals are calculated automatically and every slip can be downloaded as PDF or Word.'
            : 'Issue a customer order in one slip – pick products from stock, the value is calculated automatically.'}
      </p>

      <div className="stat-row">
        <StatCard icon={ArrowDownToLine} tone="sea" label="Nhập 30 ngày" value={`${fmtInt(kpi.cur.in)} đv`} delta={pctChange(kpi.cur.in, kpi.prev.in)} spark={kpi.spark.in} />
        {purchasing ? (
          <>
            <StatCard icon={Wallet} tone="amber" label="Giá trị mua (sau CK)" value={`${fmtMoney(kpi.dCur.net)}₫`} delta={pctChange(kpi.dCur.net, kpi.dPrev.net)} />
            <StatCard icon={BadgePercent} tone="ok" label="Chiết khấu nhận được" value={`${fmtMoney(kpi.dCur.discount)}₫`} delta={pctChange(kpi.dCur.discount, kpi.dPrev.discount)} hint={`Tỉ lệ TB ${fmtNum(kpi.dCur.rate * 100, 2)}%`} />
            <StatCard icon={FileText} tone="warn" label="Dòng nhập 30 ngày" value={fmtInt(kpi.cur.inSlips)} delta={pctChange(kpi.cur.inSlips, kpi.prev.inSlips)} />
          </>
        ) : (
          <>
            <StatCard icon={ArrowUpFromLine} tone="amber" label="Xuất 30 ngày" value={`${fmtInt(kpi.cur.out)} đv`} delta={pctChange(kpi.cur.out, kpi.prev.out)} spark={kpi.spark.out} />
            <StatCard icon={FileText} tone="ok" label="Dòng phát sinh 30 ngày" value={fmtInt(kpi.cur.slips)} delta={pctChange(kpi.cur.slips, kpi.prev.slips)} />
            <StatCard icon={Truck} tone="warn" label="Chuyến đang chạy" value={fmtInt(transit)} hint="Hàng đang trên đường về/đi" />
          </>
        )}
      </div>

      <Card title="Create a slip" sub="Opens a form for many products at once – the slip number is generated automatically">
        <div className="slip-launch">
          {canIn ? (
            <button type="button" className="launch in" onClick={() => setOpen('IN')}>
              <span className="launch-ico" aria-hidden="true">
                <PackagePlus size={22} />
              </span>
              <span>
                <b>Tạo phiếu nhập kho</b>
                <small>Team thu mua · 1 nhà cung cấp · nhiều sản phẩm · giá & chiết khấu từng dòng · tự tính tổng</small>
              </span>
            </button>
          ) : null}
          {canOut ? (
            <button type="button" className="launch out" onClick={() => setOpen('OUT')}>
              <span className="launch-ico" aria-hidden="true">
                <PackageMinus size={22} />
              </span>
              <span>
                <b>Tạo phiếu xuất kho</b>
                <small>Thủ kho / team kho · chọn sản phẩm từ tồn kho · tự tính giá trị · chặn xuất vượt tồn</small>
              </span>
            </button>
          ) : null}
        </div>
        {msg && (
          <p style={{ marginTop: 14, color: msg.ok ? 'var(--ok-text)' : 'var(--crit)' }} role={msg.ok ? 'status' : 'alert'}>
            {msg.text}
          </p>
        )}
        <div className="toolbar" style={{ marginTop: 16, marginBottom: 0 }}>
          {can('txn:import') ? (
            <>
              <input ref={file} type="file" accept=".csv,text/csv" hidden onChange={(e) => onImport(e.target.files?.[0])} />
              <button className="btn sm" onClick={() => file.current?.click()}>
                <Upload size={14} aria-hidden="true" /> Import CSV
              </button>
            </>
          ) : null}
          <button className="btn sm" onClick={exportCSV}>
            <Download size={14} aria-hidden="true" /> Xuất CSV ({fmtInt(txns.length)} dòng)
          </button>
        </div>
      </Card>

      <div style={{ height: 18 }} />
      <Card title="Slip history" sub="Reopen any slip to download it as PDF or Word for printing and signing">
        <div className="toolbar">
          <div className="search-box">
            <Search size={15} aria-hidden="true" />
            <input
              className="input"
              type="search"
              name="slip-q"
              aria-label="Tìm phiếu"
              placeholder="Số phiếu, nơi nhận, nhà cung cấp…"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setLimit(15)
              }}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          {canIn && canOut ? (
            <div className="seg">
              {([['', 'Tất cả'], ['IN', 'Nhập'], ['OUT', 'Xuất']] as const).map(([v, l]) => (
                <button
                  key={v}
                  className={hType === v ? 'on' : ''}
                  aria-pressed={hType === v}
                  onClick={() => {
                    setHType(v)
                    setLimit(15)
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          ) : null}
          <span className="muted small">{fmtInt(slips.length)} phiếu</span>
        </div>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Lịch sử phiếu nhập xuất">
          <table className="slip-hist" style={{ minWidth: 900 }}>
            <caption className="visually-hidden">Lịch sử phiếu nhập / xuất kho</caption>
            <thead>
              <tr>
                <th>Số phiếu</th>
                <th>Loại</th>
                <th>Ngày</th>
                <th>Nơi nhận / Nhà cung cấp</th>
                <th className="num">Số dòng</th>
                <th className="num">Tổng SL</th>
                <th className="num">Tổng giá trị</th>
                <th>Người lập</th>
                <th>PDF / Word</th>
              </tr>
            </thead>
            <tbody>
              {slips.slice(0, limit).map((x) => (
                <tr key={`${x.type}${x.ref}`}>
                  <td>
                    <button type="button" className="link-btn ref-open" onClick={() => setViewing(x)} translate="no" aria-label={`Xem phiếu ${x.ref}`}>
                      <Eye size={14} aria-hidden="true" /> {x.ref}
                    </button>
                  </td>
                  <td>
                    <span className={`badge ${x.type === 'IN' ? 'info' : 'SLOW'}`}>{x.type === 'IN' ? 'Nhập' : 'Xuất'}</span>
                  </td>
                  <td>{fmtDate(x.date)}</td>
                  <td className="muted">{(x.type === 'IN' ? x.supplier : x.partner) || '—'}</td>
                  <td className="num">{x.lines.length}</td>
                  <td className="num">{fmtInt(x.totalQty)}</td>
                  <td className="num">{fmtInt(Math.round(x.total))} ₫</td>
                  <td className="muted">{nameOf(x.by) || '—'}</td>
                  <td>
                    <div className="row-actions">
                      <DownloadButtons slip={x} size="sm" compact />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!slips.length ? <div className="empty">{q ? `Không có phiếu khớp “${q}”.` : 'Chưa có phiếu. Tạo phiếu ở trên.'}</div> : null}
        </div>
        {slips.length > limit ? (
          <div className="toolbar" style={{ justifyContent: 'center', marginTop: 12, marginBottom: 0 }}>
            <button type="button" className="btn sm" onClick={() => setLimit((l) => l + 15)}>
              Xem thêm 15 phiếu (còn {fmtInt(slips.length - limit)})
            </button>
          </div>
        ) : null}
      </Card>

      <div style={{ height: 18 }} />
      <Card title="Recent movements" sub="Showing the latest 120 lines">
        <div className="toolbar">
          <div className="seg">
            {([['', 'Tất cả'], ['IN', 'Nhập'], ['OUT', 'Xuất']] as const).map(([v, l]) => (
              <button key={v} className={fType === v ? 'on' : ''} onClick={() => setFType(v)}>
                {l}
              </button>
            ))}
          </div>
          <select className="input" aria-label="Lọc theo SKU" name="fsku" value={fSku} onChange={(e) => setFSku(e.target.value)}>
            <option value="">Mọi SKU</option>
            {products.map((p) => (
              <option key={p.sku} value={p.sku}>
                {p.sku} – {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Bảng phát sinh gần đây">
          <table style={{ minWidth: seeDisc ? 860 : 640 }}>
            <caption className="visually-hidden">Phát sinh nhập xuất gần đây</caption>
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Chứng từ</th>
                <th>Sản phẩm</th>
                <th>Loại</th>
                <th className="num">Số lượng</th>
                {seeDisc ? (
                  <>
                    <th>Nhà cung cấp</th>
                    <th className="num">CK</th>
                    <th className="num">Phải trả</th>
                  </>
                ) : (
                  <th>Nơi nhận</th>
                )}
              </tr>
            </thead>
            <tbody>
              {list.map((t) => (
                <tr key={t.id}>
                  <td>{fmtDate(t.date)}</td>
                  <td className="muted">{t.ref ?? t.id}</td>
                  <td>
                    {pmap.get(t.sku)?.name} <span className="sku">{t.sku}</span>
                  </td>
                  <td>
                    <span className={`badge ${t.type === 'IN' ? 'info' : 'SLOW'}`}>{t.type === 'IN' ? 'Nhập' : 'Xuất'}</span>
                  </td>
                  <td className="num">
                    {t.type === 'IN' ? '+' : '−'}
                    {fmtInt(t.qty)} {pmap.get(t.sku)?.unit}
                  </td>
                  {seeDisc ? (
                    <>
                      <td className="muted">{t.supplier ?? (t.partner ? `→ ${t.partner}` : '')}</td>
                      <td className="num">{t.discountPct != null ? `${fmtNum(t.discountPct * 100, 1)}%` : ''}</td>
                      <td className="num">{t.listPrice ? `${fmtMoney(t.qty * t.listPrice * (1 - (t.discountPct ?? 0)))}₫` : ''}</td>
                    </>
                  ) : (
                    <td className="muted">{t.partner ?? ''}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length ? <div className="empty">Chưa có phát sinh. Tạo phiếu ở trên{can('txn:import') ? ' hoặc import CSV' : ''}.</div> : null}
        </div>
      </Card>

      {open === 'IN' ? <InboundDialog presetSku={presetSku} onClose={() => setOpen(null)} /> : null}
      {open === 'OUT' ? <OutboundDialog presetSku={presetSku} onClose={() => setOpen(null)} /> : null}
      {viewing ? <SlipViewer slip={viewing} onClose={() => setViewing(null)} /> : null}
    </>
  )
}

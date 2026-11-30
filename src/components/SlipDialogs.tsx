/**
 * Pop-up tạo phiếu NHIỀU SẢN PHẨM (chỉ trang Transactions import – trang lazy):
 *  - InboundDialog  (PHIẾU NHẬP – team Thu mua + Admin): 1 nhà cung cấp, nhiều SP, giá niêm yết + % chiết khấu từng dòng
 *  - OutboundDialog (PHIẾU XUẤT – Thủ kho/team kho + Admin): chọn SP từ tồn kho, nhập số lượng, giá trị theo giá vốn
 *  - SlipViewer: xem lại phiếu đã ghi + tải PDF / Word (theo mẫu design/template) để in, ký tên
 * Số phiếu tự sinh (PN-/PX-yymmdd-nnn), không sửa tay. Tính năng quét mã vạch tạm bỏ (2026-11-26).
 */
import { useMemo, useState } from 'react'
import { CheckCircle2, FileDown, FileText, Minus, PackageMinus, PackagePlus, Plus, Trash2, X } from 'lucide-react'
import { Sheet, useToast } from './feedback'
import { discountFor, listPriceOf, SUPPLIERS } from '../core/seed'
import { fmtDate, fmtInt, fmtMoney, fmtNum, iso, parseISO, today } from '../core/format'
import { makeSlip, newSlipNo, slipLine, SLIP_TITLE, type Slip } from '../core/slips'
import { moneyInWords } from '../core/numwords'
import type { Product, Txn } from '../core/types'
import { useStore } from '../state/store'
import { ACCOUNTS, useAuth } from '../state/auth'

const SUPPLIER_NAMES = SUPPLIERS.map((s) => s.name).toSorted((a, b) => a.localeCompare(b, 'vi'))
const vnd = (v: number) => `${fmtInt(Math.round(v))} ₫`

/** Tên hiển thị của tài khoản lập phiếu */
export const nameOf = (username?: string) => ACCOUNTS.find((a) => a.username === username)?.name ?? username ?? ''

/* ============================ Tải PDF / Word ============================ */
function DownloadButtons({ slip, size = '', compact = false }: { slip: Slip; size?: '' | 'sm'; compact?: boolean }) {
  const toast = useToast()
  const [busy, setBusy] = useState<'' | 'pdf' | 'docx'>('')
  const get = async (f: 'pdf' | 'docx') => {
    setBusy(f)
    try {
      const { downloadSlip } = await import('../export/slipDoc')
      await downloadSlip({ slip, byName: nameOf(slip.by) }, f)
      toast(`Đã tải ${slip.ref}.${f}`)
    } catch {
      toast('Không tạo được file. Thử lại.')
    } finally {
      setBusy('')
    }
  }
  return (
    <>
      <button type="button" className={`btn ${size}`} onClick={() => get('pdf')} disabled={!!busy} aria-label={`Tải ${slip.ref} dạng PDF`} title="Tải PDF">
        <FileDown size={15} aria-hidden="true" /> {compact ? (busy === 'pdf' ? '…' : null) : busy === 'pdf' ? 'Đang tạo…' : 'PDF'}
      </button>
      <button type="button" className={`btn ${size}`} onClick={() => get('docx')} disabled={!!busy} aria-label={`Tải ${slip.ref} dạng Word`} title="Tải Word">
        <FileText size={15} aria-hidden="true" /> {compact ? (busy === 'docx' ? '…' : null) : busy === 'docx' ? 'Đang tạo…' : 'Word'}
      </button>
    </>
  )
}
export { DownloadButtons }

/* ============================ Chọn sản phẩm ============================ */
function ProductPicker({ products, stock, onAdd, hint }: { products: Product[]; stock?: Map<string, number>; onAdd: (sku: string, qty: number) => void; hint: string }) {
  const [sku, setSku] = useState('')
  const [qty, setQty] = useState('')
  const [err, setErr] = useState('')
  const groups = useMemo(() => {
    const m = new Map<string, Product[]>()
    for (const p of products) m.set(p.category, [...(m.get(p.category) ?? []), p])
    return [...m.entries()]
  }, [products])
  const unit = products.find((p) => p.sku === sku)?.unit

  const add = () => {
    const n = Number(qty)
    if (!sku) return setErr('Chọn sản phẩm.')
    if (!(n > 0)) return setErr('Nhập số lượng lớn hơn 0.')
    onAdd(sku, n)
    setErr('')
    setSku('')
    setQty('')
  }

  return (
    <div className="pick-box">
      <div className="pick-row">
        <div className="field grow">
          <label htmlFor="pick-sku">Sản phẩm</label>
          <select id="pick-sku" className="input" value={sku} onChange={(e) => setSku(e.target.value)}>
            <option value="">— Chọn sản phẩm ({products.length}) —</option>
            {groups.map(([cat, list]) => (
              <optgroup key={cat} label={cat}>
                {list.map((p) => (
                  <option key={p.sku} value={p.sku}>
                    {p.sku} · {p.name}
                    {stock ? ` — tồn ${fmtInt(stock.get(p.sku) ?? 0)} ${p.unit}` : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pick-qty">Số lượng{unit ? ` (${unit})` : ''}</label>
          <input
            id="pick-qty"
            className="input pick-qty"
            type="number"
            inputMode="numeric"
            min={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
          />
        </div>
        <button type="button" className="btn primary pick-add" onClick={add}>
          <Plus size={15} aria-hidden="true" /> Thêm vào phiếu
        </button>
      </div>
      <p className={`pick-msg${err ? ' bad' : ''}`} role={err ? 'alert' : undefined}>
        {err || hint}
      </p>
    </div>
  )
}

/* ============================ Dùng chung ============================ */
interface Line {
  sku: string
  qty: string
  price: string // '' = giá niêm yết mặc định
  disc: string // '' = chiết khấu gợi ý theo chính sách NCC
}

/** Thêm SP vào phiếu: đã có → cộng số lượng, chưa có → thêm dòng mới ở cuối */
function addTo(lines: Line[], sku: string, qty: number): Line[] {
  const i = lines.findIndex((l) => l.sku === sku)
  if (i < 0) return [...lines, { sku, qty: String(qty), price: '', disc: '' }]
  const next = [...lines]
  next[i] = { ...next[i], qty: String((Number(next[i].qty) || 0) + qty) }
  return next
}

function QtyInput({ value, onChange, label, invalid }: { value: string; onChange: (v: string) => void; label: string; invalid?: boolean }) {
  const n = Number(value) || 0
  return (
    <div className="qty">
      <button type="button" className="qty-btn" aria-label={`Giảm ${label}`} onClick={() => onChange(String(Math.max(0, n - 1)))}>
        <Minus size={13} aria-hidden="true" />
      </button>
      <input className="input qty-input" type="number" inputMode="numeric" min={0} aria-label={label} aria-invalid={invalid || undefined} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="qty-btn" aria-label={`Tăng ${label}`} onClick={() => onChange(String(n + 1))}>
        <Plus size={13} aria-hidden="true" />
      </button>
    </div>
  )
}

function DialogHead({ icon: Icon, title, sub, onClose }: { icon: typeof PackagePlus; title: string; sub: string; onClose: () => void }) {
  return (
    <header className="sheet-head slip-head">
      <div className="slip-title">
        <span className="slip-ico" aria-hidden="true">
          <Icon size={20} />
        </span>
        <div>
          <h2 className="h-section" lang="en" style={{ fontSize: 24 }}>
            {title}
          </h2>
          <p className="muted small" lang="en">
            {sub}
          </p>
        </div>
      </div>
      <button type="button" className="btn sm icon" onClick={onClose} aria-label="Đóng">
        <X size={16} aria-hidden="true" />
      </button>
    </header>
  )
}

/** Mã phiếu tự sinh – chỉ hiển thị */
function DocNo({ value, label }: { value: string; label: string }) {
  return (
    <div className="field">
      <span className="lbl">{label}</span>
      <output className="input doc-no" aria-label={`${label}: ${value}`}>
        {value}
      </output>
    </div>
  )
}

/** Màn hình sau khi ghi phiếu: tải PDF / Word ngay để in và ký */
function Saved({ slip, onNew, onClose }: { slip: Slip; onNew: () => void; onClose: () => void }) {
  return (
    <div className="slip-saved" role="status">
      <CheckCircle2 size={40} aria-hidden="true" />
      <h3>
        Đã ghi {SLIP_TITLE[slip.type].toLowerCase()} <b translate="no">{slip.ref}</b>
      </h3>
      <p className="muted">
        {slip.lines.length} sản phẩm · {fmtInt(slip.totalQty)} đơn vị · {slip.type === 'IN' ? 'phải trả' : 'giá trị'} {vnd(slip.total)}
      </p>
      <p className="muted small">Tải phiếu để in và lấy chữ ký (người lập, thủ kho, {slip.type === 'IN' ? 'người giao hàng' : 'người nhận hàng'}).</p>
      <div className="slip-actions center">
        <DownloadButtons slip={slip} />
        <button type="button" className="btn" onClick={onNew}>
          <Plus size={15} aria-hidden="true" /> Tạo phiếu mới
        </button>
        <button type="button" className="btn primary" onClick={onClose}>
          Xong
        </button>
      </div>
    </div>
  )
}

const confirmDiscard = (n: number) => n === 0 || window.confirm(`Phiếu đang có ${n} dòng chưa ghi. Bỏ phiếu này?`)

/* ============================ PHIẾU NHẬP (Thu mua) ============================ */
export function InboundDialog({ presetSku, onClose }: { presetSku?: string; onClose: () => void }) {
  const { products, txns, addTxns } = useStore()
  const { user, can } = useAuth()
  const seeDisc = can('see:discount')
  const pmap = useMemo(() => new Map(products.map((p) => [p.sku, p])), [products])
  const preset = presetSku ? pmap.get(presetSku) : undefined

  const [supplier, setSupplier] = useState(preset && SUPPLIER_NAMES.includes(preset.supplier) ? preset.supplier : SUPPLIER_NAMES[0])
  const [onlySup, setOnlySup] = useState(true)
  const [date, setDate] = useState(iso(today()))
  const [lines, setLines] = useState<Line[]>([])
  const [err, setErr] = useState('')
  const [saved, setSaved] = useState<Slip | null>(null)
  const docNo = useMemo(() => newSlipNo('IN', txns), [txns])

  const choices = onlySup ? products.filter((p) => p.supplier === supplier) : products
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  const rows = lines.map((l) => {
    const p = pmap.get(l.sku)!
    const qty = Number(l.qty) || 0
    const price = l.price ? Number(l.price) : listPriceOf(p.cost)
    const suggested = discountFor(supplier, qty, parseISO(date), () => 0.5) * 100
    const disc = seeDisc ? (l.disc !== '' ? Number(l.disc) : suggested) : 0
    const gross = qty * price
    return { l, p, qty, price, suggested, disc, gross, net: gross * (1 - disc / 100) }
  })
  const tot = rows.reduce((a, r) => ({ qty: a.qty + r.qty, gross: a.gross + r.gross, net: a.net + r.net }), { qty: 0, gross: 0, net: 0 })

  const submit = () => {
    if (!rows.length) return setErr('Phiếu chưa có sản phẩm nào.')
    const bad = rows.find((r) => !(r.qty > 0))
    if (bad) return setErr(`Số lượng của ${bad.p.sku} phải lớn hơn 0.`)
    const bp = rows.find((r) => !(r.price > 0))
    if (bp) return setErr(`Đơn giá của ${bp.p.sku} phải lớn hơn 0.`)
    const bd = rows.find((r) => !(r.disc >= 0 && r.disc <= 50))
    if (bd) return setErr(`Chiết khấu của ${bd.p.sku} phải từ 0 đến 50%.`)
    const ref = docNo
    const discOf = (r: (typeof rows)[number]) => Math.round(r.disc * 10) / 1000
    addTxns(rows.map((r): Omit<Txn, 'id'> => ({ sku: r.p.sku, type: 'IN', qty: r.qty, date, ref, supplier, listPrice: r.price, discountPct: discOf(r), by: user?.username })))
    setSaved(makeSlip({ ref, type: 'IN', date, supplier, by: user?.username }, rows.map((r) => slipLine(r.p, r.qty, 'IN', r.price, discOf(r)))))
    setLines([])
    setErr('')
  }

  const close = () => (saved || confirmDiscard(lines.length)) && onClose()

  return (
    <Sheet label="Phiếu nhập kho" variant="center" wide onClose={onClose} guard={() => !!saved || confirmDiscard(lines.length)}>
      <DialogHead icon={PackagePlus} title="Goods receipt" sub="One supplier, many products – total calculated automatically" onClose={close} />
      {saved ? (
        <Saved slip={saved} onNew={() => setSaved(null)} onClose={onClose} />
      ) : (
        <>
          <div className="slip-meta">
            <DocNo label="Số phiếu nhập (tự động)" value={docNo} />
            <div className="field grow">
              <label htmlFor="in-sup">Nhà cung cấp</label>
              <select id="in-sup" className="input" value={supplier} onChange={(e) => setSupplier(e.target.value)}>
                {SUPPLIER_NAMES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="in-date">Ngày nhập</label>
              <input id="in-date" type="date" className="input" max={iso(today())} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
          <label className="check-inline">
            <input type="checkbox" checked={onlySup} onChange={(e) => setOnlySup(e.target.checked)} /> Chỉ hiện sản phẩm của nhà cung cấp này ({products.filter((p) => p.supplier === supplier).length})
          </label>

          <ProductPicker products={choices} onAdd={(sku, q) => setLines((ls) => addTo(ls, sku, q))} hint="Chọn sản phẩm và số lượng rồi bấm “Thêm vào phiếu”. Thêm lại cùng sản phẩm sẽ cộng dồn số lượng." />

          <div className="table-wrap slip-table" tabIndex={0} role="region" aria-label="Các dòng của phiếu nhập">
            <table style={{ minWidth: seeDisc ? 860 : 560 }}>
              <thead>
                <tr>
                  <th className="num">#</th>
                  <th>Sản phẩm</th>
                  <th className="num">Số lượng</th>
                  <th className="num">Giá niêm yết</th>
                  {seeDisc ? <th className="num">CK (%)</th> : null}
                  <th className="num">Thành tiền</th>
                  <th aria-label="Xoá dòng" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.p.sku}>
                    <td className="num muted">{i + 1}</td>
                    <td>
                      <b>{r.p.name}</b>
                      <div className="sku" translate="no">
                        {r.p.sku} · {r.p.unit}
                      </div>
                    </td>
                    <td className="num">
                      <QtyInput value={r.l.qty} onChange={(v) => set(i, { qty: v })} label={`số lượng ${r.p.sku}`} invalid={!(r.qty > 0)} />
                    </td>
                    <td className="num">
                      <input className="input num-input" type="number" inputMode="numeric" min={0} step={100} aria-label={`Giá niêm yết ${r.p.sku}`} value={r.l.price || String(r.price)} onChange={(e) => set(i, { price: e.target.value })} />
                    </td>
                    {seeDisc ? (
                      <td className="num">
                        <input className="input num-input sm" type="number" inputMode="decimal" min={0} max={50} step={0.1} aria-label={`Chiết khấu ${r.p.sku}`} placeholder={fmtNum(r.suggested, 1)} value={r.l.disc} onChange={(e) => set(i, { disc: e.target.value })} />
                      </td>
                    ) : null}
                    <td className="num">{fmtInt(Math.round(r.net))}</td>
                    <td>
                      <button type="button" className="btn sm icon" aria-label={`Xoá ${r.p.sku} khỏi phiếu`} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length ? <div className="empty">Chưa có sản phẩm. Chọn sản phẩm ở ô phía trên.</div> : null}
          </div>
          {seeDisc && rows.length ? <p className="muted small">Ô CK để trống = dùng mức gợi ý theo chính sách NCC (cơ bản + thưởng số lượng + khuyến mãi tháng).</p> : null}

          <footer className="slip-foot">
            <dl className="slip-sum">
              <div>
                <dt>Số dòng</dt>
                <dd>{rows.length}</dd>
              </div>
              <div>
                <dt>Tổng số lượng</dt>
                <dd>{fmtInt(tot.qty)}</dd>
              </div>
              <div>
                <dt>Tiền hàng (niêm yết)</dt>
                <dd>{fmtMoney(tot.gross)}₫</dd>
              </div>
              {seeDisc ? (
                <div>
                  <dt>Chiết khấu</dt>
                  <dd>−{fmtMoney(tot.gross - tot.net)}₫</dd>
                </div>
              ) : null}
              <div>
                <dt>Tổng giá trị phiếu</dt>
                <dd className="hl">{vnd(tot.net)}</dd>
              </div>
            </dl>
            {rows.length ? <p className="muted small slip-words">Bằng chữ: {moneyInWords(tot.net)}</p> : null}
            {err ? (
              <p role="alert" className="form-error">
                {err}
              </p>
            ) : null}
            <div className="slip-actions">
              <button type="button" className="btn" onClick={close}>
                Hủy
              </button>
              <button type="button" className="btn primary" onClick={submit} disabled={!rows.length}>
                <PackagePlus size={16} aria-hidden="true" /> Ghi phiếu nhập ({rows.length})
              </button>
            </div>
          </footer>
        </>
      )}
    </Sheet>
  )
}

/* ============================ PHIẾU XUẤT (Thủ kho / team kho) ============================ */
export function OutboundDialog({ presetSku, onClose }: { presetSku?: string; onClose: () => void }) {
  const { products, txns, metrics, addTxns } = useStore()
  const { user } = useAuth()
  const pmap = useMemo(() => new Map(products.map((p) => [p.sku, p])), [products])
  const stock = useMemo(() => new Map(metrics.map((m) => [m.product.sku, m.onHand])), [metrics])

  const [partner, setPartner] = useState('')
  const [date, setDate] = useState(iso(today()))
  const [lines, setLines] = useState<Line[]>(presetSku && (stock.get(presetSku) ?? 0) > 0 ? [{ sku: presetSku, qty: '1', price: '', disc: '' }] : [])
  const [err, setErr] = useState('')
  const [saved, setSaved] = useState<Slip | null>(null)
  const docNo = useMemo(() => newSlipNo('OUT', txns), [txns])

  // gợi ý nơi nhận từ các phiếu xuất trước
  const partners = useMemo(() => [...new Set(txns.filter((t) => t.type === 'OUT' && t.partner).map((t) => t.partner as string))].toSorted((a, b) => a.localeCompare(b, 'vi')), [txns])
  // chỉ chọn được sản phẩm còn tồn
  const choices = useMemo(() => products.filter((p) => (stock.get(p.sku) ?? 0) > 0), [products, stock])
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  const rows = lines.map((l) => {
    const p = pmap.get(l.sku)!
    const qty = Number(l.qty) || 0
    const onHand = stock.get(l.sku) ?? 0
    return { l, p, qty, onHand, over: qty > onHand, amount: qty * p.cost }
  })
  const totQty = rows.reduce((a, r) => a + r.qty, 0)
  const totVal = rows.reduce((a, r) => a + r.amount, 0)
  const overs = rows.filter((r) => r.over)

  const submit = () => {
    if (!partner.trim()) return setErr('Nhập nơi nhận hàng (khách hàng / cửa hàng).')
    if (!rows.length) return setErr('Phiếu chưa có sản phẩm nào.')
    const bad = rows.find((r) => !(r.qty > 0))
    if (bad) return setErr(`Số lượng của ${bad.p.sku} phải lớn hơn 0.`)
    if (overs.length) return setErr(`Xuất vượt tồn: ${overs.map((r) => `${r.p.sku} (còn ${fmtInt(r.onHand)})`).join(', ')}.`)
    const ref = docNo
    const to = partner.trim()
    addTxns(rows.map((r): Omit<Txn, 'id'> => ({ sku: r.p.sku, type: 'OUT', qty: r.qty, date, ref, partner: to, by: user?.username })))
    setSaved(makeSlip({ ref, type: 'OUT', date, partner: to, by: user?.username }, rows.map((r) => slipLine(r.p, r.qty, 'OUT'))))
    setLines([])
    setPartner('')
    setErr('')
  }

  const close = () => (saved || confirmDiscard(lines.length)) && onClose()

  return (
    <Sheet label="Phiếu xuất kho" variant="center" wide onClose={onClose} guard={() => !!saved || confirmDiscard(lines.length)}>
      <DialogHead icon={PackageMinus} title="Goods issue" sub="Pick products from stock – value calculated automatically at cost" onClose={close} />
      {saved ? (
        <Saved slip={saved} onNew={() => setSaved(null)} onClose={onClose} />
      ) : (
        <>
          <div className="slip-meta">
            <DocNo label="Số phiếu xuất (tự động)" value={docNo} />
            <div className="field grow">
              <label htmlFor="out-partner">Nơi nhận (khách hàng / cửa hàng)</label>
              <input id="out-partner" className="input" value={partner} onChange={(e) => setPartner(e.target.value)} autoComplete="off" placeholder="VD: Đại lý Minh Phát – Quận 7…" list="out-partners" />
              <datalist id="out-partners">
                {partners.map((x) => (
                  <option key={x} value={x} />
                ))}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="out-date">Ngày xuất</label>
              <input id="out-date" type="date" className="input" max={iso(today())} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <ProductPicker products={choices} stock={stock} onAdd={(sku, q) => setLines((ls) => addTo(ls, sku, q))} hint={`Danh sách chỉ gồm ${choices.length} sản phẩm còn tồn. Thêm lại cùng sản phẩm sẽ cộng dồn số lượng.`} />

          <div className="table-wrap slip-table" tabIndex={0} role="region" aria-label="Các dòng của phiếu xuất">
            <table style={{ minWidth: 700 }}>
              <thead>
                <tr>
                  <th className="num">#</th>
                  <th>Sản phẩm</th>
                  <th className="num">Tồn hiện có</th>
                  <th className="num">Số lượng xuất</th>
                  <th className="num">Giá vốn</th>
                  <th className="num">Thành tiền</th>
                  <th aria-label="Xoá dòng" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.p.sku}>
                    <td className="num muted">{i + 1}</td>
                    <td>
                      <b>{r.p.name}</b>
                      <div className="sku" translate="no">
                        {r.p.sku} · {r.p.unit}
                      </div>
                    </td>
                    <td className="num">{fmtInt(r.onHand)}</td>
                    <td className="num">
                      <QtyInput value={r.l.qty} onChange={(v) => set(i, { qty: v })} label={`số lượng xuất ${r.p.sku}`} invalid={r.over || !(r.qty > 0)} />
                      {r.over ? <div className="over">Vượt tồn {fmtInt(r.qty - r.onHand)}</div> : null}
                    </td>
                    <td className="num">{fmtInt(r.p.cost)}</td>
                    <td className="num">{fmtInt(Math.round(r.amount))}</td>
                    <td>
                      <button type="button" className="btn sm icon" aria-label={`Xoá ${r.p.sku} khỏi phiếu`} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length ? <div className="empty">Chưa có sản phẩm. Chọn sản phẩm từ tồn kho ở ô phía trên.</div> : null}
          </div>

          <footer className="slip-foot">
            <dl className="slip-sum">
              <div>
                <dt>Số dòng</dt>
                <dd>{rows.length}</dd>
              </div>
              <div>
                <dt>Tổng số lượng</dt>
                <dd>{fmtInt(totQty)}</dd>
              </div>
              <div>
                <dt>Dòng vượt tồn</dt>
                <dd className={overs.length ? 'bad' : undefined}>{overs.length}</dd>
              </div>
              <div>
                <dt>Tổng giá trị phiếu</dt>
                <dd className="hl">{vnd(totVal)}</dd>
              </div>
            </dl>
            {rows.length ? <p className="muted small slip-words">Bằng chữ: {moneyInWords(totVal)}</p> : null}
            {err ? (
              <p role="alert" className="form-error">
                {err}
              </p>
            ) : null}
            <div className="slip-actions">
              <button type="button" className="btn" onClick={close}>
                Hủy
              </button>
              <button type="button" className="btn primary" onClick={submit} disabled={!rows.length}>
                <PackageMinus size={16} aria-hidden="true" /> Ghi phiếu xuất ({rows.length})
              </button>
            </div>
          </footer>
        </>
      )}
    </Sheet>
  )
}

/* ============================ XEM LẠI PHIẾU ============================ */
export function SlipViewer({ slip, onClose }: { slip: Slip; onClose: () => void }) {
  const isIn = slip.type === 'IN'
  const withDisc = isIn && slip.discount > 0
  return (
    <Sheet label={`${SLIP_TITLE[slip.type]} ${slip.ref}`} variant="center" wide onClose={onClose}>
      <article className="slip-doc">
        <header className="sd-band">
          <div>
            <h2>{SLIP_TITLE[slip.type]}</h2>
            <p>{isIn ? 'Goods Receipt Note' : 'Goods Issue Note'}</p>
          </div>
          <button type="button" className="btn sm icon" onClick={onClose} aria-label="Đóng">
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="sd-info">
          <div>
            <span className="sd-lbl">{isIn ? 'Nhà cung cấp' : 'Giao cho'}</span>
            <b className="sd-party">{(isIn ? slip.supplier : slip.partner) || '—'}</b>
          </div>
          <dl>
            <div>
              <dt>Số phiếu</dt>
              <dd translate="no">{slip.ref}</dd>
            </div>
            <div>
              <dt>{isIn ? 'Ngày nhập' : 'Ngày xuất'}</dt>
              <dd>{fmtDate(slip.date)}</dd>
            </div>
            <div>
              <dt>Người lập</dt>
              <dd>{nameOf(slip.by) || '—'}</dd>
            </div>
          </dl>
          <div className="sd-big">
            <span className="sd-lbl">{isIn ? 'Phải trả' : 'Tổng giá trị'}</span>
            <b>{vnd(slip.total)}</b>
          </div>
        </div>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Các dòng của phiếu">
          <table className="sd-table" style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th>STT</th>
                <th>Tên hàng</th>
                <th>ĐVT</th>
                <th className="num">Số lượng</th>
                <th className="num">{isIn ? 'Đơn giá' : 'Giá vốn'}</th>
                {withDisc ? <th className="num">CK</th> : null}
                <th className="num">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {slip.lines.map((l, i) => (
                <tr key={`${l.sku}${i}`}>
                  <td>{i + 1}</td>
                  <td>
                    <b>{l.name}</b> <span className="sku">{l.sku}</span>
                  </td>
                  <td>{l.unit}</td>
                  <td className="num">{fmtInt(l.qty)}</td>
                  <td className="num">{fmtInt(l.price)}</td>
                  {withDisc ? <td className="num">{fmtNum(l.discountPct * 100, 1)}%</td> : null}
                  <td className="num">
                    <b>{fmtInt(Math.round(l.amount))}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="sd-foot">
          <p>
            <span className="sd-lbl">Bằng chữ</span>
            <span className="sd-words">{moneyInWords(slip.total)}</span>
          </p>
          <dl>
            <div>
              <dt>Tổng số lượng</dt>
              <dd>{fmtInt(slip.totalQty)}</dd>
            </div>
            <div>
              <dt>Tổng tiền hàng</dt>
              <dd>{vnd(slip.gross)}</dd>
            </div>
            {withDisc ? (
              <div>
                <dt>Chiết khấu</dt>
                <dd>−{vnd(slip.discount)}</dd>
              </div>
            ) : null}
          </dl>
        </div>
        <div className="slip-actions">
          <span className="muted small">Tải phiếu để in và ký tên (người lập phiếu, thủ kho, {isIn ? 'người giao hàng' : 'người nhận hàng'}).</span>
          <DownloadButtons slip={slip} />
        </div>
      </article>
    </Sheet>
  )
}


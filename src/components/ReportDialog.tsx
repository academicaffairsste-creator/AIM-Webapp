import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, FileDown, X } from 'lucide-react'
import { Sheet, useToast } from './feedback'
import { flatten, runDiagnosis, stripMarks, TOPICS, type DiagInput, type DiagNode, type Diagnosis, type Topic } from '../core/diagnose'

type Step = 'focus' | 'run' | 'pick' | 'preview'
const STEP_LABEL: Record<Step, string> = { focus: 'Choose focus', run: 'Analyze', pick: 'Choose findings', preview: 'Preview' }
const STEPS: Step[] = ['focus', 'run', 'pick', 'preview']
const SEV_TEXT = { bad: 'Nghiêm trọng', watch: 'Cần theo dõi', ok: 'Ổn định' } as const

/**
 * Hộp thoại "Analysis report" – 4 bước: (1) chọn định hướng → (2) chạy phân tích → (3) chọn đầu mục muốn đưa vào
 * → (4) xem trước và tải PDF. Chỉ khi đã chọn đầu mục mới dựng/tải được PDF.
 * Phân tích chạy bằng bộ quy tắc trong trình duyệt (core/diagnose.ts), KHÔNG gọi dịch vụ AI bên ngoài.
 */
export function ReportDialog({ input, onClose }: { input: DiagInput; onClose: () => void }) {
  const toast = useToast()
  const [step, setStep] = useState<Step>('focus')
  const [focus, setFocus] = useState<Topic[]>(TOPICS.map((t) => t.key))
  const [dx, setDx] = useState<Diagnosis | null>(null)
  const [shown, setShown] = useState(0)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [url, setUrl] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [err, setErr] = useState(false)
  const stamp = useRef('')

  // ----- Bước 2: chạy phân tích, hiện lần lượt từng bước -----
  const start = () => {
    const d = runDiagnosis(input, focus)
    setDx(d)
    setShown(0)
    setPicked(new Set(d.issues.flatMap((i) => flatten(i.root).map((n) => n.id))))
    setStep('run')
  }
  useEffect(() => {
    if (step !== 'run' || !dx) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (shown >= dx.stages.length) {
      const t = setTimeout(() => setStep('pick'), reduce ? 0 : 450)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => setShown((n) => n + 1), reduce ? 0 : 380)
    return () => clearTimeout(t)
  }, [step, dx, shown])

  // ----- Bước 3: cây đầu mục -----
  const parentOf = useMemo(() => {
    const m = new Map<string, string>()
    const walk = (n: DiagNode) =>
      n.children.forEach((c) => {
        m.set(c.id, n.id)
        walk(c)
      })
    dx?.issues.forEach((i) => walk(i.root))
    return m
  }, [dx])
  const toggle = (n: DiagNode) =>
    setPicked((prev) => {
      const next = new Set(prev)
      const on = !next.has(n.id)
      for (const x of flatten(n)) {
        if (on) next.add(x.id)
        else next.delete(x.id)
      }
      if (on) for (let p = parentOf.get(n.id); p; p = parentOf.get(p)) next.add(p) // chọn con → phải có cha để đọc theo mạch
      return next
    })
  const allIds = useMemo(() => dx?.issues.flatMap((i) => flatten(i.root).map((n) => n.id)) ?? [], [dx])
  const chosenCount = allIds.filter((id) => picked.has(id)).length
  const canExport = (dx?.issues ?? []).some((i) => picked.has(i.root.id))

  // ----- Bước 4: dựng PDF theo đầu mục đã chọn -----
  const preview = () => {
    const d = new Date()
    const p2 = (n: number) => String(n).padStart(2, '0')
    stamp.current = `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`
    setStep('preview')
  }
  useEffect(() => {
    if (step !== 'preview' || !dx) return
    let alive = true
    let made: string | null = null
    setUrl(null)
    setBlob(null)
    setErr(false)
    import('../export/report')
      .then((m) => m.buildReportBlob({ dx, selected: [...picked], generated: stamp.current }))
      .then((b) => {
        if (!alive) return
        made = URL.createObjectURL(b)
        setBlob(b)
        setUrl(made)
      })
      .catch(() => alive && setErr(true))
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
    // picked cố định khi ở bước xem trước (quay lại mới đổi được)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, dx])

  const download = async () => {
    if (!blob || !dx) return
    const { reportFileName } = await import('../export/report')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = reportFileName(dx)
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    toast(`Đã tải ${a.download}`)
  }

  const idx = STEPS.indexOf(step)

  return (
    <Sheet label="Analysis report" variant="center" wide onClose={onClose}>
      <header className="rpt-head">
        <div>
          <h2 lang="en">Analysis report</h2>
          <p className="muted small">
            Phạm vi <b translate="no">{input.mode === 'ALL' ? 'All modes' : input.mode}</b>, số liệu tính đến {input.asOf.split('-').reverse().join('/')}.
          </p>
        </div>
        <button type="button" className="btn sm icon" onClick={onClose} aria-label="Đóng">
          <X size={16} aria-hidden="true" />
        </button>
      </header>

      <ol className="rpt-steps" aria-label="Các bước">
        {STEPS.map((s, i) => (
          <li key={s} className={i === idx ? 'on' : i < idx ? 'done' : ''} aria-current={i === idx ? 'step' : undefined}>
            <span>{i < idx ? <Check size={12} aria-hidden="true" /> : i + 1}</span>
            <em lang="en">{STEP_LABEL[s]}</em>
          </li>
        ))}
      </ol>

      {step === 'focus' && (
        <>
          <div className="rpt-body">
            <p className="small">Chọn những định hướng bạn muốn phân tích. Hệ thống đi từ tổng quan, tìm vấn đề rồi tách nhỏ từng vấn đề cho tới khi không tách được nữa.</p>
            <ul className="rpt-focus">
              {TOPICS.map((t) => {
                const on = focus.includes(t.key)
                return (
                  <li key={t.key}>
                    <label className={on ? 'on' : ''}>
                      <input type="checkbox" checked={on} onChange={() => setFocus((f) => (on ? f.filter((k) => k !== t.key) : [...f, t.key]))} />
                      <span>
                        <b>{t.title}</b>
                        <small>{t.desc}</small>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
            <p className="muted small">Phân tích chạy ngay trong trình duyệt bằng bộ quy tắc cố định: dữ liệu không rời máy và không dùng dịch vụ AI bên ngoài.</p>
          </div>
          <footer className="rpt-foot">
            <span className="muted small">{focus.length ? `Đã chọn ${focus.length}/${TOPICS.length} định hướng` : 'Chọn ít nhất một định hướng'}</span>
            <div className="rpt-actions">
              <button type="button" className="btn" onClick={onClose}>
                Đóng
              </button>
              <button type="button" className="btn primary" disabled={!focus.length} onClick={start}>
                Chạy phân tích
              </button>
            </div>
          </footer>
        </>
      )}

      {step === 'run' && dx && (
        <div className="rpt-body">
          <ul className="rpt-log" role="status" aria-live="polite">
            {dx.stages.slice(0, shown + 1).map((s, i) => (
              <li key={i} className={i < shown ? 'done' : 'now'}>
                {i < shown ? <Check size={14} aria-hidden="true" /> : <span className="rpt-dot" aria-hidden="true" />}
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      {step === 'pick' && dx && (
        <>
          <div className="rpt-body">
            {dx.issues.length === 0 ? (
              <p className="empty">Không phát hiện vấn đề vượt ngưỡng ở các định hướng đã chọn. Bạn có thể quay lại chọn định hướng khác.</p>
            ) : (
              <>
                <div className="rpt-pickbar">
                  <p className="small">
                    Tìm thấy <b>{dx.issues.length} vấn đề</b>, <b>{allIds.length} đầu mục</b>. Bỏ chọn mục không cần; chọn một mục sẽ kéo theo mục con và mục cha của nó.
                  </p>
                  <div className="rpt-actions">
                    <button type="button" className="btn sm" onClick={() => setPicked(new Set(allIds))}>
                      Chọn tất cả
                    </button>
                    <button type="button" className="btn sm" onClick={() => setPicked(new Set())}>
                      Bỏ chọn
                    </button>
                  </div>
                </div>
                <ul className="rpt-tree">
                  {dx.issues.map((i) => (
                    <TreeNode key={i.id} n={i.root} picked={picked} onToggle={toggle} depth={0} />
                  ))}
                </ul>
              </>
            )}
          </div>
          <footer className="rpt-foot">
            <span className="muted small">{canExport ? `Đã chọn ${chosenCount}/${allIds.length} đầu mục` : 'Chọn ít nhất một vấn đề để xuất PDF'}</span>
            <div className="rpt-actions">
              <button type="button" className="btn" onClick={() => setStep('focus')}>
                <ArrowLeft size={15} aria-hidden="true" /> Đổi định hướng
              </button>
              <button type="button" className="btn primary" disabled={!canExport} onClick={preview}>
                Dựng báo cáo
              </button>
            </div>
          </footer>
        </>
      )}

      {step === 'preview' && (
        <>
          <div className="rpt-view">
            {err ? (
              <p className="empty" role="alert">Không dựng được báo cáo. Quay lại và thử lại.</p>
            ) : url ? (
              <iframe title="Xem trước báo cáo PDF" src={`${url}#toolbar=1&navpanes=0&view=FitH`} />
            ) : (
              <p className="empty" role="status">Đang dựng báo cáo…</p>
            )}
          </div>
          <footer className="rpt-foot">
            <p className="muted small">Nếu trình duyệt không hiện bản xem trước, bấm Tải PDF để mở bằng trình đọc PDF.</p>
            <div className="rpt-actions">
              <button type="button" className="btn" onClick={() => setStep('pick')}>
                <ArrowLeft size={15} aria-hidden="true" /> Sửa đầu mục
              </button>
              <button type="button" className="btn primary" onClick={download} disabled={!blob}>
                <FileDown size={15} aria-hidden="true" /> Tải PDF
              </button>
            </div>
          </footer>
        </>
      )}
    </Sheet>
  )
}

function TreeNode({ n, picked, onToggle, depth }: { n: DiagNode; picked: Set<string>; onToggle: (n: DiagNode) => void; depth: number }) {
  const on = picked.has(n.id)
  return (
    <li>
      <label className={`rpt-node sev-${n.severity}${on ? ' on' : ''}`} style={{ paddingLeft: 10 + depth * 22 }}>
        <input type="checkbox" checked={on} onChange={() => onToggle(n)} />
        <span className="rpt-sev" title={SEV_TEXT[n.severity]} aria-label={SEV_TEXT[n.severity]} />
        <span>
          <b>{stripMarks(n.title)}</b>
          <small>{stripMarks(n.brief)}</small>
        </span>
      </label>
      {n.children.length > 0 && (
        <ul>
          {n.children.map((c) => (
            <TreeNode key={c.id} n={c} picked={picked} onToggle={onToggle} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  )
}

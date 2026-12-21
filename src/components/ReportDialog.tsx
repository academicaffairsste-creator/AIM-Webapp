import { useEffect, useState } from 'react'
import { FileDown, X } from 'lucide-react'
import { Sheet, useToast } from './feedback'
import type { ReportData } from '../export/report'

const PAGES = ['Cover', 'Summary', 'Inventory', 'Transport', 'Alerts']

/**
 * Hộp thoại "Analysis report": dựng PDF 5 trang (đúng file sẽ tải) và cho xem trước ngay trong hộp thoại,
 * người dùng xem 2–5 trang rồi mới bấm "Tải PDF". Module pdfmake chỉ được tải khi mở hộp thoại.
 */
export function ReportDialog({ data, onClose }: { data: ReportData; onClose: () => void }) {
  const toast = useToast()
  const [url, setUrl] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [page, setPage] = useState(1)
  const [err, setErr] = useState(false)

  useEffect(() => {
    let alive = true
    let made: string | null = null
    setUrl(null)
    setErr(false)
    import('../export/report')
      .then((m) => m.buildReportBlob(data))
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
  }, [data])

  const download = async () => {
    if (!blob) return
    const { reportFileName } = await import('../export/report')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = reportFileName(data)
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    toast(`Đã tải ${a.download}`)
  }

  return (
    <Sheet label="Analysis report" variant="center" wide onClose={onClose}>
      <header className="rpt-head">
        <div>
          <h2 lang="en">Analysis report</h2>
          <p className="muted small">
            Xem trước {PAGES.length} trang, kiểm tra xong rồi tải PDF. Số liệu theo bộ lọc <b translate="no">{data.mode}</b>, tính đến {data.asOf}.
          </p>
        </div>
        <button type="button" className="btn sm icon" onClick={onClose} aria-label="Đóng">
          <X size={16} aria-hidden="true" />
        </button>
      </header>

      <nav className="rpt-pages" aria-label="Chuyển trang xem trước">
        {PAGES.map((p, i) => (
          <button key={p} type="button" className={page === i + 1 ? 'on' : ''} aria-pressed={page === i + 1} onClick={() => setPage(i + 1)}>
            <span>{i + 1}</span> {p}
          </button>
        ))}
      </nav>

      <div className="rpt-view">
        {err ? (
          <p className="empty" role="alert">Không dựng được báo cáo. Đóng hộp thoại và thử lại.</p>
        ) : url ? (
          <iframe key={page} title="Xem trước báo cáo PDF" src={`${url}#page=${page}&toolbar=0&navpanes=0&view=FitH`} />
        ) : (
          <p className="empty" role="status">Đang dựng báo cáo…</p>
        )}
      </div>

      <footer className="rpt-foot">
        <p className="muted small">Nếu trình duyệt không hiện bản xem trước, bấm Tải PDF để mở bằng trình đọc PDF.</p>
        <div className="rpt-actions">
          <button type="button" className="btn" onClick={onClose}>
            Đóng
          </button>
          <button type="button" className="btn primary" onClick={download} disabled={!blob}>
            <FileDown size={15} aria-hidden="true" /> Tải PDF
          </button>
        </div>
      </footer>
    </Sheet>
  )
}

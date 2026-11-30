import { RotateCcw, Trash2 } from 'lucide-react'
import { Card } from '../components/ui'
import { DEFAULT_SETTINGS, zScore } from '../core/engine'
import { fmtNum } from '../core/format'
import { useToast } from '../components/feedback'
import { useStore } from '../state/store'
import type { Settings } from '../core/types'

const FIELDS: { k: keyof Settings; label: string; hint: string; step?: number; pct?: boolean }[] = [
  { k: 'windowDays', label: 'Kỳ phân tích (ngày)', hint: 'Cửa sổ tính nhu cầu, vòng quay.', step: 1 },
  { k: 'serviceLevel', label: 'Mức phục vụ (%)', hint: 'Xác suất không đứt hàng → hệ số Z.', step: 0.5, pct: true },
  { k: 'reviewDays', label: 'Chu kỳ rà soát đặt hàng (ngày)', hint: 'Dùng cho mức order-up-to.', step: 1 },
  { k: 'fastTurnover', label: 'Fast moving: vòng quay ≥', hint: 'Số vòng/năm.', step: 1 },
  { k: 'slowTurnover', label: 'Slow moving: vòng quay <', hint: 'Số vòng/năm.', step: 0.5 },
  { k: 'deadDays', label: 'Không luân chuyển: không xuất ≥ (ngày)', hint: 'Có tồn nhưng không phát sinh xuất.', step: 5 },
  { k: 'overstockDays', label: 'Tồn dư: DOH > (ngày)', hint: 'Ngưỡng cảnh báo tồn dư.', step: 5 },
  { k: 'nearExpiryPct', label: 'Cận date: hạn dùng còn lại ≤ (%)', hint: 'Theo % vòng đời sản phẩm.', step: 5, pct: true },
  { k: 'ageWarnDays', label: 'Tuổi tồn cảnh báo > (ngày)', hint: 'Tuổi tồn bình quân (FIFO).', step: 5 },
]

export default function SettingsPage() {
  const { settings, setSettings, resetSample, clearTxns } = useStore()
  const toast = useToast()
  const set = (k: keyof Settings, v: number, pct?: boolean) => {
    if (Number.isNaN(v)) return
    setSettings({ ...settings, [k]: pct ? v / 100 : v })
  }
  return (
    <>
      <h1 className="h-page" lang="en">
        Tune to your policy
      </h1>
      <p className="lead" lang="en" style={{ marginBottom: 26 }}>
        Every metric recalculates instantly when you change a parameter.
      </p>

      <div className="grid g-main">
        <Card title="Analysis parameters" right={<button className="btn sm" onClick={() => { setSettings(DEFAULT_SETTINGS); toast('Đã đặt lại tham số mặc định.') }}><RotateCcw size={14} aria-hidden="true" /> Mặc định</button>}>
          <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }}>
            {FIELDS.map((f) => (
              <div className="field" key={f.k}>
                <label htmlFor={`s-${f.k}`}>{f.label}</label>
                <input
                  id={`s-${f.k}`}
                  name={f.k}
                  autoComplete="off"
                  inputMode="decimal"
                  aria-describedby={`s-${f.k}-h`}
                  className="input"
                  type="number"
                  step={f.step}
                  value={f.pct ? +(settings[f.k] * 100).toFixed(1) : settings[f.k]}
                  onChange={(e) => set(f.k, Number(e.target.value), f.pct)}
                />
                <span id={`s-${f.k}-h`} className="muted small">{f.hint}</span>
              </div>
            ))}
          </div>
          <p className="muted small" style={{ marginTop: 14 }}>
            Mức phục vụ {fmtNum(settings.serviceLevel * 100, 1)}% tương ứng Z = {fmtNum(zScore(settings.serviceLevel), 2)}.
          </p>
        </Card>

        <Card title="Data">
          <p className="muted" style={{ marginBottom: 14 }}>
            Dữ liệu lưu trong trình duyệt (localStorage). Có thể import CSV ở trang Xuất nhập.
          </p>
          <div style={{ display: 'grid', gap: 10 }}>
            <button className="btn" onClick={() => confirm('Khôi phục dữ liệu mẫu? Phát sinh đã nhập sẽ bị thay thế.') && (resetSample(), toast('Đã khôi phục dữ liệu mẫu.'))}>
              <RotateCcw size={15} aria-hidden="true" /> Khôi phục dữ liệu mẫu
            </button>
            <button className="btn danger" onClick={() => confirm('Xoá toàn bộ phát sinh xuất nhập (giữ danh mục SKU)?') && (clearTxns(), toast('Đã xóa toàn bộ phát sinh.'))}>
              <Trash2 size={15} aria-hidden="true" /> Xoá toàn bộ phát sinh
            </button>
          </div>
        </Card>
      </div>

      <div style={{ height: 18 }} />
      <Card title="Formulas">
        <div className="grid g2">
          <div className="list">
            <div>
              <b>Vòng quay hàng tồn kho</b>
              <code className="formula">(Σ xuất trong kỳ × 365 / kỳ) ÷ tồn kho bình quân</code>
            </div>
            <div>
              <b>Days on hand (DOH)</b>
              <code className="formula">Tồn hiện tại ÷ nhu cầu TB/ngày</code>
            </div>
            <div>
              <b>Tuổi tồn kho</b>
              <code className="formula">Σ (tuổi lô × SL lô còn lại) ÷ Σ SL còn lại — xuất theo FIFO</code>
            </div>
          </div>
          <div className="list">
            <div>
              <b>Tồn kho an toàn</b>
              <code className="formula">SS = Z × √(LT·σd² + d²·σLT²)</code>
            </div>
            <div>
              <b>Điểm đặt hàng lại & mức đặt tối đa</b>
              <code className="formula">ROP = d·LT + SS · Order-up-to = d·(LT+R) + SS</code>
            </div>
            <div>
              <b>Phân loại</b>
              <span className="muted small">
                Fast/Trung bình/Slow theo vòng quay; "Không luân chuyển" khi còn tồn nhưng không xuất ≥ ngưỡng ngày. ABC theo giá trị xuất (80/15/5%).
              </span>
            </div>
          </div>
        </div>
      </Card>
    </>
  )
}

import { Compass, Moon, Sun } from 'lucide-react'
import { PHASE_LABEL, useScene } from '../state/scene'

/** Bánh lái tàu nét mảnh: vành + 8 nan có tay cầm */
function HelmIcon() {
  const spokes = [0, 45, 90, 135, 180, 225, 270, 315]
  return (
    <svg viewBox="-12 -12 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <g stroke="currentColor" strokeLinecap="round" fill="none" strokeWidth="1.5">
        {spokes.map((a) => (
          <g key={a} transform={`rotate(${a})`}>
            <line x1="0" y1="-2.6" x2="0" y2="-9.4" />
            <line x1="0" y1="-9.6" x2="0" y2="-11.2" strokeWidth="2.4" />
          </g>
        ))}
        <circle r="6.4" />
        <circle r="2" />
      </g>
    </svg>
  )
}

/**
 * Viên nhộng kính mờ: [ ☀ ⎈ ☾ | 🧭 ]
 *  - Công tắc sáng/tối: núm bánh lái trượt + quay nửa vòng, che biểu tượng chế độ đang dùng.
 *  - Nút la bàn: tự đổi theo giờ Việt Nam (GMT+7); chấm hổ phách = đang tự động.
 */
export function HelmSwitch() {
  const { theme, pref, phase, toggleTheme, setPref } = useScene()
  const dark = theme === 'dark'
  const auto = pref === 'auto'
  return (
    <div className="mode-pill">
      <button
        type="button"
        className={`helm${dark ? ' is-dark' : ''}`}
        role="switch"
        aria-checked={dark}
        aria-label="Giao diện tối"
        title={dark ? 'Đang tối – bấm để chuyển sáng' : 'Đang sáng – bấm để chuyển tối'}
        onClick={toggleTheme}
      >
        <Sun className="helm-ico sun" size={13} aria-hidden="true" />
        <Moon className="helm-ico moon" size={12} aria-hidden="true" />
        <span className="helm-knob" aria-hidden="true">
          <HelmIcon />
        </span>
      </button>
      <span className="mode-sep" aria-hidden="true" />
      <button
        type="button"
        className="mode-auto"
        aria-pressed={auto}
        aria-label="Tự đổi sáng/tối theo giờ Việt Nam (GMT+7)"
        title={`Tự động theo giờ GMT+7 – hiện là ${PHASE_LABEL[phase].toLowerCase()}`}
        onClick={() => setPref(auto ? theme : 'auto')}
      >
        <Compass size={15} aria-hidden="true" />
      </button>
    </div>
  )
}

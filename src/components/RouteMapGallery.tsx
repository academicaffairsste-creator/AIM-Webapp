import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'

export interface Slide {
  src: string
  alt: string
}

const INTERVAL = 6000

/**
 * Trình chiếu bản đồ tuyến (trang chủ – tiếng Anh): mờ chéo giữa các ảnh.
 * Tự chuyển mỗi 6s; dừng khi rê chuột/focus vào khung, khi tab ẩn, hoặc khi người dùng bấm tạm dừng (WCAG 2.2.2).
 * Bật "giảm chuyển động" → không tự chuyển, chỉ đổi bằng chấm chọn.
 */
export function RouteMapGallery({ slides }: { slides: Slide[] }) {
  const [idx, setIdx] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hold, setHold] = useState(false) // đang rê chuột / focus
  const [reduce] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const auto = !reduce && !paused && !hold && slides.length > 1

  useEffect(() => {
    if (!auto) return
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') setIdx((i) => (i + 1) % slides.length)
    }, INTERVAL)
    return () => window.clearInterval(t)
  }, [auto, slides.length])

  return (
    <div
      className="route-gallery"
      role="group"
      aria-roledescription="carousel"
      aria-label="Route maps"
      onPointerEnter={() => setHold(true)}
      onPointerLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
    >
      {slides.map((s, i) => (
        <img
          key={s.src}
          src={s.src}
          alt={i === idx ? s.alt : ''}
          aria-hidden={i !== idx}
          className={`route-slide${i === idx ? ' is-on' : ''}`}
          loading={i === 0 ? 'eager' : 'lazy'}
          decoding="async"
        />
      ))}
      {slides.length > 1 ? (
        <div className="route-ctrl">
          {slides.map((s, i) => (
            <button
              key={s.src}
              type="button"
              className={`route-dot${i === idx ? ' is-on' : ''}`}
              aria-label={`Show map ${i + 1} of ${slides.length}`}
              aria-current={i === idx ? 'true' : undefined}
              onClick={() => setIdx(i)}
            />
          ))}
          {!reduce ? (
            <button type="button" className="route-pause" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}>
              {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

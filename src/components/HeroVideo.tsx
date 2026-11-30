import { useEffect, useRef, useState } from 'react'
import { Pause, Play, Video } from 'lucide-react'

const SRC = '/videos/hero.mp4'
const POSTER = '/videos/hero-poster.jpg'

/**
 * Video nền hero. Bỏ file vào `public/videos/hero.mp4` (tuỳ chọn ảnh chờ `hero-poster.jpg`) là tự chạy.
 * Chưa có file → khung trống ghi rõ đường dẫn.
 * Video tự chạy, tắt tiếng, lặp; có nút tạm dừng (WCAG 2.2.2). Người dùng bật "giảm chuyển động" → không tự chạy.
 */
export function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null)
  const [missing, setMissing] = useState(false)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!reduce) v.play().catch(() => setPlaying(false))
  }, [])

  if (missing) {
    return (
      <div className="slot-empty hero-bg" aria-hidden="true">
        <Video size={18} />
        <b>Video nền hero</b>
        <span>MP4 (H.264) · 1920 × 1080 · 10–20 giây · không tiếng · &lt; 8 MB</span>
        <code>public{SRC}</code>
        <code>public{POSTER} (ảnh chờ, tuỳ chọn)</code>
      </div>
    )
  }

  return (
    <>
      <video
        ref={ref}
        className={`hero-bg hero-video${ready ? ' is-ready' : ''}`}
        src={SRC}
        poster={POSTER}
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
        tabIndex={-1}
        onError={() => setMissing(true)}
        onLoadedData={() => setReady(true)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      {ready ? (
        <button
          type="button"
          className="video-toggle"
          onClick={() => {
            const v = ref.current
            if (!v) return
            if (v.paused) void v.play()
            else v.pause()
          }}
          aria-label={playing ? 'Tạm dừng video nền' : 'Phát video nền'}
        >
          {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
        </button>
      ) : null}
    </>
  )
}

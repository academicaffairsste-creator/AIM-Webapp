import { useState } from 'react'
import { ImageIcon } from 'lucide-react'

/**
 * Ô ảnh: hiện file trong `public/images/` nếu có;
 * chưa có → khung trống ghi rõ tên file + kích thước để bổ sung sau.
 */
export function ImageSlot({ src, label, size, className = '' }: { src: string; label: string; size: string; className?: string }) {
  const [missing, setMissing] = useState(false)
  if (missing) {
    return (
      <div className={`slot-empty ${className}`} aria-hidden="true">
        <ImageIcon size={18} />
        <b>{label}</b>
        <span>{size}</span>
        <code>public{src}</code>
      </div>
    )
  }
  return <img src={src} alt="" className={`slot-img ${className}`} decoding="async" onError={() => setMissing(true)} />
}

/**
 * Ảnh theo chế độ sáng/tối: chồng 2 ảnh, CSS (`[data-theme]`) mờ chéo giữa chúng khi đổi chế độ.
 * Cả hai ảnh đều được tải sẵn để lúc bấm nút không bị nháy trống.
 */
export function ThemedImageSlot({ light, dark, label, size, className = '' }: { light: string; dark: string; label: string; size: string; className?: string }) {
  return (
    <>
      <ImageSlot className={`${className} ti-light`} src={light} label={`${label} – light`} size={size} />
      <ImageSlot className={`${className} ti-dark`} src={dark} label={`${label} – dark`} size={size} />
    </>
  )
}

import { useEffect } from 'react'
import { translateEn } from '../core/i18n'
import { useLang } from '../state/lang'

/**
 * Dịch chữ tiếng Anh sang tiếng Việt TẠI CHỖ khi người dùng chọn VI.
 * - Chỉ đụng vào chữ nằm trong phần tử lang="en" (phần nội dung nghiệp vụ tiếng Việt giữ nguyên); bỏ qua translate="no".
 * - Chỉ sửa nodeValue của nút chữ (không thay/di chuyển phần tử) nên không xung đột với React.
 * - Theo dõi thay đổi (đổi trang, số liệu cập nhật) để dịch phần mới hiện ra. Chọn lại EN thì khôi phục nguyên văn.
 * - Phần tử được dịch đổi lang="en" → lang="vi" để trình đọc màn hình đọc đúng giọng.
 */
const EN_SEL = '[lang="en"], [data-was-en]'
const SKIP = /^[\d\s.,:%/+\-–—·|()]+$/
const done = new WeakMap<Text, { en: string; vi: string }>()

function translateNode(t: Text) {
  const el = t.parentElement
  if (!el || el.closest('[translate="no"]')) return
  const host = el.closest(EN_SEL)
  if (!host) return
  const v = t.nodeValue ?? ''
  const rec = done.get(t)
  if (rec && rec.vi === v) return // đã dịch rồi (gồm cả lần ghi do chính mình gây ra)
  const core = v.trim()
  if (!core || SKIP.test(core)) return
  const vi = translateEn(core)
  if (vi === core) {
    done.delete(t)
    return
  }
  const i = v.indexOf(core)
  const out = v.slice(0, i) + vi + v.slice(i + core.length)
  done.set(t, { en: v, vi: out })
  t.nodeValue = out
  if (host.getAttribute('lang') === 'en') {
    host.setAttribute('lang', 'vi')
    host.setAttribute('data-was-en', '')
  }
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return translateNode(root as Text)
  if (root.nodeType !== Node.ELEMENT_NODE) return
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let n: Node | null
  while ((n = w.nextNode())) translateNode(n as Text)
}

function restore() {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let n: Node | null
  while ((n = w.nextNode())) {
    const t = n as Text
    const rec = done.get(t)
    if (rec && t.nodeValue === rec.vi) t.nodeValue = rec.en
    done.delete(t)
  }
  document.querySelectorAll('[data-was-en]').forEach((el) => {
    el.setAttribute('lang', 'en')
    el.removeAttribute('data-was-en')
  })
}

export function Translator() {
  const lang = useLang()

  useEffect(() => {
    if (lang !== 'vi') return
    let raf = 0
    const pending = new Set<Node>()
    const flush = () => {
      raf = 0
      pending.forEach((n) => {
        if (n.isConnected) walk(n)
      })
      pending.clear()
    }
    const mo = new MutationObserver((recs) => {
      for (const r of recs) {
        if (r.type === 'characterData') pending.add(r.target)
        else r.addedNodes.forEach((n) => pending.add(n))
      }
      if (!raf) raf = requestAnimationFrame(flush)
    })
    walk(document.body)
    mo.observe(document.body, { subtree: true, childList: true, characterData: true })
    return () => {
      mo.disconnect()
      if (raf) cancelAnimationFrame(raf)
      restore()
    }
  }, [lang])

  return null
}

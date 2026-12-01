import { useSyncExternalStore } from 'react'

/** Ngôn ngữ cho phần chữ tiếng Anh của giao diện: en (gốc) hoặc vi (dịch). Lưu ở localStorage `stockwise.lang`. */
export type Lang = 'en' | 'vi'

const KEY = 'stockwise.lang'
const subs = new Set<() => void>()

function read(): Lang {
  try {
    return localStorage.getItem(KEY) === 'vi' ? 'vi' : 'en'
  } catch {
    return 'en'
  }
}

let current: Lang = read()

export function setLang(l: Lang) {
  if (l === current) return
  current = l
  try {
    localStorage.setItem(KEY, l)
  } catch {
    /* bỏ qua */
  }
  subs.forEach((f) => f())
}

export function useLang(): Lang {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => current,
    () => 'en' as Lang,
  )
}

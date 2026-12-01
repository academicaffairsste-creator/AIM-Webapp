import { setLang, useLang } from '../state/lang'

/**
 * Nút đổi ngôn ngữ cho phần chữ tiếng Anh: EN (gốc) | VI (dịch; từ chuyên ngành giữ nguyên tiếng Anh).
 * translate="no" để chính nút không bị dịch.
 */
export function LangToggle({ className = '' }: { className?: string }) {
  const lang = useLang()
  return (
    <div className={`lang-toggle ${className}`.trim()} role="group" aria-label="Ngôn ngữ phần chữ tiếng Anh" translate="no">
      <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')} title="Tiếng Anh (bản gốc)">
        EN
      </button>
      <button type="button" aria-pressed={lang === 'vi'} onClick={() => setLang('vi')} title="Dịch sang tiếng Việt – từ chuyên ngành giữ nguyên tiếng Anh">
        VI
      </button>
    </div>
  )
}

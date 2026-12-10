/**
 * Chân trang dùng chung (trang chủ + các trang nghiệp vụ).
 * Hàng trên: vạch kẻ + dòng giới thiệu | "StockWise / FMCG". Hàng dưới: dải chứng nhận (trái) và logo StartTrain (dưới, bên phải).
 * Mỗi ảnh có 2 bản: -light (xanh đậm, cho nền sáng) và -dark (trắng, cho nền tối); CSS ẩn/hiện theo html[data-theme].
 */
const BADGES_ALT = 'Vietnam Top Brands 2025 · Dun & Bradstreet D-U-N-S Registered 673233467 · IEEE Computer Society Partner'

export function SiteFooter({ compact = false }: { compact?: boolean }) {
  return (
    <footer className={`foot${compact ? ' foot-compact' : ''}`}>
      <div className="foot-row">
        <p className="foot-left" lang="en">
          <span className="foot-line" aria-hidden="true" />
          Inventory management for FMCG supply chains
        </p>
        <p className="kicker foot-right" translate="no">
          StockWise / FMCG
        </p>
      </div>
      <div className="foot-row foot-brand">
        <div className="foot-badges">
          <img className="only-light" src="/images/footer-badges-light.png" alt={BADGES_ALT} width={1200} height={295} loading="lazy" decoding="async" />
          <img className="only-dark" src="/images/footer-badges-dark.png" alt={BADGES_ALT} width={1200} height={295} loading="lazy" decoding="async" />
        </div>
        <div className="foot-logo">
          <img className="only-light" src="/images/logo-starttrain-light.png" alt="StartTrain – The Next Analyst" width={480} height={143} loading="lazy" decoding="async" />
          <img className="only-dark" src="/images/logo-starttrain-dark.png" alt="StartTrain – The Next Analyst" width={480} height={143} loading="lazy" decoding="async" />
        </div>
      </div>
    </footer>
  )
}

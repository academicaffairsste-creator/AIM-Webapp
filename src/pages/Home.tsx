import { ArrowRight, BarChart3, BellRing, Check, FileText, Moon, Plane, Ship, Sun, Sunrise, Sunset, Truck } from 'lucide-react'
import { ThemedImageSlot } from '../components/ImageSlot'
import { HeroVideo } from '../components/HeroVideo'
import { RouteMapGallery } from '../components/RouteMapGallery'
import { useScene, type Phase } from '../state/scene'
import { href } from '../state/router'
import { useStore } from '../state/store'

// Trang chủ hiển thị bằng tiếng Anh (lang="en" ở thẻ gốc); các trang nghiệp vụ vẫn tiếng Việt.
const PHASE_ICON = { dawn: Sunrise, day: Sun, dusk: Sunset, night: Moon } as const
const PHASE_EN: Record<Phase, string> = { dawn: 'Dawn', day: 'Daytime', dusk: 'Dusk', night: 'Night' }

// Bản đồ tuyến (ảnh người dùng cung cấp, gốc trong design/anh-goc/Map, đã cắt 16:9)
const ROUTE_MAPS = [
  { src: '/images/map-1.jpg', alt: 'World map with shipping routes linking major hubs' },
  { src: '/images/map-2.jpg', alt: 'Earth at night with a glowing logistics network' },
  { src: '/images/map-3.jpg', alt: 'Close-up of a globe with trade routes across continents' },
]

const SERVICES = [
  {
    key: 'air',
    title: 'Air',
    text: 'Express air cargo for urgent, high-value and time-sensitive FMCG shipments.',
    to: href('dashboard'),
    icon: Plane,
    img: { light: '/images/card-air-light.jpg', dark: '/images/card-air-dark.jpg' },
  },
  {
    key: 'road',
    title: 'Road',
    text: 'Domestic trucking from warehouses to distributors and retail shelves.',
    to: href('transactions'),
    icon: Truck,
    img: { light: '/images/card-road-light.jpg', dark: '/images/card-road-dark.jpg' },
  },
  {
    key: 'sea',
    title: 'Sea',
    text: 'Container shipping on key international lanes at the lowest unit cost.',
    to: href('inventory'),
    icon: Ship,
    img: { light: '/images/card-sea-light.jpg', dark: '/images/card-sea-dark.jpg' },
  },
] as const

const STEPS = [
  { icon: FileText, title: 'Record', text: 'Log inbound and outbound slips or import CSV by batch.' },
  { icon: BarChart3, title: 'Analyze', text: 'Turnover, stock age and safety stock, recalculated daily.' },
  { icon: BellRing, title: 'Alert', text: 'Early warnings for stockouts, overstock and near-expiry lots.' },
  { icon: Check, title: 'Recommend', text: 'Reorder and clearance actions for every SKU and category.' },
] as const

export default function Home() {
  const { totals: t } = useStore()
  const { phase, time } = useScene()
  const PhaseIcon = PHASE_ICON[phase]

  return (
    <div className="home" lang="en">
      {/* ---------- HERO: video nền + 3 thẻ dịch vụ ---------- */}
      <section className="hero" aria-labelledby="hero-title">
        <HeroVideo />
        <div className="hero-shade" aria-hidden="true" />
        <div className="hero-copy">
          <p className="scene-chip">
            <PhaseIcon size={14} aria-hidden="true" />
            <span>
              Ho Chi Minh City · <time>{time}</time> GMT+7 · {PHASE_EN[phase]}
            </span>
          </p>
          <h1 id="hero-title" className="hero-title">
            Cargo keeps moving.
            <br />
            Business keeps growing.
          </h1>
          <p className="hero-sub">
            Inventory control and smart alerts
            <br />
            for FMCG supply chains, from warehouse to shelf.
          </p>
          <span className="hero-rule" aria-hidden="true" />
        </div>

        <ul className="svc" aria-label="Services">
          {SERVICES.map((c) => (
            <li key={c.key}>
              <a className="svc-card" href={c.to}>
                <ThemedImageSlot className="svc-img" light={c.img.light} dark={c.img.dark} label={`“${c.title}” image`} size="960 × 672 px · JPG" />
                <span className="svc-shade" aria-hidden="true" />
                <span className="svc-body">
                  <span className="svc-title">
                    {c.title} <ArrowRight size={18} aria-hidden="true" />
                  </span>
                  <span className="svc-text">{c.text}</span>
                </span>
                <c.icon className="svc-ico" size={20} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- DÒNG CHẢY: chữ trái, bản đồ phải ---------- */}
      <section className="flows" aria-labelledby="flows-title">
        <div className="flows-copy">
          <p className="kicker">Global flows</p>
          <h2 id="flows-title" className="sec-title">
            Connecting warehouses and markets
          </h2>
          <p className="sec-sub">
            Every product group moves at its own pace. StockWise separates fast movers, slow movers and dead stock so your
            capital never sits idle in the warehouse.
          </p>
          <ul className="legend">
            <li>
              <i className="ln solid" aria-hidden="true" />
              Fast moving · {t.counts.FAST} SKUs
            </li>
            <li>
              <i className="ln dashed" aria-hidden="true" />
              Medium · {t.counts.MEDIUM} SKUs
            </li>
            <li>
              <i className="ln dotted" aria-hidden="true" />
              Slow & non-moving · {t.counts.SLOW + t.counts.DEAD} SKUs
            </li>
          </ul>
          <a className="link-arrow" href={href('inventory')}>
            View inventory by category <ArrowRight size={15} aria-hidden="true" />
          </a>
        </div>
        <RouteMapGallery slides={ROUTE_MAPS} />
      </section>

      {/* ---------- QUY TRÌNH: khối sáng ---------- */}
      <section className="process" aria-labelledby="process-title">
        <p className="kicker">How it works</p>
        <h2 id="process-title" className="sec-title">
          A simple path
          <br />
          to bigger decisions
        </h2>
        <ol className="steps">
          {STEPS.map((s) => (
            <li key={s.title} className="step">
              <span className="step-ico" aria-hidden="true">
                <s.icon size={18} />
              </span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

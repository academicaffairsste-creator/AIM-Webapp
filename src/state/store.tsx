import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Product, Settings, SkuMetrics, Txn } from '../core/types'
import { analyze, byCategory, DEFAULT_SETTINGS, totals, type CategoryStat, type Totals } from '../core/engine'
import { generateSeed } from '../core/seed'
import { iso, today } from '../core/format'
import { buildSchedule, buildShipments, type ScheduledRun, type Shipment } from '../core/logistics'

interface Data {
  products: Product[]
  txns: Txn[]
}

interface Store {
  products: Product[]
  txns: Txn[]
  settings: Settings
  metrics: SkuMetrics[]
  cats: CategoryStat[]
  totals: Totals
  shipments: Shipment[] // chuyến vận tải (mẫu, suy ra từ phiếu)
  schedule: ScheduledRun[] // lịch chạy 35 ngày tới
  setSettings: (s: Settings) => void
  addTxn: (t: Omit<Txn, 'id'>) => void
  addTxns: (t: Omit<Txn, 'id'>[]) => void
  addProduct: (p: Product) => void
  resetSample: () => void
  clearTxns: () => void
}

const Ctx = createContext<Store | null>(null)
const KEY = 'stockwise.v2' // v2: dữ liệu 86 SKU + chiết khấu mua hàng
const KEY_SET = 'stockwise.settings.v1'

function load(): Data {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const d = JSON.parse(raw) as Data
      if (d.products?.length && Array.isArray(d.txns)) return d
    }
  } catch {
    /* bỏ qua */
  }
  return generateSeed()
}

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY_SET)
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
  } catch {
    /* bỏ qua */
  }
  return DEFAULT_SETTINGS
}

let nextId = Date.now()

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(load)
  const [settings, setSettingsState] = useState<Settings>(loadSettings)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data))
    } catch {
      /* bỏ qua */
    }
  }, [data])

  const setSettings = useCallback((s: Settings) => {
    setSettingsState(s)
    try {
      localStorage.setItem(KEY_SET, JSON.stringify(s))
    } catch {
      /* bỏ qua */
    }
  }, [])

  const addTxns = useCallback((ts: Omit<Txn, 'id'>[]) => {
    setData((d) => {
      const added = ts.map((t) => ({ ...t, id: `U${nextId++}` }))
      const txns = [...d.txns, ...added].sort((a, b) =>
        a.date === b.date ? (a.type === b.type ? 0 : a.type === 'IN' ? -1 : 1) : a.date < b.date ? -1 : 1,
      )
      return { ...d, txns }
    })
  }, [])
  const addTxn = useCallback((t: Omit<Txn, 'id'>) => addTxns([t]), [addTxns])

  const addProduct = useCallback((p: Product) => setData((d) => ({ ...d, products: [...d.products, p] })), [])
  const resetSample = useCallback(() => setData(generateSeed()), [])
  const clearTxns = useCallback(() => setData((d) => ({ ...d, txns: [] })), [])

  const metrics = useMemo(() => analyze(data.products, data.txns, settings, today()), [data, settings])
  const cats = useMemo(() => byCategory(metrics, settings.windowDays), [metrics, settings.windowDays])
  const tot = useMemo(() => totals(metrics, settings.windowDays), [metrics, settings.windowDays])
  const shipments = useMemo(() => buildShipments(data.products, data.txns, today()), [data])
  const schedule = useMemo(() => buildSchedule(shipments, today()), [shipments])

  // Chỉ khi chạy dev server: đồng bộ bảng FACT/DIM về data/raw (chờ 2s sau thay đổi cuối) → backup 10h có dữ liệu thật
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const t = window.setTimeout(() => {
      void import('../core/tables')
        .then(({ buildTables, toCSV, manifest }) => {
          const tables = buildTables({ products: data.products, txns: data.txns, shipments, metrics, now: today() })
          const files: Record<string, string> = {
            '_manifest.json': JSON.stringify(manifest(tables, 'web app – đồng bộ từ trình duyệt', new Date()), null, 2),
          }
          for (const tb of tables) files[`${tb.name}.csv`] = toCSV(tb.rows)
          return fetch('/__data/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(files) })
        })
        .catch(() => {
          /* không chạy dev server → bỏ qua */
        })
    }, 2000)
    return () => window.clearTimeout(t)
  }, [data, metrics, shipments])

  const value: Store = {
    ...data,
    settings,
    metrics,
    cats,
    totals: tot,
    shipments,
    schedule,
    setSettings,
    addTxn,
    addTxns,
    addProduct,
    resetSample,
    clearTxns,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const c = useContext(Ctx)
  if (!c) throw new Error('StoreProvider missing')
  return c
}

export const todayISO = () => iso(today())

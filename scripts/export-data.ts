/**
 * Xuất bảng FACT/DIM ra data/raw/*.csv từ DỮ LIỆU MẪU (seed).
 *   npm run data:export
 * Khi đang chạy web (npm run dev / Mo-StockWise.bat), dữ liệu thực tế trên trình duyệt sẽ tự đồng bộ đè lên
 * các file này (xem plugin trong vite.config.ts) – script này dùng để tạo mới/làm lại bộ dữ liệu gốc.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { generateSeed } from '../src/core/seed'
import { analyze, DEFAULT_SETTINGS } from '../src/core/engine'
import { buildShipments } from '../src/core/logistics'
import { buildTables, manifest, toCSV } from '../src/core/tables'
import { today } from '../src/core/format'

const OUT = join(process.cwd(), 'data', 'raw')
mkdirSync(OUT, { recursive: true })

const now = today()
const { products, txns } = generateSeed()
const metrics = analyze(products, txns, DEFAULT_SETTINGS, now)
const shipments = buildShipments(products, txns, now)
const tables = buildTables({ products, txns, shipments, metrics, now })

// dọn file csv cũ không còn trong bộ bảng (vd. đổi tên bảng)
const keep = new Set([...tables.map((t) => `${t.name}.csv`), '_manifest.json'])
for (const f of readdirSync(OUT)) if (!keep.has(f) && (f.endsWith('.csv') || f.endsWith('.json'))) rmSync(join(OUT, f))

for (const t of tables) writeFileSync(join(OUT, `${t.name}.csv`), toCSV(t.rows), 'utf8')
writeFileSync(join(OUT, '_manifest.json'), JSON.stringify(manifest(tables, 'seed (scripts/export-data.ts)', new Date()), null, 2), 'utf8')

console.log(`Đã ghi ${tables.length} bảng vào ${OUT}`)
for (const t of tables) console.log(`  ${t.kind.padEnd(4)} ${t.name.padEnd(26)} ${String(t.rows.length).padStart(6)} dòng`)

/**
 * Sao lưu data/raw → data/backup/raw_YYYY-MM-DD_HHmm/
 * CHỈ GIỮ 1 BẢN MỚI NHẤT: bản cũ chỉ bị xoá SAU KHI bản mới đã chép đủ và kiểm tra khớp (không bao giờ để mất dữ liệu).
 *   npm run data:backup            (chạy tay)
 *   Task Scheduler gọi lúc 10:00 hằng ngày (scripts/schedule-backup.ps1)
 * Nhật ký: data/backup/backup.log
 */
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const RAW = join(ROOT, 'data', 'raw')
const BACKUP = join(ROOT, 'data', 'backup')
const LOG = join(BACKUP, 'backup.log')

const pad = (n) => String(n).padStart(2, '0')
const d = new Date()
const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`
const log = (msg) => {
  const line = `[${d.toLocaleString('vi-VN')}] ${msg}`
  console.log(line)
  appendFileSync(LOG, line + '\n', 'utf8')
}

mkdirSync(BACKUP, { recursive: true })

try {
  if (!existsSync(RAW)) throw new Error('Không có thư mục data/raw – chạy "npm run data:export" trước.')
  const files = readdirSync(RAW).filter((f) => statSync(join(RAW, f)).isFile())
  if (!files.length) throw new Error('data/raw đang trống – không sao lưu (giữ nguyên bản backup cũ).')

  const target = join(BACKUP, `raw_${stamp}`)
  const tmp = `${target}.tmp`
  rmSync(tmp, { recursive: true, force: true })
  cpSync(RAW, tmp, { recursive: true })

  // kiểm tra: đủ file và đúng dung lượng
  for (const f of files) {
    const a = statSync(join(RAW, f)).size
    const b = existsSync(join(tmp, f)) ? statSync(join(tmp, f)).size : -1
    if (a !== b) throw new Error(`Bản sao lỗi ở ${f} (${a} ≠ ${b} byte) – giữ nguyên bản backup cũ.`)
  }
  rmSync(target, { recursive: true, force: true })
  cpSync(tmp, target, { recursive: true })
  rmSync(tmp, { recursive: true, force: true })

  // chỉ giữ bản mới nhất
  const removed = []
  for (const f of readdirSync(BACKUP)) {
    const p = join(BACKUP, f)
    if (f !== `raw_${stamp}` && f.startsWith('raw_') && statSync(p).isDirectory()) {
      rmSync(p, { recursive: true, force: true })
      removed.push(f)
    }
  }
  const size = files.reduce((a, f) => a + statSync(join(target, f)).size, 0)
  log(`OK – ${files.length} file (${(size / 1048576).toFixed(1)} MB) → backup/raw_${stamp}${removed.length ? ` · đã xoá bản cũ: ${removed.join(', ')}` : ''}`)
} catch (e) {
  log(`LỖI – ${e instanceof Error ? e.message : e}`)
  process.exitCode = 1
}

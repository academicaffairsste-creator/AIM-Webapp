import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Chỉ khi chạy dev server: trình duyệt gửi các bảng FACT/DIM (CSV) về đây → ghi vào data/raw/.
 * Nhờ vậy bản sao lưu 10h sáng (scripts/backup-data.mjs) chứa đúng dữ liệu người dùng đang thao tác.
 * Chỉ nhận tên file dạng dim_xxx.csv / fact_xxx.csv và _manifest.json; chỉ lắng nghe localhost (mặc định của Vite).
 */
function dataSync(): Plugin {
  const OUT = join(process.cwd(), 'data', 'raw')
  const SAFE = /^(dim|fact)_[a-z_]+\.csv$|^_manifest\.json$/
  return {
    name: 'stockwise-data-sync',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__data/sync', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end()
          return
        }
        let body = ''
        req.setEncoding('utf8')
        req.on('data', (c: string) => (body += c))
        req.on('end', () => {
          try {
            const files = JSON.parse(body) as Record<string, string>
            mkdirSync(OUT, { recursive: true })
            let n = 0
            for (const [name, content] of Object.entries(files)) {
              if (!SAFE.test(name) || typeof content !== 'string') continue
              writeFileSync(join(OUT, name), content, 'utf8')
              n++
            }
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: true, files: n }))
          } catch (e) {
            res.statusCode = 400
            res.end(JSON.stringify({ ok: false, error: String(e) }))
          }
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), dataSync()],
  build: {
    rollupOptions: {
      output: {
        // tách thư viện biểu đồ khỏi bundle chính (chỉ tải khi vào trang cần)
        manualChunks(id) {
          if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-') || id.includes('node_modules/victory-vendor')) return 'charts'
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react'
        },
      },
    },
  },
})

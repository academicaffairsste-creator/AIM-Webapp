// Dựng bộ prompt: node tools/bai-giang/build.cjs docs/bai-giang
//   docs/bai-giang/prompt-dung-ngay/B0..B5 (đã điền sẵn cho StockWise)
//   docs/bai-giang/prompt-sample/B0..B5   (phần tự điền để trong [ngoặc vuông])
const fs = require('fs')
const path = require('path')
const JSZip = require(path.join(__dirname, '..', '..', 'node_modules', 'jszip'))
const { buildDoc, lint, Packer } = require('./lib.cjs')

const OUT = path.resolve(process.argv[2] || 'docs/bai-giang')
const b3 = { n: 3, file: 'B3-Prototype', title: 'Prototype', before: [], prompts: [] }
const STEPS = [require('./b0.cjs'), require('./b1.cjs'), require('./b2.cjs')]
{
  const parts = [require('./b3a.cjs'), require('./b3b.cjs'), require('./b3c.cjs')]
  b3.prompts = parts.flat()
  b3.before = [
    'Từ bước này bạn làm việc với Claude Code trong thư mục dự án (đã có CLAUDE.md, docs, design từ các bước trước). Mở terminal tại thư mục dự án và chạy lệnh claude.',
    'Làm theo đúng thứ tự 3.1 đến 3.22. Sau MỖI prompt: chạy npm run build, mở trình duyệt xem thật (npm run dev), rồi commit vào Git với thông điệp nêu tên prompt (ví dụ “3.9 Trang Inventory”). Đây là cách duy nhất để quay lại khi một prompt làm hỏng thứ gì.',
    'Gặp lỗi: dán nguyên văn thông báo lỗi vào Prompt 3.23 (trong tệp Prompt Sample của Bước 3).',
  ]
}
STEPS.push(b3, require('./b4.cjs'), require('./b5.cjs'))

const failed = []
async function save(doc, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  // bỏ các mục "thư mục" trong gói zip (Word có thể từ chối mở tệp có các mục này khi mở qua dịch vụ đồng soạn thảo)
  const src = await JSZip.loadAsync(await Packer.toBuffer(doc), { createFolders: false })
  const out = new JSZip()
  for (const name of Object.keys(src.files)) {
    const f = src.files[name]
    if (!f.dir) out.file(name, await f.async('nodebuffer'), { createFolders: false })
  }
  const buf = await out.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
  try {
    fs.writeFileSync(file, buf)
  } catch (e) {
    failed.push(path.basename(file) + ' (' + e.code + ')')
  }
}

;(async () => {
  let problems = 0
  const counts = []
  for (const step of STEPS) {
    const issues = lint(step)
    issues.forEach((i) => console.log(`LỖI B${step.n}: ${i}`))
    problems += issues.length
    for (const [mode, dir] of [['ready', 'prompt-dung-ngay'], ['sample', 'prompt-sample']]) {
      await save(buildDoc(step, mode), path.join(OUT, dir, `${step.file}.docx`))
    }
    const r = step.prompts.filter((p) => p.only !== 'sample').length
    const s = step.prompts.filter((p) => p.only !== 'ready').length
    counts.push(`B${step.n}: ${r} dùng ngay · ${s} sample`)
  }
  const qt = await require('./quytrinh.cjs')(OUT)
  if (qt) failed.push(qt)
  console.log(counts.join('\n'))
  if (failed.length) console.log('\nKHÔNG GHI ĐƯỢC (đang mở trong Word?):', failed.join(', '))
  if (problems) {
    console.log(`\n${problems} lỗi cần sửa`)
    process.exitCode = 1
  } else console.log('\nKiểm tra nội dung: đạt (bản dùng ngay không còn [ ]; bản sample có [ ] ở mọi chỗ cần điền)')
})()

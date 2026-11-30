// Tệp "Quy trình học viên" (1 trang, ngắn gọn). Chạy từ build.cjs.
const path = require('path')
const D = require(path.join(__dirname, '..', '..', 'node_modules', 'docx'))
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle, TableLayoutType, LevelFormat, AlignmentType } = D
const F = 'Arial'
const r = (t, o = {}) => new TextRun({ text: t, font: F, size: o.size || 21, bold: o.bold })
const p = (t, o = {}) => new Paragraph({ children: [r(t, o)], spacing: { before: o.before || 0, after: o.after ?? 60 } })
const b = (t, lead) => new Paragraph({ children: lead ? [r(lead + ' ', { bold: true }), r(t)] : [r(t)], numbering: { reference: 'n', level: 0 }, spacing: { after: 40 } })
const L = { style: BorderStyle.SINGLE, size: 6, color: '000000' }
const W = 9638, cols = [650, 2700, 2300, 1900, 2088]
const cell = (t, i, bold) => new TableCell({ width: { size: cols[i], type: WidthType.DXA }, borders: { top: L, bottom: L, left: L, right: L }, margins: { top: 60, bottom: 60, left: 100, right: 100 }, children: String(t).split('\n').map((x) => new Paragraph({ children: [r(x, { size: 18, bold })], spacing: { after: 20 } })) })
const row = (a, bold) => new TableRow({ cantSplit: true, children: a.map((t, i) => cell(t, i, bold)) })

const rows = [
  ['Bước', 'Học viên làm', 'Công cụ', 'Kết quả nộp', 'Tự kiểm tra'],
  ['B0', 'Prompt 0.0 tạo thư mục và tệp md khung; 0.1–0.4: vai trò và quyền, user flow, mô tả, CLAUDE.md', 'Claude (chat) hoặc Claude Code\nXem sơ đồ: mermaid.live', 'docs/yeu-cau.md, user-flow.md, mo-ta.md, CLAUDE.md', 'Mỗi vai trò biết được làm gì, không được thấy gì; không còn câu hỏi bỏ ngỏ'],
  ['B1', 'Prompt 1.1 sơ đồ trang; 1.2–1.6 wireframe từng trang (bản Sample: một trang); 1.7 rà soát', 'Claude Code (tạo tệp HTML)\nMở tệp bằng trình duyệt', 'design/wireframes/*.html, docs/sitemap.md', 'Mở được từng trang, đủ 4 trạng thái: bình thường, đang tải, rỗng, lỗi'],
  ['B2', 'Prompt 2.1–2.6: style guide, tokens sáng/tối, thành phần, hình ảnh, biểu đồ, truy cập', 'Claude Code (có đính kèm ảnh mẫu)\nTuỳ chọn: Claude Design để phác giao diện trước', 'design/tokens.css, components.html', 'Đo tương phản đạt; cả hai chế độ sáng/tối đều đọc được'],
  ['B3', 'Prompt 3.1–3.22: dựng ứng dụng theo thứ tự, mỗi prompt một lần', 'Claude Code trong Antigravity\nTrình duyệt, Git', 'Ứng dụng chạy bằng npm run dev', 'npm run build xanh sau MỖI prompt; 3.21 kiểm tra tổng; 3.22 cho người khác dùng thử'],
  ['B4', 'Prompt 4.1–4.9: mô hình dữ liệu, database, API, đăng nhập và phân quyền ở máy chủ, nối giao diện, bảo mật, sao lưu', 'Claude Code trong Antigravity\nNode.js', 'server/, docs/api.md, docs/erd.md', 'Gọi API sai quyền bị máy chủ chặn; dữ liệu còn sau khi khởi động lại'],
  ['B5', 'Prompt 5.1–5.7: kế hoạch test, test tự động, Lighthouse, checklist, đưa lên mạng, tài liệu bàn giao', 'Claude Code trong Antigravity\nChrome (Lighthouse), GitHub, Vercel, Render', 'Báo cáo test, đường link công khai, README', 'Checklist 5.5 đạt hết; mở được link trên điện thoại'],
]
const table = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: cols, layout: TableLayoutType.FIXED, rows: rows.map((a, i) => row(a, i === 0)) })

const IO = [
  ['Bước', 'Tệp ĐẦU VÀO (Claude đọc / bạn đưa vào)', 'Tệp ĐẦU RA (Claude tạo)'],
  ['B0', 'Thư mục dự án trống; ý tưởng, vấn đề, người dùng do bạn viết trong prompt', 'Cấu trúc thư mục và tệp md khung (0.0); docs/yeu-cau.md → docs/user-flow.md → docs/mo-ta.md → CLAUDE.md (tệp trước là đầu vào của prompt sau)'],
  ['B1', 'docs/mo-ta.md, docs/yeu-cau.md, docs/user-flow.md', 'docs/sitemap.md; design/wireframes/ gồm home, login, dashboard, inventory, transactions, alerts, settings (.html); docs/ra-soat-wireframe.md'],
  ['B2', 'Ảnh giao diện mẫu do bạn đính kèm (2.1); tài liệu chuẩn biểu đồ nếu dùng (2.5); wireframe và tệp của B0', 'design/style-guide.md, tokens.css, tokens.md, script đo tương phản, components.md, components.html, image-guide.md, chart-rules.md, a11y-motion.md'],
  ['B3', 'CLAUDE.md, docs/mo-ta.md, các tệp design/; ảnh và video của bạn trong public/images, public/videos; mẫu phiếu design/template (3.17)', 'Mã nguồn src/, Mo-StockWise.bat, data/raw (11 bảng CSV), data/backup; docs/kich-ban-thu-nghiem.md; báo cáo sai khác ở 3.21'],
  ['B4', 'src/core (types, seed, tables), bảng quyền trong docs/yeu-cau.md, CLAUDE.md, docs/mo-ta.md', 'docs/erd.md, chon-luu-tru.md, api.md, ra-soat-bao-mat.md; thư mục server/ (schema SQLite, nạp dữ liệu, API, sao lưu và khôi phục)'],
  ['B5', 'docs/mo-ta.md, yeu-cau.md, user-flow.md, api.md và toàn bộ mã nguồn', 'docs/ke-hoach-kiem-thu.md, bộ test (npm test), docs/lighthouse.md, truoc-khi-publish.md; link Vercel và Render; README.md, docs/huong-dan-su-dung.md, docs/van-hanh.md'],
]
const ioCols = [650, 4000, 4988]
const ioCell = (t, i, bold) => new TableCell({ width: { size: ioCols[i], type: WidthType.DXA }, borders: { top: L, bottom: L, left: L, right: L }, margins: { top: 60, bottom: 60, left: 100, right: 100 }, children: [new Paragraph({ children: [r(t, { size: 18, bold })], spacing: { after: 20 } })] })
const ioTable = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: ioCols, layout: TableLayoutType.FIXED, rows: IO.map((a, i) => new TableRow({ cantSplit: true, children: a.map((t, k) => ioCell(t, k, i === 0)) })) })

const doc = new Document({
  creator: 'StockWise', title: 'Quy trình học viên',
  styles: { default: { document: { run: { font: F, size: 21 } } } },
  numbering: { config: [{ reference: 'n', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 460, hanging: 320 } } } }] }] },
  sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: [
    p('Quy trình học viên – tạo web app từng bước', { size: 32, bold: true, after: 60 }),
    p('Mục tiêu: sau 6 bước có một web app chạy được, có backend, đã đưa lên mạng.', { after: 160 }),
    p('1. Chuẩn bị (làm một lần)', { size: 24, bold: true, after: 40 }),
    b('Cài Node.js 20+, Git và Claude Code. Tạo MỘT thư mục dự án trống, mở terminal tại đó và chạy lệnh claude. Bạn không cần tự tạo thư mục con: Prompt 0.0 sẽ tạo.'),
    b('Chọn bản prompt: “Prompt dùng ngay” để làm lại StockWise; “Prompt Sample” để làm web app của bạn (thay mọi chỗ trong [ngoặc vuông]).'),
    b('Chuẩn bị ảnh giao diện mẫu để đính kèm ở Prompt 2.1; ảnh và video của riêng bạn (có bản quyền) cho public/images, public/videos.'),
    p('2. Vòng lặp cho MỖI prompt', { size: 24, bold: true, before: 140, after: 40 }),
    b('Mở prompt (Sample: điền hết [ngoặc vuông]).', 'Mở:'),
    b('Sao chép toàn bộ khung, dán vào Claude.', 'Dán:'),
    b('Đọc kết quả, đối chiếu dòng “Kết quả” phía trên khung; chưa đúng thì yêu cầu Claude sửa trước khi đi tiếp.', 'Kiểm:'),
    b('Từ B3: chạy npm run build, mở trình duyệt xem thật, rồi commit Git với tên prompt (ví dụ “3.9 Trang Inventory”).', 'Lưu:'),
    b('Gặp lỗi: dán nguyên thông báo lỗi vào Prompt 3.23 (xây dựng) hoặc 5.8 (sau khi đưa lên mạng) trong tệp Sample.', 'Lỗi:'),
    p('3. Sáu bước, làm tuần tự', { size: 24, bold: true, before: 140, after: 80 }),
    table,
    p('4. Tệp vào – ra của từng bước', { size: 24, bold: true, before: 140, after: 40 }),
    p('Mỗi prompt đều mở đầu bằng khối ĐẦU VÀO (tệp Claude phải đọc, thông tin bạn cung cấp) và ĐẦU RA (tệp Claude phải tạo). Trước khi dán, kiểm tra các tệp đầu vào đã có; sau khi chạy, kiểm tra các tệp đầu ra đã được tạo. Bảng dưới là tóm tắt theo bước.', { after: 60 }),
    p('Từ B3, mọi prompt đều mở đầu bằng “Đọc CLAUDE.md và docs/mo-ta.md”: hai tệp này là nền của cả dự án, đừng xoá hay đổi tên.', { after: 80 }),
    ioTable,
    p('5. Ghi chú về công cụ', { size: 24, bold: true, before: 140, after: 40 }),
    b('Claude Design không bắt buộc. Mọi prompt trong bộ này chạy được chỉ với Claude hoặc Claude Code. Nếu muốn, dùng Claude Design ở B2 để phác ý tưởng giao diện, rồi đính kèm ảnh kết quả vào Prompt 2.1.'),
    b('Antigravity là trình soạn thảo để mở thư mục dự án, xem tệp và dùng terminal bên trong; chạy lệnh claude trong terminal đó. Dùng từ B3, khi bắt đầu có mã nguồn. Có thể thay bằng VS Code hoặc terminal thường.'),
    b('Một thư mục dự án duy nhất cho cả 6 bước; các prompt sau đọc lại tệp do prompt trước tạo ra.'),
    p('Không sang bước sau khi cột “Tự kiểm tra” của bước trước chưa đạt: các prompt sau đọc lại tệp do prompt trước tạo ra.', { before: 120, after: 0 }),
  ] }],
})
module.exports = async function (outDir) {
  const fs = require('fs')
  const file = path.join(outDir, 'Quy-trinh-hoc-vien.docx')
  try { fs.writeFileSync(file, await Packer.toBuffer(doc)); return null } catch (e) { return 'Quy-trinh-hoc-vien.docx (' + e.code + ')' }
}

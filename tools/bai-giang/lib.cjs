// Bộ dựng tệp PROMPT (docx đơn giản: chữ đen, không tô màu).
// MỘT nguồn → 2 bản:
//   - "dùng ngay": đã điền sẵn cho StockWise, dán là chạy
//   - "sample": cùng prompt nhưng phần người học tự điền thay bằng [NGOẶC VUÔNG]
// Cú pháp trong lời prompt:  T('nội dung StockWise', '[chỗ người học tự điền]')
const path = require('path')
const D = require(path.join(__dirname, '..', '..', 'node_modules', 'docx'))
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle, Footer, PageNumber, AlignmentType, TableLayoutType, LevelFormat } = D

const FONT = 'Arial'
const W = 9638 // A4 trừ lề 2 cm

const T = (ready, sample) => `{{${ready}¦${sample}}}`
/** P(id, tiêu đề, kết quả, các dòng lời prompt, tuỳ chọn { only: 'ready' | 'sample' }) */
const P = (id, title, result, lines, o = {}) => ({ id, title, result, lines, ...o })

function expand(lines, mode) {
  const text = lines.join('\n').replace(/\{\{([\s\S]*?)¦([\s\S]*?)\}\}/g, (_, ready, sample) => (mode === 'ready' ? ready : sample))
  return text.split('\n')
}

const run = (t, o = {}) => new TextRun({ text: t, font: FONT, size: o.size || 22, bold: o.bold, italics: o.italics })
const para = (t, o = {}) => new Paragraph({ children: [run(t, o)], spacing: { after: o.after ?? 80, line: 264, before: o.before ?? 0 }, keepNext: o.keepNext, alignment: o.align })

const LINE = { style: BorderStyle.SINGLE, size: 6, color: '000000' }
const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }

/** Tách theo "; " hoặc " · " ở mức ngoài cùng (không tách trong ngoặc tròn, ngoặc kép cong) */
function splitTop(text, seps) {
  const out = []
  let depth = 0, q = 0, cur = ''
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '(') depth++
    else if (c === ')') depth = Math.max(0, depth - 1)
    else if (c === '“') q++
    else if (c === '”') q = Math.max(0, q - 1)
    const hit = depth === 0 && q === 0 && seps.find((sp) => text.startsWith(sp, i))
    if (hit) { out.push(cur); cur = ''; i += hit.length - 1 } else cur += c
  }
  out.push(cur)
  return out.map((x) => x.trim()).filter(Boolean)
}

const LABEL = /^([^:\[\]“”()\d\s](?:(?!\.\s)[^:\[\]“”()]){1,44}):\s+(\S[\s\S]*)$/

/** Biến một dòng lời prompt thành các đoạn có cấu trúc: tiêu đề, nhãn đậm, gạch đầu dòng, mục đánh số */
function structure(l, first) {
  const out = []
  const seg = (runs, o = {}) => out.push({ runs, ...o })
  const bullets = (items, indent) => items.forEach((it) => seg(labelRuns(it.replace(/\.$/, '')), { bullet: true, indent }))
  function labelRuns(t) {
    const m = t.match(LABEL)
    return m ? [{ t: m[1] + ': ', bold: true }, { t: m[2] }] : [{ t }]
  }
  function body(text, indent) {
    const lm = text.match(LABEL)
    const label = lm ? lm[1] : null
    const rest = lm ? lm[2] : text
    const ok = (ps) => ps.length >= 3 && ps.every((x) => x.length >= 22)
    let parts = rest.length > 150 ? splitTop(rest, ['; ']) : [rest]
    if (!ok(parts) && rest.length > 150) parts = splitTop(rest, [' · '])
    if (!ok(parts)) { const np = splitTop(rest, [' · ']); if (np.length >= 3 && np.every((x) => /^\d+\.\s/.test(x))) parts = np }
    if (ok(parts) || (parts.length >= 3 && parts.every((x) => /^\d+\.\s/.test(x)))) {
      if (label) seg([{ t: label + ':', bold: true }], { indent })
      bullets(parts, (indent || 0) + 1)
    } else seg(label ? [{ t: label + ': ', bold: true }, { t: rest }] : [{ t: rest }], { indent })
  }
  if (l === '') return [{ runs: [{ t: ' ' }], spacer: true }]
  if (l.startsWith('- ')) { body(l.slice(2).trim(), 0); out[0].bullet = true; out[0].indent = 0; return out }
  const num = l.match(/^(\d+[\).]|[a-z]\))\s+(.*)$/)
  if (num) {
    const before = out.length
    body(num[2], 1)
    out[before].runs = [{ t: num[1] + ' ', bold: true }, ...out[before].runs]
    out[before].num = true
    out[before].indent = 0
    for (let i = before + 1; i < out.length; i++) out[i].indent = 1
    return out
  }
  if (/:$/.test(l) && l.length <= 70) return [{ runs: [{ t: l, bold: true }], head: true }]
  if (first && /^Bạn là /.test(l) && l.length <= 160) return [{ runs: [{ t: l, bold: true }], head: false }]
  body(l, 0)
  return out
}

/** Khung prompt: một ô viền đen mảnh, không tô nền */
function promptBox(lines) {
  const items = []
  lines.forEach((l, i) => items.push(...structure(l, i === 0)))
  // tiêu đề nhóm: cách trên một chút; ước tính độ dài để quyết định có cho ngắt trang hay không
  const est = items.reduce((n, it) => n + Math.max(1, Math.ceil(it.runs.map((r) => r.t).join('').length / 88)), 0)
  const kids = items.map((it, i) => {
    const kids2 = it.runs.map((r) => run(r.t, { size: 21, bold: r.bold }))
    const ind = it.bullet ? { left: 340 + (it.indent || 0) * 360, hanging: 220 } : it.num ? { left: 340, hanging: 340 } : it.indent ? { left: 340 } : undefined
    if (it.bullet) kids2.unshift(run('•\t', { size: 21 }))
    return new Paragraph({
      children: kids2,
      spacing: { after: it.spacer ? 0 : it.head ? 40 : 50, before: it.head && i > 0 ? 100 : 0, line: 262 },
      indent: ind,
      tabStops: it.bullet ? [{ type: D.TabStopType.LEFT, position: ind.left }] : undefined,
      keepNext: !!it.head,
    })
  })
  return new Table({
    width: { size: W, type: WidthType.DXA },
    columnWidths: [W],
    layout: TableLayoutType.FIXED,
    borders: { top: LINE, bottom: LINE, left: LINE, right: LINE, insideHorizontal: NONE, insideVertical: NONE },
    rows: [new TableRow({ cantSplit: est <= 40, children: [new TableCell({ width: { size: W, type: WidthType.DXA }, borders: { top: LINE, bottom: LINE, left: LINE, right: LINE }, margins: { top: 120, bottom: 120, left: 160, right: 160 }, children: kids })] })],
  })
}

const bullet = (t) => new Paragraph({ children: [run(t)], numbering: { reference: 'bul', level: 0 }, spacing: { after: 40, line: 260 } })

const IO = require('./io.cjs')
/** Khối ĐẦU VÀO / ĐẦU RA chèn vào đầu mỗi prompt */
function ioLines(id) {
  const e = IO[id]
  if (!e) return []
  return ['ĐẦU VÀO:', ...e[0].map((x) => '- ' + x), '', 'ĐẦU RA:', ...e[1].map((x) => '- ' + x), '']
}

/** Dựng một tệp cho 1 bước */
function buildDoc(step, mode, stepsAll) {
  const ready = mode === 'ready'
  const list = step.prompts.filter((p) => !p.only || p.only === mode)
  const kids = []
  kids.push(para(`Bước ${step.n} – ${step.title}`, { size: 32, bold: true, after: 40 }))
  kids.push(para(ready ? 'PROMPT DÙNG NGAY (đã điền sẵn cho StockWise)' : 'PROMPT SAMPLE (phần trong [ngoặc vuông] là phần bạn tự điền)', { size: 24, bold: true, after: 160 }))
  kids.push(para('Cách dùng', { bold: true, after: 40 }))
  if (ready) {
    kids.push(bullet('Làm lần lượt từ trên xuống. Mỗi prompt: sao chép toàn bộ nội dung trong khung, dán vào Claude, đọc kết quả rồi mới sang prompt kế tiếp.'))
    kids.push(bullet('Không cần sửa gì trong khung. Muốn làm ứng dụng của riêng bạn thì dùng tệp Prompt Sample cùng bước.'))
  } else {
    kids.push(bullet('Sao chép toàn bộ nội dung trong khung, thay MỌI chỗ trong [ngoặc vuông] bằng nội dung ứng dụng của bạn (xoá cả dấu ngoặc), rồi dán vào Claude.'))
    kids.push(bullet('Không để sót chỗ nào còn ngoặc vuông. Phần ngoài ngoặc giữ nguyên.'))
    kids.push(bullet('Các bước và số thứ tự giống tệp Prompt dùng ngay để bạn đối chiếu với ví dụ StockWise.'))
  }
  if (step.before && step.before.length) {
    kids.push(para('Làm trước khi dán', { bold: true, before: 80, after: 40 }))
    step.before.forEach((b) => kids.push(bullet(b)))
  }
  kids.push(para('Danh sách prompt', { bold: true, before: 80, after: 40 }))
  list.forEach((p) => kids.push(para(`${p.id}  ${p.title}`, { after: 20 })))
  if (ready && step.prompts.some((p) => p.only === 'sample')) {
    kids.push(para('Prompt cần dán thêm nội dung riêng (ví dụ thông báo lỗi) chỉ có ở tệp Prompt Sample cùng bước.', { before: 80, italics: true }))
  }
  kids.push(para('', { after: 120 }))

  for (const p of list) {
    kids.push(para(`Prompt ${p.id} – ${p.title}`, { size: 24, bold: true, before: 200, after: 40, keepNext: true }))
    const noFill = !ready && !p.lines.some((l) => l.includes('{{')) && p.only !== 'sample'
    if (p.result) kids.push(para(`Kết quả: ${p.result}`, { after: noFill ? 20 : 80, keepNext: true }))
    if (noFill) kids.push(para('Prompt này không có chỗ cần điền, dùng nguyên.', { italics: true, after: 80, keepNext: true }))
    kids.push(promptBox([...ioLines(p.id), ...expand(p.lines, mode)]))
  }

  return new Document({
    creator: 'StockWise',
    title: `Bước ${step.n} – ${step.title} – ${ready ? 'Prompt dùng ngay' : 'Prompt Sample'}`,
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    numbering: { config: [{ reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 280 } } } }] }] },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
        footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run(`Bước ${step.n} – ${step.title} · ${ready ? 'Prompt dùng ngay' : 'Prompt Sample'} · trang `, { size: 16 }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16 }), run(' / ', { size: 16 }), new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 16 })] })] }) },
        children: kids,
      },
    ],
  })
}

/** Kiểm tra: bản "dùng ngay" không được còn ngoặc vuông chờ điền; bản sample phải có ngoặc vuông ở mọi chỗ T() */
function lint(step) {
  const issues = []
  for (const p of step.prompts) {
    const joined = p.lines.join('\n')
    if (!IO[p.id]) issues.push(`${p.id}: thiếu đầu vào / đầu ra trong io.cjs`)
    else if (p.only !== 'sample' && /[\[\]]/.test(IO[p.id].flat().join('\n'))) issues.push(`${p.id}: đầu vào/ra có dấu [ ]`)
    if (p.only !== 'sample') {
      const ready = expand(p.lines, 'ready').join('\n')
      if (/[\[\]]/.test(ready)) issues.push(`${p.id}: bản dùng ngay còn dấu [ ]`)
      if (!ready.trim()) issues.push(`${p.id}: rỗng`)
    }
    if (p.only !== 'ready') {
      // phần sample không có [ ] là hợp lệ (viết tổng quát hoá, không cần điền); chỉ báo khi giống hệt bản dùng ngay (T() thừa)
      for (const m of joined.matchAll(/\{\{([\s\S]*?)¦([\s\S]*?)\}\}/g)) if (m[1] === m[2]) issues.push(`${p.id}: T() thừa, hai bản giống hệt: ${m[2].slice(0, 40)}`)
      const sample = expand(p.lines, 'sample').join('\n')
      if (p.only === 'sample' && !/\[[^\]]+\]/.test(sample)) issues.push(`${p.id}: sample-only mà không có [ ]`)
    }
    if (/\{\{|¦|\}\}/.test(expand(p.lines, 'ready').join('\n') + expand(p.lines, 'sample').join('\n'))) issues.push(`${p.id}: còn dấu {{ ¦ }} chưa xử lý`)
  }
  return issues
}

module.exports = { T, P, buildDoc, lint, Packer, expand }

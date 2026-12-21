/**
 * Làm sâu kết quả của diagnose.ts (logic thuần, chạy sau khi dựng cây phân tích):
 *  - nhận định thêm cho MỌI biểu đồ (mức tập trung, xu hướng) tính từ chính dữ liệu biểu đồ;
 *  - mục "Vì sao đi sâu tiếp" cho nút có con;
 *  - nút lá cấp SKU: diễn giải cách tính, cơ chế nguyên nhân, tác động nếu không xử lý, kịch bản xử lý (có nêu giả định);
 *  - kế hoạch hành động có người phụ trách / thời hạn / chỉ tiêu theo dõi;
 *  - kết luận cho từng vấn đề và mối liên hệ GIỮA các vấn đề.
 * Ký hiệu chữ: **đậm**, !!nghiêm trọng!!, [[chỉ số cần xem kỹ]] (xem export/report.ts).
 */
import type { Act, ChartSpec, DiagInput, DiagNode, Issue, Topic } from './diagnose'
import { zScore } from './engine'
import { fmtInt, fmtMoney, fmtNum } from './format'

const B = (s: string | number) => `**${s}**`
const HOT = (s: string | number) => `!!${s}!!`
const W = (s: string | number) => `[[${s}]]`
const money = (n: number) => `${fmtMoney(n)}₫`
const pc = (x: number, d = 0) => `${fmtNum(x * 100, d)}%`
const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0)
const walk = (n: DiagNode): DiagNode[] => [n, ...n.children.flatMap(walk)]

const OWNER: Record<Topic, string> = { DEADSTOCK: 'Kinh doanh + Thu mua', STOCKOUT: 'Thu mua / Kế hoạch cung ứng', AGING: 'Thủ kho + QC', LOGISTICS: 'Logistics' }
const KPI: Record<Topic, string> = {
  DEADSTOCK: 'Giá trị tồn nhóm slow + không luân chuyển giảm so với hiện tại',
  STOCKOUT: 'Số SKU dưới ROP về 0; không phát sinh ngày hết hàng',
  AGING: 'Tỉ trọng tồn > 90 ngày giảm; 0 đơn vị quá hạn',
  LOGISTICS: 'Chi phí / đơn vị và tỉ lệ đúng hạn về mức mục tiêu',
}
const topicOf = (id: string): Topic => (id.startsWith('dead') ? 'DEADSTOCK' : id.startsWith('stk') ? 'STOCKOUT' : id.startsWith('age') ? 'AGING' : 'LOGISTICS')

// ---------- 1) Nhận định thêm cho biểu đồ ----------
function chartInsight(c: ChartSpec): string | null {
  if (c.kind === 'hbar') {
    const rows = c.rows.filter((r) => r.value > 0)
    if (rows.length < 2) return null
    const additive = !c.unit.includes('%')
    const sorted = rows.toSorted((a, b) => b.value - a.value)
    const tot = sum(sorted, (r) => r.value)
    if (!additive) {
      const low = sorted.filter((r) => r.value < 50).length
      return `Trong ${sorted.length} mục hiển thị, ${HOT(`${low} mục`)} dưới một nửa mốc chuẩn; khoảng cách giữa mục thấp nhất (${W(sorted[sorted.length - 1].display)}) và cao nhất (${sorted[0].display}) cho biết mức độ chênh lệch giữa các mục, không nên xử lý đồng loạt.`
    }
    const s1 = sorted[0].value / tot
    const s3 = sum(sorted.slice(0, 3), (r) => r.value) / tot
    const ratio = sorted[1].value ? sorted[0].value / sorted[1].value : Infinity
    return `Định lượng: mục đầu (${B(sorted[0].label)}) chiếm ${W(pc(s1))} tổng ${sorted.length} mục hiển thị, ba mục đầu chiếm ${W(pc(s3))}; mục đầu gấp ${Number.isFinite(ratio) ? fmtNum(ratio, 1) : 'nhiều'} lần mục thứ hai. ${s1 >= 0.5 ? `Mức tập trung ${HOT('rất cao')}: xử lý đúng một điểm này đã giải quyết phần lớn vấn đề.` : s3 >= 0.7 ? 'Mức tập trung khá rõ: ba điểm đầu là đủ để đạt hiệu quả chính.' : 'Mức tập trung thấp: vấn đề dàn trải, cần xử lý theo cơ chế chung hơn là từng điểm.'}`
  }
  if (c.kind === 'stack') {
    const tot = sum(c.parts, (p) => p.value) || 1
    const sorted = c.parts.filter((p) => p.value > 0).toSorted((x, y) => y.value - x.value)
    if (sorted.length < 2) return null
    const top = sorted[0]
    const low = sorted[sorted.length - 1]
    return `Định lượng: phần lớn nhất là ${B(top.label)} (${W(pc(top.value / tot))}), phần nhỏ nhất là ${B(low.label)} (${W(pc(low.value / tot))}); phần lớn nhất gấp ${fmtNum(top.value / (low.value || 1), 1)} lần phần nhỏ nhất. Cơ cấu càng lệch về một phần thì càng nên ưu tiên xử lý đúng phần đó trước.`
  }
  if (c.kind === 'vcol') {
    const tot = sum(c.rows, (r) => r.value) || 1
    const last2 = sum(c.rows.slice(-2), (r) => r.value) / tot
    const peak = c.rows.toSorted((a, b) => b.value - a.value)[0]
    return `Định lượng: cột cao nhất là ${B(peak.label)} (${W(pc(peak.value / tot))} tổng); hai cột cuối chiếm ${W(pc(last2))}. ${last2 >= 0.25 ? 'Phần đuôi dày nghĩa là hàng không được xuất kịp theo thời gian.' : 'Phần đuôi mỏng cho thấy hàng nhìn chung được xuất kịp.'}`
  }
  const s = c.series[0]
  if (!s || s.values.length < 4) return null
  const v = s.values
  const first = v[0] || 1
  const chg = (v[v.length - 1] - v[0]) / first
  const maxI = v.indexOf(Math.max(...v))
  const minI = v.indexOf(Math.min(...v))
  const mean = sum(v, (x) => x) / v.length
  const half = Math.floor(v.length / 2)
  const a = sum(v.slice(0, half), (x) => x) / half
  const b = sum(v.slice(half), (x) => x) / (v.length - half)
  const vol = mean ? (Math.max(...v) - Math.min(...v)) / mean : 0
  return `Định lượng: từ ${c.labels[0]} đến ${c.labels[v.length - 1]} chuỗi ${chg >= 0 ? 'tăng' : 'giảm'} ${W(pc(Math.abs(chg)))}; đỉnh ở ${B(c.labels[maxI])}, đáy ở ${B(c.labels[minI])}. Nửa sau trung bình ${b >= a ? 'cao hơn' : 'thấp hơn'} nửa đầu ${W(pc(Math.abs(a ? b / a - 1 : 0)))}. Biên độ dao động ${pc(vol)} so với mức trung bình: ${vol > 0.5 ? `${HOT('biến động mạnh')}, nên đọc từng điểm thay vì chỉ nhìn xu hướng chung` : 'tương đối ổn định'}.`
}

// ---------- 2) Chi tiết cấp SKU ----------
function stockoutSections(m: DiagInput['metrics'][number], inp: DiagInput): { sections: DiagNode['sections']; acts: Act[] } {
  const p = m.product
  const s = inp.settings
  const z = zScore(s.serviceLevel)
  const demandVar = p.leadTime * m.stdDaily ** 2
  const ltVar = m.avgDaily ** 2 * p.leadTimeStd ** 2
  const totVar = demandVar + ltVar || 1
  const dShare = demandVar / totVar
  const doh = m.avgDaily > 0 ? m.onHand / m.avgDaily : 0
  const short = Math.max(0, p.leadTime - doh)
  const lostU = short * m.avgDaily
  const orderVal = m.suggestOrder * p.cost
  const sections: DiagNode['sections'] = [
    {
      h: 'Cách tính điểm đặt hàng lại',
      body: [
        `ROP = d × LT + SS = ${fmtNum(m.avgDaily, 1)} × ${p.leadTime} + ${fmtInt(m.safetyStock)} = ${W(`${fmtInt(m.reorderPoint)} ${p.unit}`)}. Tồn hiện tại ${W(`${fmtInt(m.onHand)} ${p.unit}`)} thấp hơn ROP ${HOT(`${fmtInt(Math.max(0, m.reorderPoint - m.onHand))} ${p.unit}`)}, tương đương ${fmtNum(doh, 1)} ngày bán còn lại so với ${p.leadTime} ngày lead time.`,
      ],
    },
    {
      h: 'Tồn an toàn đang bị chi phối bởi yếu tố nào',
      body: [
        `Tồn an toàn SS = Z × √(LT·σd² + d²·σLT²) với Z = ${fmtNum(z, 2)} (mức phục vụ ${pc(s.serviceLevel)}). Trong căn bậc hai, thành phần ${B('biến động nhu cầu')} chiếm ${W(pc(dShare))} và thành phần ${B('biến động lead time')} chiếm ${W(pc(1 - dShare))}.`,
        dShare >= 0.6
          ? `Vì vậy yếu tố quyết định là ${HOT('nhu cầu thất thường')} (độ lệch chuẩn ${fmtNum(m.stdDaily, 1)} ${p.unit}/ngày). Giải pháp hiệu quả là rút ngắn chu kỳ rà soát và đặt nhỏ hơn, thường xuyên hơn; kéo dài lead time hay đổi nhà cung cấp ít tác dụng.`
          : `Vì vậy yếu tố quyết định là ${HOT('độ tin cậy của lead time')} (độ lệch ${fmtNum(p.leadTimeStd, 1)} ngày trên ${p.leadTime} ngày). Giải pháp hiệu quả là ký cam kết giao hàng với ${p.supplier} hoặc tìm nguồn dự phòng; tăng tồn an toàn chỉ là biện pháp tạm.`,
      ],
    },
    {
      h: 'Nếu không xử lý',
      body: [
        short > 0
          ? `Hàng sẽ cạn khoảng ${HOT(`${fmtNum(short, 1)} ngày`)} trước khi lô đặt hôm nay về, tức là có thể mất ${W(`${fmtInt(lostU)} ${p.unit}`)} nhu cầu (≈ ${money(lostU * p.cost)} theo giá vốn; doanh thu thực tế lớn hơn). Mỗi ngày chậm đặt cộng thêm ${money(m.avgDaily * p.cost)} giá trị bán bị bỏ lỡ.`
          : `Hiện chưa đứt hàng vì tồn còn đủ cho lead time, nhưng đệm đã mỏng: chỉ cần cầu tăng đột biến một ngày là tồn chạm 0 trước khi hàng về. Mỗi ngày bán ra làm khoảng đệm co lại ${fmtNum(m.avgDaily, 1)} ${p.unit}.`,
      ],
    },
  ]
  const acts: Act[] = [
    { when: '48h', owner: OWNER.STOCKOUT, text: `Phát hành đơn ${fmtInt(m.suggestOrder)} ${p.unit} cho ${p.supplier} (≈ ${money(orderVal)}); xác nhận ngày giao bằng văn bản.`, kpi: 'Có ngày giao cam kết trong 24 giờ' },
    { when: '7d', owner: OWNER.STOCKOUT, text: dShare >= 0.6 ? `Rút chu kỳ rà soát ${p.sku} xuống ${Math.max(1, Math.round(s.reviewDays / 2))} ngày (hiện ${s.reviewDays}); kiểm tra các đợt tăng cầu bất thường để quyết định có tính vào dự báo hay không.` : `Yêu cầu ${p.supplier} nêu lý do lead time lệch ${fmtNum(p.leadTimeStd, 1)} ngày và đề xuất phương án giảm xuống dưới 2 ngày.`, kpi: dShare >= 0.6 ? 'CV nhu cầu và số lần chạm ROP giảm' : 'Độ lệch lead time ≤ 2 ngày' },
    { when: '30d', owner: OWNER.STOCKOUT, text: `Tính lại ROP và SS của ${p.sku} sau khi có thêm dữ liệu; nếu vẫn dưới ROP thì nâng mức phục vụ riêng cho SKU này.`, kpi: KPI.STOCKOUT },
  ]
  return { sections, acts }
}

function stuckSections(m: DiagInput['metrics'][number]): { sections: DiagNode['sections']; acts: Act[] } {
  const p = m.product
  const clear = m.avgDaily > 0 ? m.onHand / m.avgDaily : Infinity
  const hold = m.value * 0.2
  const sections: DiagNode['sections'] = [
    {
      h: 'Tốc độ thoát hàng',
      body: [
        Number.isFinite(clear)
          ? `Với nhu cầu hiện tại ${W(`${fmtNum(m.avgDaily, 1)} ${p.unit}/ngày`)}, cần ${HOT(`${fmtInt(clear)} ngày`)} mới bán hết ${fmtInt(m.onHand)} ${p.unit}${p.shelfLife && clear > p.shelfLife ? `, dài hơn cả hạn dùng ${p.shelfLife} ngày nên một phần hàng ${HOT('chắc chắn hết hạn trước khi bán được')}` : ''}.`
          : `Nhu cầu bằng ${HOT('0')} trong kỳ phân tích nên không có tốc độ thoát hàng tự nhiên; mọi đơn vị còn lại phải được xử lý chủ động.`,
      ],
    },
    {
      h: 'Chi phí giữ hàng và kịch bản xử lý',
      body: [
        `Giả định chi phí giữ hàng 20% giá trị mỗi năm (vốn, kho, hao hụt; con số minh họa, có thể thay bằng số của doanh nghiệp): giữ ${money(m.value)} tốn khoảng ${W(`${money(hold)}/năm`)}, tức ${money(hold / 12)} mỗi tháng.`,
        `Kịch bản minh họa: (A) giữ nguyên, tiếp tục chịu chi phí trên và rủi ro hết hạn; (B) xả với mức giá bằng 70% giá vốn: thu hồi ${W(money(m.value * 0.7))}, chịu lỗ ${money(m.value * 0.3)} nhưng giải phóng vốn và kho ngay; (C) trả lại hoặc đổi cho ${p.supplier} nếu hợp đồng cho phép: thu hồi nhiều nhất, nên thử trước. Phương án B thường hợp lý khi chi phí giữ cộng rủi ro hết hạn trong 12 tháng lớn hơn phần lỗ khi xả.`,
      ],
    },
  ]
  const acts: Act[] = [
    { when: '48h', owner: OWNER.DEADSTOCK, text: `Đóng đặt hàng mới cho ${p.sku}; kiểm tra đơn đang treo với ${p.supplier} và hủy nếu còn kịp.`, kpi: 'Không phát sinh nhập mới' },
    { when: '7d', owner: OWNER.DEADSTOCK, text: `Lập kế hoạch xả ${fmtInt(m.onHand)} ${p.unit}: hỏi ${p.supplier} về trả/đổi hàng, sau đó combo hoặc giảm giá theo kịch bản B.`, kpi: 'Có phương án được duyệt, thu hồi ≥ 70% giá vốn' },
    { when: '30d', owner: OWNER.DEADSTOCK, text: `Trích lập dự phòng giảm giá phần còn lại; quyết định giữ hay loại ${p.sku} khỏi danh mục.`, kpi: KPI.DEADSTOCK },
  ]
  return { sections, acts }
}

function agingSections(m: DiagInput['metrics'][number]): { sections: DiagNode['sections']; acts: Act[] } {
  const p = m.product
  const left = p.shelfLife - m.oldestAge
  const lots = m.batches.toSorted((a, b) => a.daysToExpiry - b.daysToExpiry).slice(0, 3)
  const risk = (m.nearExpiryQty + m.expiredQty) * p.cost
  const sections: DiagNode['sections'] = [
    {
      h: 'Hạn dùng còn lại của các lô',
      body: [
        left > 0 ? `Lô cũ nhất còn ${W(`${fmtInt(left)} ngày`)} trên hạn dùng ${p.shelfLife} ngày.` : `Lô cũ nhất đã ${HOT('vượt hạn dùng')} ${fmtInt(-left)} ngày.`,
        lots.length ? `Ba lô gần hết hạn nhất: ${lots.map((b) => `nhập ${b.receivedOn.split('-').reverse().join('/')}, ${fmtInt(b.qty)} ${p.unit}, ${b.daysToExpiry >= 0 ? `còn ${b.daysToExpiry} ngày` : `quá hạn ${-b.daysToExpiry} ngày`}`).join('; ')}.` : '',
      ].filter(Boolean),
    },
    {
      h: 'Giá trị đang bị đe dọa',
      body: [
        `${fmtInt(m.nearExpiryQty)} ${p.unit} cận date và ${fmtInt(m.expiredQty)} ${p.unit} quá hạn, tổng ${HOT(money(risk))} theo giá vốn. Quá hạn là mất trắng toàn bộ; xả sớm trong giai đoạn cận date (ví dụ giảm 20–30%) thường giữ lại phần lớn giá trị, nên mỗi ngày trì hoãn làm lựa chọn rẻ dần biến mất.`,
      ],
    },
  ]
  const acts: Act[] = [
    { when: '48h', owner: OWNER.AGING, text: `Soát và gắn nhãn các lô cận date/quá hạn của ${p.sku}; tách phần quá hạn khỏi tồn khả dụng, lập biên bản.`, kpi: '0 đơn vị quá hạn nằm trong tồn khả dụng' },
    { when: '7d', owner: OWNER.AGING, text: `Xả lô cận date (ưu tiên kênh tiêu thụ nhanh); đặt quy tắc FEFO khi soạn hàng ${p.sku}.`, kpi: 'Lô cận date về 0 trước ngày hết hạn' },
    { when: '30d', owner: OWNER.AGING, text: `Giảm quy cách nhập ${p.sku} để tồn không vượt ${Math.max(30, Math.round(p.shelfLife * 0.3))} ngày bán.`, kpi: KPI.AGING },
  ]
  return { sections, acts }
}

// ---------- 3) Hành động mặc định cho nút khác ----------
function defaultActs(n: DiagNode): Act[] {
  if (!n.action) return []
  const t = topicOf(n.id)
  return [{ when: n.id.startsWith('otd') || n.id.startsWith('log') ? '7d' : '30d', owner: OWNER[t], text: n.action, kpi: KPI[t] }]
}

// ---------- Hàm chính ----------
export function deepen(inp: DiagInput, issues: Issue[], overviewChart?: { chart: ChartSpec; notes: string[] }) {
  const bySku = new Map(inp.metrics.map((m) => [m.product.sku, m]))
  for (const issue of issues) {
    const nodes = walk(issue.root)
    for (const n of nodes) {
      if (n.chart) {
        const extra = chartInsight(n.chart)
        if (extra) n.chartNote = [...(n.chartNote ?? []), extra]
      }
      const sku = bySku.get(n.trail[n.trail.length - 1])
      if (n.children.length) {
        const kids = n.children.map((c) => c.brief)
        n.sections = [
          ...(n.sections ?? []),
          {
            h: 'Vì sao đi sâu tiếp vào các mục dưới',
            body: [
              `Báo cáo chỉ đi tiếp vào ${n.children.length > 1 ? `${n.children.length} phần` : 'phần'} đóng góp lớn nhất: ${kids.join('; ')}. Các phần còn lại mỗi phần dưới ngưỡng chọn nên xử lý riêng sẽ tốn công hơn so với kết quả, và thường tự cải thiện khi cơ chế chung được sửa. Đây là cách giữ cho phân tích đủ sâu mà không dàn trải.`,
            ],
          },
        ]
      }
      let d: { sections: DiagNode['sections']; acts: Act[] } | null = null
      if (!n.children.length && sku) {
        if (n.id.startsWith('stk.4')) d = stockoutSections(sku, inp)
        else if (n.id.startsWith('dead.4')) d = stuckSections(sku)
        else if (n.id.startsWith('age.4')) d = agingSections(sku)
      }
      if (d) {
        n.sections = [...(n.sections ?? []), ...(d.sections ?? [])]
        n.acts = d.acts
      } else if (!n.acts) {
        n.acts = defaultActs(n)
      }
      if (n.id.startsWith('log.3.fee') || n.id.startsWith('otd.2')) {
        n.sections = [
          ...(n.sections ?? []),
          {
            h: 'Cách đọc kết quả và bước kiểm chứng',
            body: [
              n.id.startsWith('otd.2')
                ? `Số liệu dừng ở cấp tuyến vì dữ liệu không ghi nhà xe hoặc điểm dừng. Để biết chính xác trễ ở khâu nào cần đối chiếu ${B('giờ xuất phát, giờ bàn giao')} của từng chuyến trễ với nhà vận chuyển, sau đó so với lịch hẹn nhận hàng.`
                : `Mức tăng của từng loại phí là cấp chi tiết nhất có trong dữ liệu. Bước kiểm chứng: đối chiếu hóa đơn thực tế với bảng giá hợp đồng cho đúng loại phí này; nếu khớp hợp đồng thì đàm phán lại, nếu lệch thì yêu cầu hoàn/điều chỉnh.`,
            ],
          },
        ]
      }
    }
    issue.conclusion = conclude(issue, inp, nodes)
  }
  const links = crossLinks(inp, issues)
  const note = overviewChart ? chartInsight(overviewChart.chart) : null
  return { links, overviewNote: note }
}

function conclude(issue: Issue, inp: DiagInput, nodes: DiagNode[]): Issue['conclusion'] {
  const leaves = nodes.filter((n) => !n.children.length && n.level > 1)
  const acts = nodes.flatMap((n) => n.acts ?? [])
  const first = acts.filter((a) => a.when === '48h')
  const t = issue.topic
  const out: NonNullable<Issue['conclusion']> = []
  out.push({
    h: 'Chuỗi phân tích đã đi qua',
    body: [
      `Từ cấp tổng (${B(issue.root.title)}) báo cáo tách ${nodes.filter((n) => n.level === 2).length ? 'theo chiều phân tích lớn nhất, rồi' : ''} đi sâu qua ${nodes.length - 1} mục cho tới ${leaves.length} điểm dừng: ${leaves.map((l) => B(l.trail.slice(-1)[0])).join(', ') || 'chỉ ở cấp tổng'}. Mỗi điểm dừng là nơi không còn chiều dữ liệu nào để tách tiếp.`,
    ],
  })
  let impact = ''
  const ms = inp.metrics
  if (t === 'STOCKOUT') {
    const risk = ms.filter((m) => m.class !== 'DEAD' && m.reorderPoint > 0 && m.onHand <= m.reorderPoint)
    impact = `Đặt đủ cho ${risk.length} SKU dưới ROP cần ${B(money(sum(risk, (m) => m.suggestOrder * m.product.cost)))}; đổi lại bảo vệ ${W(money(sum(risk, (m) => m.outValue)))} giá trị xuất kho của kỳ phân tích.`
  } else if (t === 'DEADSTOCK') {
    const stuck = ms.filter((m) => m.class === 'SLOW' || m.class === 'DEAD')
    const v = sum(stuck, (m) => m.value)
    impact = `Nếu xả toàn bộ nhóm này ở 70% giá vốn (kịch bản minh họa) sẽ thu hồi khoảng ${B(money(v * 0.7))} và chịu lỗ ${money(v * 0.3)}; cùng lúc bỏ chi phí giữ hàng ước tính ${W(`${money(v * 0.2)}/năm`)} (giả định 20%).`
  } else if (t === 'AGING') {
    const r = sum(ms, (m) => (m.nearExpiryQty + m.expiredQty) * m.product.cost)
    impact = `Giá trị hàng cận date và quá hạn khoảng ${HOT(money(r))} theo giá vốn; xử lý trong tuần này giữ lại được phần lớn giá trị.`
  } else {
    impact = 'Tiết kiệm kỳ vọng bằng phần chi phí tăng đã chỉ ra ở các điểm dừng nếu đàm phán đưa đơn giá về mức kỳ trước; với giao hàng trễ, lợi ích là độ tin cậy lịch nhận hàng và giảm đứt hàng do hàng về muộn.'
  }
  out.push({ h: 'Tác động định lượng', body: [impact] })
  out.push({
    h: 'Việc cần làm trước',
    body: [first.length ? `Có ${B(`${first.length} việc`)} cần làm trong 48 giờ, quan trọng nhất: ${first[0].text}` : acts.length ? `Việc đầu tiên: ${acts[0].text}` : 'Chưa phát sinh hành động cụ thể.', `Chỉ tiêu theo dõi: ${KPI[t]}.`],
  })
  return out
}

function crossLinks(inp: DiagInput, issues: Issue[]): { h: string; body: string[] }[] {
  const has = (id: string) => issues.some((i) => i.id === id)
  const out: { h: string; body: string[] }[] = []
  const ms = inp.metrics
  const stuck = ms.filter((m) => m.class === 'SLOW' || m.class === 'DEAD')
  const stuckVal = sum(stuck, (m) => m.value)
  const risk = ms.filter((m) => m.class !== 'DEAD' && m.reorderPoint > 0 && m.onHand <= m.reorderPoint)
  const need = sum(risk, (m) => m.suggestOrder * m.product.cost)
  if (has('stk') && has('dead') && stuckVal > 0) {
    out.push({
      h: 'Vốn đang nằm sai chỗ',
      body: [`Kho vừa giữ ${HOT(money(stuckVal))} trong hàng chậm, vừa thiếu hàng ở ${B(`${risk.length} SKU`)} cần ${W(money(need))} để đặt bổ sung. ${need <= stuckVal ? `Chỉ cần giải phóng ${W(pc(need / stuckVal))} vốn đọng là đủ tài trợ cho toàn bộ đơn bổ sung, tức không cần thêm vốn mới mà chỉ cần ${B('chuyển vốn từ hàng không bán sang hàng đang bán')}.` : 'Vốn giải phóng từ hàng chậm không đủ bù toàn bộ nhu cầu đặt thêm, nên cần ưu tiên theo doanh số bị đe dọa.'} Hai vấn đề vì thế nên được xử lý cùng một kế hoạch.`],
    })
  }
  if (has('dead') && has('age')) {
    const both = ms.filter((m) => (m.class === 'SLOW' || m.class === 'DEAD') && (m.ageBuckets[3] ?? 0) + (m.ageBuckets[4] ?? 0) > 0)
    out.push({
      h: 'Hàng chậm cũng là hàng già',
      body: [`${B(`${both.length} SKU`)} đồng thời thuộc nhóm slow/không luân chuyển và có tồn trên 90 ngày, giá trị ${W(money(sum(both, (m) => (m.ageBuckets[3] ?? 0) + (m.ageBuckets[4] ?? 0))))}. Đây là phần ${HOT('rủi ro hết hạn lớn nhất')}: xử lý chúng giải quyết cả vấn đề vốn đọng lẫn tuổi tồn, nên đặt lên đầu danh sách xả hàng.`],
    })
  }
  if ((has('otd') || has('log')) && has('stk')) {
    const longLt = risk.filter((m) => m.product.leadTime >= 10)
    out.push({
      h: 'Vận chuyển ảnh hưởng thế nào tới thiếu hàng',
      body: [`${B(`${longLt.length} trong ${risk.length}`)} SKU dưới ROP có lead time từ 10 ngày trở lên. Khi chuyến hàng trễ, lead time thực tế dài hơn mức đã dùng để tính ROP, nên điểm đặt hàng lại bị đặt quá thấp và SKU chạm ngưỡng muộn. Cải thiện tỉ lệ đúng hạn vì vậy cũng làm giảm nguy cơ đứt hàng mà không cần tăng tồn.`],
    })
  }
  const order = issues.map((i, k) => `${k + 1}. ${i.title} (${i.severity === 'bad' ? 'nghiêm trọng' : i.severity === 'watch' ? 'theo dõi' : 'ổn định'})`).join('; ')
  if (issues.length) out.push({ h: 'Thứ tự xử lý đề xuất', body: [`Xếp theo mức nghiêm trọng rồi quy mô ảnh hưởng: ${order}. Vấn đề đứng trước làm mất doanh số hoặc vốn nhanh hơn nên cần làm trước; vấn đề đứng sau có thể xử lý song song nếu có người phụ trách riêng.`] })
  return out
}

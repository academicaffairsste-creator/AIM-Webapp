/**
 * Dịch chữ tiếng Anh của giao diện sang tiếng Việt (LOGIC THUẦN, không React/DOM).
 * Nguyên tắc: dịch được thì dịch, KHÔNG dịch được thì để nguyên tiếng Anh – nhất là từ chuyên ngành.
 * Thứ tự: (1) cụm từ khớp nguyên văn (PHRASES) → (2) mẫu có số (PATTERNS) → (3) chuỗi có dấu " | " hoặc " · " thì dịch từng đoạn
 * → (4) thay từng thuật ngữ trong GLOSSARY, phần còn lại giữ nguyên. Chữ đã có dấu tiếng Việt thì không đụng tới.
 * Thuật ngữ trong KEEP không bao giờ bị dịch. Chạy hoàn toàn trong trình duyệt, không gọi dịch vụ bên ngoài.
 * Thêm chữ tiếng Anh mới vào giao diện → thêm bản dịch vào PHRASES (nếu không, chữ đó hiện nguyên tiếng Anh khi bật VI).
 */

/** Giữ nguyên tiếng Anh: tên trang, từ viết tắt chuyên ngành, tên riêng, đơn vị */
export const KEEP = [
  'StockWise', 'FMCG', 'SKU', 'SKUs', 'FIFO', 'FEFO', 'ROP', 'DOH', 'ABC', 'GMT+7', 'PDF', 'Word', 'CSV', 'VND', 'AC',
  'Air', 'Road', 'Sea', 'All', 'Dashboard', 'Inventory', 'Transactions', 'Alerts', 'Settings', 'Admin', 'IBCS', 'KPI', 'PO', 'SO',
]

/** Cụm từ khớp NGUYÊN VĂN (đã bỏ khoảng trắng đầu/cuối) */
export const PHRASES: Record<string, string> = {
  // --- Chung / điều hướng
  'Sign in': 'Đăng nhập',
  'Sign In': 'Đăng nhập',
  'Sign out': 'Đăng xuất',
  'No access': 'Không có quyền truy cập',
  // --- Trang chủ
  'Ho Chi Minh City': 'TP. Hồ Chí Minh',
  Dawn: 'Bình minh',
  Daytime: 'Ban ngày',
  Dusk: 'Hoàng hôn',
  Night: 'Ban đêm',
  'Cargo keeps moving': 'Hàng hóa luôn lưu thông',
  'Business keeps growing': 'Doanh nghiệp luôn phát triển',
  'Inventory control and smart alerts': 'Kiểm soát tồn kho và cảnh báo thông minh',
  'for FMCG supply chains, from warehouse to shelf': 'cho chuỗi cung ứng FMCG, từ kho đến kệ hàng',
  'Express air cargo for urgent, high-value and time-sensitive FMCG shipments.': 'Vận chuyển hàng không nhanh cho các lô FMCG khẩn cấp, giá trị cao và nhạy cảm về thời gian.',
  'Domestic trucking from warehouses to distributors and retail shelves.': 'Vận tải đường bộ nội địa từ kho đến nhà phân phối và kệ bán lẻ.',
  'Container shipping on key international lanes at the lowest unit cost.': 'Vận chuyển container trên các tuyến quốc tế chính với chi phí đơn vị thấp nhất.',
  'Global flows': 'Dòng chảy toàn cầu',
  'Connecting warehouses and markets': 'Kết nối kho hàng và thị trường',
  'Every product group moves at its own pace. StockWise separates fast movers, slow movers and dead stock so your capital never sits idle in the warehouse.':
    'Mỗi nhóm hàng luân chuyển theo nhịp riêng. StockWise tách riêng hàng fast moving, slow moving và hàng không luân chuyển để vốn của bạn không nằm im trong kho.',
  'Fast moving': 'Fast moving',
  Medium: 'Trung bình',
  'Slow & non-moving': 'Slow và không luân chuyển',
  'View inventory by category': 'Xem tồn kho theo nhóm hàng',
  'How it works': 'Cách hoạt động',
  'A simple path': 'Một lộ trình đơn giản',
  'to bigger decisions': 'để đi tới quyết định lớn hơn',
  Record: 'Ghi nhận',
  'Log inbound and outbound slips or import CSV by batch.': 'Ghi phiếu nhập, phiếu xuất hoặc import CSV theo lô.',
  Analyze: 'Phân tích',
  'Turnover, stock age and safety stock, recalculated daily.': 'Vòng quay, tuổi tồn kho và tồn kho an toàn, tính lại mỗi ngày.',
  Alert: 'Cảnh báo',
  'Early warnings for stockouts, overstock and near-expiry lots.': 'Cảnh báo sớm về hết hàng, tồn dư và lô cận date.',
  Recommend: 'Khuyến nghị',
  'Reorder and clearance actions for every SKU and category.': 'Hành động đặt hàng lại và xả hàng cho từng SKU và nhóm hàng.',
  'Inventory management for FMCG supply chains': 'Quản trị tồn kho cho chuỗi cung ứng FMCG',
  // --- Đăng nhập
  'Supply chain · Inventory': 'Chuỗi cung ứng · Tồn kho',
  'Welcome back': 'Chào mừng bạn',
  'to your': 'trở lại với',
  'supply chain.': 'chuỗi cung ứng.',
  'Sign in to track stock, record slips and act on alerts – all in one place.': 'Đăng nhập để theo dõi tồn kho, ghi phiếu và xử lý cảnh báo – tất cả trong một nơi.',
  // --- Dashboard
  'Stock and transport overview': 'Tổng quan tồn kho và vận tải',
  'Stock value, turnover and shipments across Air, Road and Sea': 'Giá trị tồn, vòng quay và chuyến hàng theo Air, Road và Sea',
  'Analysis report': 'Báo cáo phân tích',
  'Choose focus': 'Chọn định hướng',
  'Choose findings': 'Chọn đầu mục',
  Preview: 'Xem trước',
  'Goods flow': 'Dòng hàng',
  'Units per week': 'Số đơn vị mỗi tuần',
  'Upcoming runs': 'Các chuyến sắp chạy',
  'Next departures': 'Các chuyến khởi hành tới',
  'Logistics cost breakdown': 'Cơ cấu chi phí logistics',
  Schedule: 'Lịch chạy',
  'Recent shipments': 'Các chuyến gần đây',
  'Latest departures across all modes': 'Các chuyến khởi hành mới nhất trên mọi phương thức',
  'Top lanes': 'Tuyến chính',
  'by volume': 'theo sản lượng',
  'all modes': 'mọi phương thức',
  'Transport mode': 'Phương thức vận tải',
  Purchasing: 'Mua hàng',
  'Purchase discounts': 'Chiết khấu mua hàng',
  'Discount trend': 'Xu hướng chiết khấu',
  'Top suppliers': 'Nhà cung cấp hàng đầu',
  'By category': 'Theo nhóm hàng',
  'Inventory health': 'Sức khỏe tồn kho',
  'Portfolio mix by movement speed': 'Cơ cấu SKU theo tốc độ luân chuyển',
  'Turnover by category': 'Vòng quay theo nhóm hàng',
  'Turns per year': 'Vòng quay mỗi năm',
  'Stock age': 'Tuổi tồn kho',
  'stock value by days in storage (FIFO)': 'giá trị tồn theo số ngày lưu kho (FIFO)',
  'VND (columns), % (line)': 'VND (cột), % (đường)',
  '% of SKUs': '% số SKU',
  Warehouse: 'Kho',
  'Warehouse operations': 'Vận hành kho',
  'Slips per day': 'Số phiếu mỗi ngày',
  'Slip lines': 'Số dòng phiếu',
  'Top moving SKUs': 'SKU xuất nhiều nhất',
  'Units picked out': 'Số đơn vị đã xuất',
  // --- Inventory
  'Fast/slow classification, ABC, safety stock, reorder point and stock age for every SKU. Select a row to see its batches and recommendations.':
    'Phân loại fast/slow, ABC, tồn kho an toàn, điểm đặt hàng lại và tuổi tồn cho từng SKU. Chọn một dòng để xem các lô và khuyến nghị.',
  'Quick filters': 'Bộ lọc nhanh',
  'Filter by category, movement speed and status': 'Lọc theo nhóm hàng, tốc độ luân chuyển và trạng thái',
  'Add new SKU': 'Thêm SKU mới',
  Recommendations: 'Khuyến nghị',
  'Stock level, last 90 days': 'Mức tồn kho 90 ngày gần nhất',
  'Against safety stock and reorder point': 'So với tồn kho an toàn và điểm đặt hàng lại',
  'Batches on hand (FIFO)': 'Các lô đang tồn (FIFO)',
  // --- Transactions
  'Stock movements': 'Biến động kho',
  'Create goods receipts and goods issues with many products per slip – totals are calculated automatically and every slip can be downloaded as PDF or Word.':
    'Tạo phiếu nhập kho và phiếu xuất kho với nhiều sản phẩm trên mỗi phiếu – tổng tiền tự tính và mọi phiếu đều tải được dạng PDF hoặc Word.',
  'Create a slip': 'Tạo phiếu',
  'Opens a form for many products at once – the slip number is generated automatically': 'Mở biểu mẫu nhập nhiều sản phẩm cùng lúc – số phiếu tự sinh',
  'Slip history': 'Lịch sử phiếu',
  'Reopen any slip to download it as PDF or Word for printing and signing': 'Mở lại bất kỳ phiếu nào để tải PDF hoặc Word, in và ký',
  'Recent movements': 'Phát sinh gần đây',
  'Goods issue': 'Phiếu xuất kho',
  'Issue a customer order in one slip – pick products from stock, the value is calculated automatically.': 'Xuất một đơn khách hàng trong một phiếu – chọn sản phẩm từ tồn kho, giá trị tự tính.',
  'Pick products from stock – value calculated automatically at cost': 'Chọn sản phẩm từ tồn kho – giá trị tự tính theo giá vốn',
  'Goods receipt': 'Phiếu nhập kho',
  'One supplier, many products – total calculated automatically': 'Một nhà cung cấp, nhiều sản phẩm – tổng tiền tự tính',
  // --- Alerts
  'Today’s action list': 'Danh sách việc cần làm hôm nay',
  'critical SKUs,': 'SKU nghiêm trọng,',
  'to watch. Every alert comes with a concrete recommended action.': 'SKU cần theo dõi. Mỗi cảnh báo đều kèm hành động đề xuất cụ thể.',
  'Reorder suggestions': 'Đề xuất đặt hàng',
  'Alert list': 'Danh sách cảnh báo',
  // --- Settings
  'Tune to your policy': 'Điều chỉnh theo chính sách của bạn',
  'Every metric recalculates instantly when you change a parameter.': 'Mọi chỉ số tính lại ngay khi bạn đổi một tham số.',
  'Analysis parameters': 'Tham số phân tích',
  Data: 'Dữ liệu',
  Formulas: 'Công thức',
}

const DAY_WEEK = (u: string) => (u.toLowerCase().startsWith('week') ? 'tuần' : 'ngày')

/** Mẫu có số / biến: [biểu thức, hàm dựng chuỗi] */
export const PATTERNS: Array<[RegExp, (...m: string[]) => string]> = [
  [/^[Ll]ast (\d+) (days|weeks)$/, (_m, n, u) => `${n} ${DAY_WEEK(u)} gần nhất`],
  [/^AC,? last (\d+) (days|weeks)$/, (_m, n, u) => `AC ${n} ${DAY_WEEK(u)} gần nhất`],
  [/^AC,? (\d+) (days|weeks)$/, (_m, n, u) => `AC, ${n} ${DAY_WEEK(u)}`],
  [/^Δ vs\. previous (\d+) days$/, (_m, n) => `Δ so với ${n} ngày trước`],
  [/^(\d[\d.,]*) SKUs$/, (_m, n) => `${n} SKU`],
  [/^(\d[\d.,]*) SKUs to replenish$/, (_m, n) => `${n} SKU cần bổ sung`],
  [/^(\d[\d.,]*) in$/, (_m, n) => `${n} nhập`],
  [/^(\d[\d.,]*) out$/, (_m, n) => `${n} xuất`],
  [/^slow < (\d+)$/, (_m, n) => `slow < ${n}`],
  [/^Showing the latest (\d[\d.,]*) lines$/, (_m, n) => `Hiển thị ${n} dòng mới nhất`],
  [/^Shelf life (\d+) days$/, (_m, n) => `Hạn dùng ${n} ngày`],
  [/^Lead time (\d+)±(\d+) days$/, (_m, a, b) => `Lead time ${a}±${b} ngày`],
  [/^total ≈ (.+) \(up to order-up-to level\)$/, (_m, v) => `tổng ≈ ${v} (đến mức order-up-to)`],
]

/** Thuật ngữ dịch từng phần (khi không có cụm khớp nguyên văn); khoá viết thường. Chỉ gồm từ an toàn, ít gây nghĩa lạ. */
export const GLOSSARY: Record<string, string> = {
  'safety stock': 'tồn kho an toàn',
  'reorder point': 'điểm đặt hàng lại',
  'stock age': 'tuổi tồn kho',
  turnover: 'vòng quay',
  suppliers: 'nhà cung cấp',
  supplier: 'nhà cung cấp',
  categories: 'nhóm hàng',
  category: 'nhóm hàng',
  shipments: 'chuyến hàng',
  shipment: 'chuyến hàng',
  warehouse: 'kho',
  slips: 'phiếu',
  slip: 'phiếu',
  days: 'ngày',
  weeks: 'tuần',
  total: 'tổng',
}

const VN_CHARS = /[àáâãèéêìíòóôõùúýăđĩũơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i
const SEP = /(\s*[|·]\s*)/
const WORD_CHARS = /[A-Za-z]/

function esc(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function glossaryPass(text: string): string {
  let out = text
  for (const k of Object.keys(GLOSSARY).sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`(^|[^A-Za-z0-9’'+])${esc(k)}(?![A-Za-z0-9’'+])`, 'gi')
    out = out.replace(re, (_m, pre: string) => pre + GLOSSARY[k])
  }
  return out
}

/** Dịch một đoạn chữ. Không dịch được thì trả lại NGUYÊN BẢN. */
export function translateEn(text: string): string {
  const t = text.trim()
  if (!t || !WORD_CHARS.test(t)) return text
  if (KEEP.includes(t)) return text
  const exact = PHRASES[t]
  if (exact !== undefined) return exact
  for (const [re, fn] of PATTERNS) {
    const m = t.match(re)
    if (m) return fn(...m)
  }
  // "A | B · C": dịch từng đoạn, giữ nguyên dấu phân cách
  const parts = t.split(SEP)
  if (parts.length > 1) {
    return parts.map((p, i) => (i % 2 === 1 || !p.trim() ? p : translateEn(p))).join('')
  }
  // đoạn đã là tiếng Việt (có dấu) thì không đụng tới
  return VN_CHARS.test(t) ? text : glossaryPass(t)
}

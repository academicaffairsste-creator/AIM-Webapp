# CLAUDE.md

Hướng dẫn cho Claude Code khi làm việc trong dự án **StockWise** – web app quản trị xuất nhập tồn FMCG.

## Mục tiêu sản phẩm
Quản trị xuất nhập tồn cho hàng FMCG trong chuỗi cung ứng:
- Phân loại **fast / slow / không luân chuyển** (theo vòng quay) và **ABC** (theo giá trị xuất).
- Tính **tuổi tồn kho** (FIFO theo lô), **tồn kho an toàn**, **điểm đặt hàng lại (ROP)**, **vòng quay**, **DOH**.
- **Cảnh báo + khuyến nghị** cho từng SKU và từng nhóm hàng; đề xuất đặt hàng.

## Lệnh
```bash
npm run dev       # chạy dev server (http://localhost:5173)
npm run build     # tsc --noEmit + vite build (phải xanh trước khi báo hoàn thành)
npm run preview   # chạy bản build (http://localhost:4173)
```
Người dùng tự mở web bằng **`Mo-StockWise.bat`** (bấm đúp): đã chạy → chỉ mở trình duyệt; chưa chạy → `npm run dev
--port 5173 --strictPort --open`. Giữ cổng 5173 cố định (file .bat kiểm tra cổng này).

## Công nghệ
Vite 8 · React 19 · TypeScript (strict) · Recharts · lucide-react. Không có backend; dữ liệu lưu `localStorage`
(khoá `stockwise.v1`, `stockwise.settings.v1`, `stockwise.theme` = auto|light|dark). Không dùng thư viện router/CSS framework.

## Giờ GMT+7 & sáng/tối (`src/state/scene.tsx`)
- Giờ Việt Nam GMT+7 (tính `Date.now() + 7h`, đọc bằng `getUTC*`, không phụ thuộc múi giờ máy). 4 buổi:
  `dawn` 05–07 · `day` 07–17 · `dusk` 17–19 · `night` 19–05. Gắn lên `<html data-phase data-theme>`.
- Buổi chỉ dùng cho: chế độ sáng/tối tự động + đồng hồ "TP. Hồ Chí Minh · HH:MM GMT+7" trên hero.
  **Ảnh/bầu trời đổi theo giờ đã BỎ (2026-11-20)** – người dùng sẽ dùng video nền. Không thêm lại trừ khi được yêu cầu.
- Nền hero = video `public/videos/hero.mp4` (+ `hero-poster.jpg`) qua `src/components/HeroVideo.tsx`: tự chạy, tắt
  tiếng, lặp, có nút tạm dừng; giảm chuyển động → không tự chạy; thiếu file → khung trống ghi đường dẫn.
- Theme mặc định `auto` (sáng cho dawn/day, tối cho dusk/night); `HelmSwitch` (viên nhộng kính mờ, núm bánh lái trượt + quay nửa vòng) chỉnh tay,
  nút la bàn "Tự động" trả về auto. Script inline trong `index.html` đặt theme trước khi vẽ (chống nháy) – sửa
  ngưỡng giờ phải sửa CẢ `scene.tsx` lẫn script này.
- Bố cục trang chủ KHÔNG đổi theo sáng/tối: nav + hero + mục bản đồ luôn tối (token ghi đè trong
  `.frame.is-home .nav, .hero, .flows`), khối quy trình luôn sáng (`--paper`) – đúng ảnh mẫu. Sáng/tối chỉ đổi
  nền trang và các trang bên trong. (Lỗi cũ: chế độ sáng từng đảo màu 2 khối này.)
- Xem thử một buổi (theme tự động): `?phase=dawn|day|dusk|night` trên URL.

## Cấu trúc
```
src/
  main.tsx          điểm khởi động: SceneProvider → StoreProvider → AuthProvider → App; nạp styles/index.css
  App.tsx           trang chủ = landing tràn màn hình (nav đè video); trang nghiệp vụ = AppShell; lazy-load (`loaders`)
  core/             LOGIC THUẦN (không React, không DOM)
    types.ts        kiểu dữ liệu (Product, Txn, Settings, SkuMetrics…)
    engine.ts       TOÀN BỘ công thức tồn kho – không đặt công thức ở chỗ khác
    logistics.ts    vận tải Air/Road/Sea: tuyến, chuyến (MẪU, suy ra từ phiếu), chi phí theo loại phí, lịch chạy
    seed.ts         dữ liệu mẫu 86 SKU / 10 nhóm / 26 NCC (SUPPLIERS + chính sách chiết khấu) × 200 ngày (PRNG có seed)
    discount.ts     phân tích chiết khấu mua hàng (từ phiếu IN có listPrice/discountPct)
    tables.ts       dựng bảng FACT/DIM (star schema) + toCSV + manifest – dùng chung cho script export và dev sync
    slips.ts        gom Txn cùng số chứng từ thành phiếu nhập/xuất, số phiếu tự sinh PN-/PX-yymmdd-nnn
    numwords.ts     đọc số tiền thành chữ tiếng Việt · company.ts thông tin đơn vị in trên phiếu
    format.ts       định dạng số/ngày (Intl), tiện ích ngày
  state/            TRẠNG THÁI & ĐIỀU HƯỚNG (React context / hook)
    store.tsx       dữ liệu (khoá `stockwise.v2`) + tham số (localStorage), tính metrics bằng useMemo; DEV: đồng bộ CSV về data/raw
    auth.tsx        3 tài khoản + quyền (Perm), `useAuth().can()/canPage()`; phiên ở `stockwise.session.v1`
    scene.tsx       giờ GMT+7, buổi, sáng/tối tự động
    router.ts       router băm (#/page?param=…), URL giữ bộ lọc và SKU đang mở
  components/       AppShell (thanh bên + thanh trên), StatCard (+Sparkline SVG), MiniCalendar,
                    ui (badge, card, tooltip, CSV), feedback (Toast, Sheet=<dialog>, useCountUp),
                    ImageSlot/ThemedImageSlot, HeroVideo, HelmSwitch, CommandPalette (Ctrl/⌘+K), StockChart (lazy),
                    RoleSections (DiscountSection / WarehouseSection – chỉ Dashboard import)
  export/           tạo file phiếu PDF (pdfmake) / Word (docx) theo mẫu design/template – chỉ tải khi bấm
  pages/            Home, Login, Dashboard (route "analytics"), Inventory, Transactions, Alerts, SettingsPage
                    (trang Nhóm hàng ĐÃ BỎ 2026-11-22 – thay bằng "Quick filters" trong Tồn kho)
  styles/
    index.css       nạp các file dưới THEO THỨ TỰ cascade – thêm file mới thì chèn đúng chỗ
    tokens.css      biến màu/chữ/easing, chế độ sáng, `--gutter`
    base.css · layout.css · home.css · helm-switch.css · components.css · shell.css · dashboard.css · overlays.css
    interactions.css (hover + giảm chuyển động – phải sau các file trên) · responsive.css (cuối cùng)
    palette.ts      màu cho biểu đồ Recharts (khớp tokens.css)
public/images/      ảnh người dùng bổ sung (card-*, banner-*, map-1..3.jpg – xem README.txt); gốc trong design/anh-goc/{Air,Road,Sea,Map}
public/videos/      video nền hero (hero.mp4, hero-poster.jpg – xem README.txt)
docs/               tài liệu dự án: README.md (danh mục + trạng thái), StockWise.docx
design/             reference/ (ẢNH MẪU THIẾT KẾ reference.png – không sửa, không xoá; IBCS - Standard.docx) · wireframes/ (wireframe HTML – chưa có)
                    template/ (mẫu phiếu Purchase Order người dùng gửi) · anh-goc/ (ảnh, video gốc của chủ dự án: Air, Road, Sea, Map, video hero)
docs/bai-giang/          CHỈ CÓ Ở PROJECT NÀY, không thuộc app: bộ prompt dạy tạo web app (xem mục "Bộ prompt" bên dưới); học viên KHÔNG tạo thư mục này
data/raw/           bảng dim_*/fact_* (CSV) + _manifest.json · data/backup/ bản sao lưu mới nhất (xem data/README.md)
scripts/            export-data.ts (npm run data:export) · backup-data.mjs (data:backup) · schedule-backup.ps1 (data:schedule)
.claude/skills/     skill đã cài (xem bên dưới)

Quy ước: `core/` không được import từ `state/`, `components/`, `pages/`. Không tạo lại `src/lib/` hay `styles.css` đơn.
`dist/` là bản build (đã có trong .gitignore) – không sửa tay.
```

## Chân trang (2026-12-10, `components/SiteFooter.tsx`)
- Dùng ở trang chủ và cuối vùng nội dung mọi trang nghiệp vụ (`compact`). Hàng trên: dòng giới thiệu + "StockWise / FMCG"; hàng dưới: dải chứng nhận
  (Vietnam Top Brands 2025 · D-U-N-S · IEEE Computer Society Partner) bên trái, logo StartTrain dưới bên phải.
- Mỗi ảnh 2 bản: `footer-badges-light.png` / `logo-starttrain-light.png` (xanh đậm, nền sáng) và `-dark` (trắng, nền tối);
  CSS `.only-light/.only-dark` ẩn hiện theo `html[data-theme]`. Logo gốc ở `design/logo/` (_4 màu ngang, _3 trắng ngang).
- Web KHÔNG dùng font Quicksand (chỉ Oswald, Inter, Playfair Display).

## Rà giao diện "unslop" (2026-12-10)
- Màu chỉ dùng khi mang nghĩa: ô biểu tượng `StatCard` trung tính (bỏ sparkline – thẻ = nhãn · số · độ lệch "so với 30 ngày trước");
  `.badge` = chấm màu + chữ trầm (chỉ `critical` chữ đỏ); "Upcoming runs"/"Top lanes" chỉ tô nhãn khi cần chú ý (Hôm nay / đúng hạn < 90%),
  còn lại chữ `.when`; trạng thái chuyến chỉ "Trễ" có màu. Logo thanh bên, avatar, thẻ "Dữ liệu mẫu" bỏ gradient.
- Dashboard: tiêu đề "Stock and transport overview" (bỏ lời chào theo giờ). Phần giữa là HAI CỘT so le (`.dash-cols` > `.dash-col`: trái Goods flow · Cost · Recent shipments; phải Upcoming · Schedule · Top lanes),
  thẻ cuối mỗi cột giãn (`flex:1`) nên hai cột cao bằng nhau, không còn ô trống. Các cặp thẻ còn lại dùng `.dash-grid.is-fill` + `.chart-fill` (biểu đồ giãn theo chiều cao).
  Logistics cost: 4 ô tổng thành 1 hàng trên, thanh bên dưới. Thêm thẻ vào Dashboard → giữ hai cột cân bằng, không để khoảng trống.
- Inventory: bảng `table-inv` đệm gọn + cột Phân loại 1 dòng → vừa 1440px. Alerts: bỏ nhãn phân loại trùng ý với tiêu đề cảnh báo.
- Tiêu đề/câu ngắn không có dấu chấm cuối (đã sửa hero trang chủ + PHRASES tương ứng).

## Báo cáo phân tích PDF (2026-12-21, `core/diagnose.ts`, `export/report.ts`, `components/ReportDialog.tsx`)
- Nút **Analysis report** ở hàng bộ lọc Dashboard → hộp thoại 4 bước: **Choose focus** (chọn định hướng: vốn đọng hàng chậm / nguy cơ thiếu hàng / tuổi tồn & hạn dùng / chi phí & giao hàng) →
  **Analyze** (hiện nhật ký các bước) → **Choose findings** (cây đầu mục có checkbox, chọn con kéo cha, chọn cha kéo con) → **Preview** + Tải PDF. Chưa chọn đầu mục thì không dựng/tải được.
- Engine `core/diagnose.ts` là LOGIC THUẦN theo QUY TẮC (KHÔNG phải LLM, không gọi dịch vụ ngoài; UI có ghi rõ). Đi từ tổng quan → vấn đề ở cấp tổng → breakdown (nhóm hàng/NCC/phương thức/tuyến/SKU/loại phí)
  vào phần đóng góp lớn nhất, DỪNG khi phân bố phẳng hoặc tới cấp SKU/loại phí (ghi lý do dừng + hành động), rồi mới sang vấn đề khác. Muốn dùng LLM thật → cần backend (vd. Supabase edge function), chưa có.
- `core/deepen.ts` chạy SAU khi dựng cây: thêm nhận định định lượng cho mọi biểu đồ, mục "Vì sao đi sâu tiếp", diễn giải cấp SKU (cách tính ROP/SS, cơ chế nguyên nhân, tác động nếu không xử lý, kịch bản xả hàng – CHI PHÍ GIỮ 20%/năm và giá xả 70% là GIẢ ĐỊNH minh hoạ), kế hoạch hành động (`acts`: 48h/7d/30d + phụ trách + chỉ tiêu), kết luận từng vấn đề và mối liên hệ giữa các vấn đề.
- Chuỗi văn bản dùng ký hiệu: `**đậm**`, `!!vấn đề nghiêm trọng!!` (chữ trắng nền đen), `[[chỉ số cần xem kỹ]]` (nền xám); `link` có {{prev}}/{{this}} = số hình để nêu mối liên hệ giữa hai biểu đồ.
- PDF (`report.ts`) dạng TÀI LIỆU chảy (không toạ độ tuyệt đối trừ bìa): Bìa · Executive Summary · mỗi vấn đề một chương · Action Plan. Chữ nhiều hơn biểu đồ; mỗi biểu đồ có "Nhận định"; nhiều biểu đồ có "Mối liên hệ".
  Dữ liệu vào là `DiagInput` (Dashboard.openReport); KHÔNG có chiết khấu → an toàn cho mọi vai trò. Màu đen–trắng–xám theo `design/repot - template/Template (15).pdf` (file này KHÔNG commit: mẫu Canva bên thứ ba, repo công khai).
- Font Roboto của pdfmake KHÔNG có ký tự → và ■ (hàm `plain` đổi → thành –); thêm ký tự lạ phải thử render.
- Kiểm tra: trang tạm trong public/ import engine + `/src/export/report.ts` với dữ liệu seed, in base64 ra DOM (`--dump-dom`), giải mã rồi render bằng PyMuPDF (xoá trang tạm sau khi dùng).

## Nút dịch EN | VI (2026-12-01, `core/i18n.ts`, `state/lang.ts`, `components/{LangToggle,Translator}.tsx`)
- Nút EN | VI ở nav trang chủ, thanh trên các trang nghiệp vụ và góc phải trang Login; lựa chọn lưu ở `stockwise.lang`. Chỉ dịch chữ nằm trong phần tử `lang="en"` (nội dung nghiệp vụ tiếng Việt giữ nguyên); `translate="no"` thì bỏ qua.
- Dịch bằng TỪ ĐIỂN cố định, chạy trong trình duyệt, không gọi dịch vụ ngoài: cụm khớp nguyên văn (`PHRASES`) → mẫu có số (`PATTERNS`) → dịch từng đoạn quanh ` | ` / ` · ` → `GLOSSARY`. KHÔNG dịch được thì giữ nguyên tiếng Anh; từ chuyên ngành/tên trang (`KEEP`: SKU, FIFO, ROP, DOH, Air/Road/Sea, Dashboard…) không bao giờ bị dịch.
- **Thêm chữ tiếng Anh mới vào giao diện → phải thêm bản dịch vào `PHRASES` (hoặc `PATTERNS`)**, và nhớ gắn `lang="en"` cho phần tử chứa chữ đó; nếu không, chữ sẽ hiện nguyên tiếng Anh khi bật VI.
- Bộ dịch chỉ sửa `nodeValue` của nút chữ (không thay phần tử) nên an toàn với React; aria-label/placeholder chưa được dịch.
- Màn hình Login (2026-12-01): khối chữ bên trái theo ảnh mẫu người dùng gửi – kicker có vạch, tiêu đề serif (`--serif` = Playfair Display, ngoại lệ so với quy tắc Oswald/Inter) cụm cuối in nghiêng màu `--amber`.

## Layout trang nghiệp vụ (2026-11-22, theo ảnh dashboard mẫu "Nexora" người dùng gửi)
- Phân tích, Tồn kho, Xuất nhập, Cảnh báo, Tham số dùng `AppShell`: thanh bên (logo, menu icon, Tham số + thẻ
  "Dữ liệu mẫu" ở đáy) + thanh trên (ô tìm Ctrl K, HelmSwitch, chuông, thẻ người dùng). Màu theo theme hiện tại.
- Mỗi trang mở đầu bằng hàng 4 `StatCard`. Phân tích: banner chào (ảnh tràn nửa phải + gradient mép trái; 1 phương thức = banner-{mode}-{light,dark}.jpg 3:1, All = ghép 3 ảnh card-*; ảnh MỚI phải review chủ thể bằng `tools/make_banners.py` trước khi đưa vào) → bộ lọc **All/Air/Road/Sea** (`?mode=` trên URL)
  → 4 thẻ → Goods flow + Upcoming runs → Logistics cost breakdown + Schedule (MiniCalendar) → Recent shipments +
  Top lanes → mục "Inventory health" (chỉ số tồn kho cũ).
- Màu phương thức: Air = `--amber`, Road = `--ok`, Sea = `--sea` (`--m-air/--m-road/--m-sea`, `MODE_COLOR`).
- Số liệu vận tải là MẪU (`core/logistics.ts`): Air chỉ lô ≤ 15 đv, Sea chỉ lô lớn, còn lại Road; đơn giá tham khảo.
  Chi phí tổng ≈ 12% giá trị hàng (Road ~8%, Sea ~15%, Air >100% – đúng thực tế hàng FMCG rẻ đi máy bay).

## Quy tắc nghiệp vụ (engine.ts)
- Vòng quay = `(Σ xuất × 365 / kỳ) ÷ tồn bình quân`. DOH = `tồn ÷ nhu cầu TB/ngày`.
- Tồn an toàn `SS = Z·√(LT·σd² + d²·σLT²)`; `ROP = d·LT + SS`; `order-up-to = d·(LT+R) + SS`.
- Phân loại: `DEAD` nếu còn tồn và không xuất ≥ `deadDays`; còn lại theo `fastTurnover` / `slowTurnover`
  (mặc định 24 / 8 vòng/năm). Mọi ngưỡng nằm ở `Settings`, chỉnh được ở trang "Tham số".
- Tuổi tồn tính bằng FIFO từ giao dịch; hạn dùng = ngày nhập + `shelfLife`.
- Thay đổi công thức → cập nhật cả mục "Công thức sử dụng" ở `SettingsPage.tsx` và README.

## Thiết kế – quy tắc cứng
1. **Bám sát `design/reference/reference.png`** (phong cách "МАРШРУТ" – logistics đêm). Trang chủ theo đúng thứ tự:
   (KHÔNG có dải chữ thương hiệu cỡ lớn – người dùng đã bỏ; website TRÀN TOÀN MÀN HÌNH) nav trong suốt đè lên video hero cao 1 màn hình, tiêu đề 2 dòng, 3 thẻ ảnh
   (Air / Road / Sea (không có chữ "Freight")) → mục bản đồ (`RouteMapGallery`: 3 ảnh map-*.jpg mờ chéo 6s, dừng khi hover/focus, có nút dừng) + chú giải tuyến → khối sáng "quy trình" 4 bước nối bằng đường kẻ
   → chân trang có vạch kẻ. Mọi chỉnh sửa giao diện phải so lại với ảnh này.
2. Có sáng/tối (xem mục Cảnh theo giờ). Tối: nền `--bg #0a1322`, bề mặt `--panel`, viền mảnh `--line`; điểm nhấn `--amber` (nút, liên kết)
   và `--sea` (dữ liệu nhập/tuyến biển); khối sáng dùng `--paper`/`--ink`. Dùng token trong `:root`, không hardcode màu.
3. Chữ: `--display` (Oswald, in hoa, cô đặc) chỉ cho thương hiệu và số liệu lớn; còn lại Inter. Nhãn nhỏ dùng `.kicker`
   (in hoa, giãn chữ) đúng như ảnh mẫu. Bo góc nhỏ (6–12px), không đổ bóng nặng.
4. Ngôn ngữ (2026-11-20): **trang chủ toàn bộ tiếng Anh**; ở các trang khác **tiêu đề (h1, tiêu đề thẻ) + tiêu đề phụ (lead, sub) tiếng Anh**, còn nội dung nghiệp vụ (bảng, nhãn, nút, cảnh báo) tiếng Việt. **Tên trang/menu tiếng Anh (2026-11-25; "Analytics" đổi thành **Dashboard** 2026-11-26, route `#/dashboard`, `#/analytics` cũ tự chuyển): Dashboard,
Inventory, Transactions, Alerts, Settings** (thanh bên, nav trang chủ, Ctrl K, tiêu đề tab). Phần tiếng Anh gắn `lang="en"` (Card tự gắn). Câu chủ động, nhãn nút nêu đúng hành động. Thương hiệu: **StockWise**.
5. Thiết kế cũ (nền kem/cam, template/, mascot, nút sáng/tối kiểu cũ, home.css) đã bị xoá theo yêu cầu – không khôi phục.
6. Chỗ nào là hình minh hoạ thì dùng `ImageSlot` (`src/components/ImageSlot.tsx`) trỏ vào `public/images/…`:
   có file → hiện ảnh, chưa có → khung nét đứt ghi tên file + kích thước. **Không vẽ hình minh hoạ bằng CSS**
   (người dùng tự tìm ảnh để điền vào).

## Biểu đồ Dashboard theo chuẩn IBCS® (2026-11-26, `design/reference/IBCS - Standard.docx`, `components/Ibcs.tsx`)
- Mọi biểu đồ trên Dashboard (kể cả `RoleSections`) theo IBCS: KHÔNG lưới, KHÔNG trục Y/X số (trục thời gian giữ
  baseline 1px), KHÔNG gradient/bóng/chú giải → nhãn giá trị trực tiếp, tên chuỗi gắn ở mép phải; đơn vị + kịch bản
  ghi ở phụ đề (`ibcsSub('VND', 'AC', …)`).
- Màu: Thực tế (AC) = xám đậm đặc (`--ibcs-ac`, nền tối đảo thành xám sáng); phân đoạn = thang xám `--ibcs-g2..g4`;
  **xanh `--ibcs-good` / đỏ `--ibcs-bad` CHỈ cho độ lệch** (`variance(cur, prev, 'down')` với chi phí: tăng = đỏ).
  Không dùng màu phương thức (Air/Road/Sea) hay màu cầu vồng trong biểu đồ. SVG lấy màu từ `IBCS[theme]` (palette.ts) qua `useIbcs()`.
- Loại biểu đồ: chuỗi thời gian → đường thẳng (`type="linear"`, không marker, nhãn đầu/cuối/đỉnh – `lineLabels`) hoặc cột;
  danh mục → thanh ngang `IbcsBars` sắp GIẢM DẦN (trừ thứ tự tự nhiên như nhóm tuổi tồn), giá trị ngay cuối thanh,
  cột ΔPP % xanh/đỏ; cơ cấu → `IbcsStack100` (≤ 4 đoạn, % làm tròn tổng 100, đoạn < 12% ghi ở dòng chú thích);
  cột + đường → không trục phụ, cột tầng dưới, đường tầng trên; cột xếp chồng → đoạn lớn ở gốc đậm, tổng in đậm trên đỉnh.

## Tài khoản & phân quyền (2026-11-25, `state/auth.tsx` – CHỈ phía trình duyệt, mức demo)
- `admin`/Admin@123 toàn quyền – ĐÂY LÀ TÀI KHOẢN DÙNG THỬ hiện sẵn (tên + mật khẩu + nút "Điền sẵn vào form") trên màn hình đăng nhập (`TEST_ACCOUNT` trong auth.tsx); các tài khoản khác KHÔNG hiện ở đâu trên giao diện · `thumua` (mật khẩu: xem account.txt, không đưa lên git) chỉ phiếu NHẬP (kèm NCC/giá/chiết khấu) + xem chiết khấu, không
  Settings · `thukho` (mật khẩu: xem account.txt) chỉ phiếu XUẤT + import CSV (từ 2026-11-26 không tạo phiếu nhập), **không thấy bất cứ gì về chiết khấu** (Dashboard thay mục
  chiết khấu bằng WarehouseSection). Mật khẩu lưu SHA-256("stockwise:<user>:<pass>").
- Trang chủ công khai; trang nghiệp vụ chưa đăng nhập → Login; **đăng nhập xong LUÔN về Home** (pushState + phát
  hashchange đồng bộ để không nháy trang nghiệp vụ); không đủ quyền → "No access".
- Đăng xuất (nút ở thanh trên trang nghiệp vụ hoặc "Sign out" ở nav trang chủ) → LUÔN sang thẳng màn hình đăng nhập (2026-12-02, theo yêu cầu). Đăng nhập xong vẫn về Home.
- Nav trang chủ: đã đăng nhập → nút "Sign out" (avatar + icon; bấm là sang màn hình đăng nhập); chưa → "Sign in". Icon Settings chỉ hiện khi có quyền.
- Trang Login (2026-11-25, theo ảnh mẫu người dùng gửi): ảnh `login-bg.jpg` tràn màn hình, nửa trái rõ + lời chào
  tiếng Anh, nửa phải kính mờ (`backdrop-filter`) chứa form ô gạch chân + icon, nút viên nhộng, "Về trang chủ".
  Luôn tối (token ghi đè trong `.login`), không đổi theo sáng/tối. "Ghi nhớ" → localStorage, không → sessionStorage.
- Thêm tính năng mới phải gắn quyền (`Perm`) và kiểm tra cả 3 vai trò. Mọi dữ liệu chiết khấu chỉ hiện khi `can('see:discount')`.

## Phiếu nhập / xuất kho (2026-11-26, `components/SlipDialogs.tsx`, `core/slips.ts`, `src/export/`)
- Quyền: **phiếu XUẤT = Thủ kho / team kho** (+ Admin) · **phiếu NHẬP = Thu mua** (+ Admin). Thủ kho KHÔNG tạo phiếu nhập.
- Trang Transactions: 2 nút mở pop-up (`Sheet variant="center" wide`) + bảng **Slip history** (tìm, lọc, xem lại, tải).
  Số phiếu TỰ SINH, không sửa tay: `PX-yymmdd-nnn` (xuất) / `PN-yymmdd-nnn` (nhập) – `newSlipNo`.
  Chọn SP bằng `<select>` nhóm theo nhóm hàng + ô số lượng (phiếu xuất chỉ liệt kê SP còn tồn, hiện tồn) → tự tính tổng.
  Xuất: đơn giá = giá vốn, nơi nhận bắt buộc (gợi ý từ phiếu cũ), chặn vượt tồn. Nhập: NCC, giá niêm yết + CK từng dòng.
  Mỗi dòng phiếu = 1 `Txn` cùng `ref`, có `by` (username người lập). Ghi xong hiện màn hình "Đã ghi" + nút PDF/Word.
- **Quét mã vạch ĐÃ TẠM BỎ khỏi pop-up** (người dùng sẽ thêm lại khi cần) – `core/barcode.ts` + mã vạch trên SKU vẫn giữ.
- File phiếu theo mẫu `design/template/template1.jpg`: `src/export/slipDoc.ts` (nội dung chung) → `slipPdf.ts` (pdfmake,
  font Roboto có dấu tiếng Việt) / `slipDocx.ts` (thư viện docx). Chỉ tải khi bấm (chunk riêng, PDF ~1 MB gzip vì font).
  Bảng "Payments" của mẫu được thay bằng **khối ký tên**: Người lập phiếu · Thủ kho (ô nền xanh, "xác nhận đã xuất/nhận đủ") ·
  Người nhận hàng / Người giao hàng. Có "Tổng tiền bằng chữ" (`core/numwords.ts`). Thông tin công ty: `core/company.ts`.
- Thủ kho chỉ thấy phiếu xuất trong lịch sử, Thu mua chỉ thấy phiếu nhập (phiếu nhập có chiết khấu).

## Bộ prompt tạo web app (2026-11-26, `docs/bai-giang/`, nguồn dựng ở `tools/bai-giang/`)
- KHÔNG phải giáo trình: là bộ PROMPT từng bước để tạo ra StockWise (hoặc app khác theo cùng quy trình). 6 bước: **B0 Yêu cầu & Mô tả →
  B1 Wireframe → B2 UI Design → B3 Prototype → B4 Data & Backend → B5 Kiểm thử & Publish** (đã chỉnh từ đề cương gốc Wireframe → Prototype →
  UI/UX → Data/Backend → Publish: tách UI/UX, đặt Prototype sau UI, thêm Yêu cầu và Kiểm thử).
- Hai thư mục cùng tên tệp: `prompt-dung-ngay/` (đã điền sẵn cho StockWise, KHÔNG còn `[ ]`) và `prompt-sample/` (phần người học tự điền để trong
  `[NGOẶC VUÔNG]`). Định dạng docx ĐƠN GIẢN: chữ đen, không tô màu, mỗi prompt một khung viền mảnh.
- Cả hai bản sinh từ MỘT nguồn `tools/bai-giang/b0..b5.cjs`: `T('đã điền', '[tự điền]')` cho ra cả hai; `{ only: 'ready' | 'sample' }` cho prompt chỉ
  có ở một bản. Sửa rồi chạy `node tools/bai-giang/build.cjs docs/bai-giang` (có kiểm tra tự động). Không sửa tay trong Word. Xem `docs/bai-giang/README.txt`.
- **Cấu trúc prompt (2026-12-07) theo `docs/bai-giang/Tong_hop_Structure_Prompt_30_11.docx`** (tệp của người dùng, không sửa): mỗi prompt có
  1 Mục tiêu & vai trò · 2 Input · 3 Nhiệm vụ · 4 Requirements/Rule · 5 Outputs; thêm tệp `A-Instruction-Project.docx` (instruction cả dự án + grill-me).
  Dựng bởi `struct.cjs` (tự phân loại dòng gốc của b0..b5 vào từng mục), `meta.cjs` (mục tiêu + ví dụ tốt/xấu từng prompt), `io.cjs` (đầu vào/ra),
  `instruction.cjs`. Prompt mới → thêm cả `meta.cjs` và `io.cjs` (thiếu là lint báo lỗi). `quytrinh.cjs` dựng `Quy-trinh-hoc-vien.docx`.
- **Bộ prompt MỚI dạng Markdown (2026-12-09): `bai_giang/prompts/`** (thư mục gốc, KHÔNG đưa lên Git – đã có trong .gitignore): 00-README + 7 giai đoạn (01 Claude/memory/dữ liệu · 02 wireframe · 03 UI/UX · 04 frontend · 05 backend Supabase · 06 GitHub · 07 Vercel). Mỗi prompt ghi rõ công cụ (Claude Code / Claude Design / Làm tay), tệp cần chuẩn bị, kết quả, theo khung 5 mục. Sửa tay trực tiếp các tệp .md (không có mã dựng). Giai đoạn 5–7 dùng dịch vụ ngoài: đối chiếu tài liệu chính thức khi giao diện khác.
- **Bộ tài liệu theo cấu trúc FSA (2026-12-10)** ở `D:\Phuc Documents\Claude Code Training (DLLT)\AIM\Webapp` (ngoài dự án): HUONG DAN.docx + 10 thư mục
  "Buoc n …" (Prompt n - ….docx, Xem trước.docx, Copy vào Project/). Khác FSA: Bước 3 tự làm wireframe bằng **Claude Design** (22 ảnh PNG
  vào docs/wireframe/). Mã dựng: `bai_giang/aim-webapp-src/` (steps.cjs = nội dung, build.cjs = dựng + chép tài nguyên từ dự án);
  chạy `node bai_giang/aim-webapp-src/build.cjs`. CLAUDE.md học viên tạo ra KHÔNG được có thư mục bai_giang.
- Prompt phải khớp hành vi thật của StockWise (công thức engine, ngưỡng, quyền, tên tệp). Đổi app thì cập nhật prompt tương ứng.
- Các prompt CHƯA được chạy lại toàn bộ từ thư mục trống – nói rõ điều này khi giao cho người khác.

## Dữ liệu FACT/DIM & sao lưu
- `data/raw/` tạo bởi `npm run data:export` (seed) và được trình duyệt ghi đè khi chạy dev (plugin `stockwise-data-sync`
  trong `vite.config.ts`, POST `/__data/sync`, chỉ nhận tên `dim_xxx.csv`/`fact_xxx.csv`/`_manifest.json`).
- Sao lưu 10:00 hằng ngày (Task Scheduler "StockWise - Sao luu du lieu 10h"), chỉ giữ 1 bản `data/backup/raw_*`.
- Đổi cột/bảng → sửa `core/tables.ts` và `data/README.md`. Lưu ý: không viết `*/` trong comment khối (từng làm hỏng vite.config).

## Chuyển trang (View Transitions API – `state/router.ts` + `styles/transitions.css`)
- Router có MỘT trình nghe hashchange chung; khi đổi trang gọi `document.startViewTransition(() => flushSync(notify))`
  và đặt `html[data-vt]`: `to-app` (Home → nghiệp vụ: landing lùi, thanh bên trượt từ trái, nội dung nổi lên),
  `to-home` (ngược lại: dashboard rút, landing thu từ 1.04 về 1), `in-app` (chỉ vùng `content` đổi).
- Tên chuyển cảnh: `.side` = side, `.topbar` = topbar, `.shell-content` = content – phải duy nhất trên trang.
- Lọc/sắp xếp trong cùng trang KHÔNG chạy hiệu ứng. Giảm chuyển động / trình duyệt không hỗ trợ → đổi trang ngay.

## Chuyển động (theo skill improve-animations)
- Dưới 300ms cho UI; ngoại lệ: drawer/modal/toast. Dùng `--ease-out`, `--ease-in-out`, `--ease-drawer`.
- Không `ease-in`, không `transition: all`, không `scale(0)`. Nút có `:active { scale(0.97) }`.
- Hover chỉ trong `@media (hover: hover) and (pointer: fine)`.
- Thao tác tần suất cao (Ctrl+K, phím tắt) không animation. Chỉ MỘT chuỗi vào trang (hero).
- Luôn xử lý `prefers-reduced-motion` (bỏ dịch chuyển, giữ mờ dần).

## Truy cập (theo skill accessibility)
- Dùng phần tử gốc: `<a href>` điều hướng, `<button>` hành động, `<dialog>` cho drawer/hộp thoại.
- Mọi input có `<label htmlFor>`; lỗi form dùng `role="alert"`; thông báo dùng vùng `aria-live="polite"`.
- Biểu đồ bọc `role="img"` + `aria-label` tóm tắt; icon trang trí `aria-hidden`.
- Giữ skip link, `focus-visible`, mục tiêu chạm ≥ 24px.

## Hiệu năng (theo skill vercel-react-best-practices)
- Trang tải lazy trong `App.tsx` (`loaders`); thêm trang mới phải thêm vào `loaders` + preload.
- Recharts chỉ import trong trang/ component lazy; `vite.config.ts` tách chunk `charts` và `react`.
- Không định nghĩa component bên trong component; dùng `useDeferredValue` cho ô tìm kiếm; `toSorted` thay vì sort tại chỗ.

## Skill trong dự án (`.claude/skills/`)
find-skills · frontend-design · vercel-react-best-practices · web-design-guidelines · accessibility ·
improve-animations · review-animations. Chúng chạy với toàn quyền agent – xem nội dung trước khi cài thêm.
Chỉ cài skill từ nguồn uy tín (vercel-labs, anthropics, tác giả có lượt cài cao); khoá phiên bản trong `skills-lock.json`.

## Điện thoại (2026-12-03, khối cuối `styles/responsive.css`)
- Phải chạy tốt ở chiều rộng CSS của các đời iPhone: 375 (mini, X/XS/11 Pro) · 390/393 · 402 · 414 · 420 (Air) · 428/430 · 440 (Pro Max)
  · 466/626 (Duo). Tất cả ≤ 760px. Có `viewport-fit=cover` → chừa tai thỏ/thanh Home bằng `env(safe-area-inset-*)`.
- Nav trang chủ trên điện thoại: hàng 1 logo + EN|VI + HelmSwitch + nút tài khoản (chỉ biểu tượng), hàng 2 menu trang; ẩn Ctrl K và
  icon Settings. Thanh trên app: ẩn chuông (đã có mục Alerts ở hàng menu). Thẻ chỉ số 2 cột; thẻ cảnh báo đưa nút "Chi tiết" xuống dưới.
- Lưới chứa biểu đồ PHẢI dùng `minmax(0, 1fr)` (không dùng `1fr` trần / lưới không khai báo cột) – nếu không cột giãn theo biểu đồ và
  trang tràn ngang (lỗi cũ của Dashboard).
- Lớp của `<Sheet>` là `sheet sheet-side|sheet-center|sheet-palette` – KHÔNG dùng lớp `side` trần: trùng `.side` (thanh bên AppShell)
  làm ngăn chi tiết nhận nhầm kiểu thanh bên và trùng `view-transition-name`.
- Kiểm tra điện thoại: Chrome headless không thu cửa sổ dưới ~500px → đặt trang vào `<iframe width=375..440>` trong một trang tạm
  ở `public/` (xoá sau khi dùng), chụp màn hình và đo phần tử có `right > clientWidth`.

## Cách kiểm tra thay đổi
1. `npm run build` phải xanh.
2. Chụp màn hình bằng Chrome headless để xem giao diện thật:
   `chrome --headless=new --window-size=1300,1100 --virtual-time-budget=15000 --screenshot=out.png <url>`.
   Hoạt ảnh (đếm số, biểu đồ) chưa chạy xong trong ảnh chụp → thêm `--force-prefers-reduced-motion` để thấy trạng thái cuối.
   Cửa sổ headless có chiều rộng tối thiểu ~500px nên ảnh mobile không đáng tin.
3. So ảnh chụp với `design/reference/reference.png`; kiểm tra trang chủ khi CHƯA có ảnh (khung trống) và khi đã có ảnh.

## Lưu ý khi dùng công cụ
- Tạo/sửa file có tiếng Việt hoặc nhiều dấu nháy: dùng công cụ Write/Edit, tránh heredoc trong Bash (từng lỗi cú pháp).
- Không commit `node_modules/`, `dist/`. Thư mục không phải git repo tại thời điểm viết file này.

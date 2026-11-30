# StockWise – Quản trị tồn kho FMCG

Web app quản trị **xuất nhập tồn** cho hàng tiêu dùng nhanh (FMCG) trong chuỗi cung ứng. Phân loại hàng
fast/slow moving, tính tuổi tồn, tồn kho an toàn, vòng quay hàng tồn kho, và đưa ra cảnh báo kèm khuyến nghị cho
từng sản phẩm và nhóm sản phẩm.

Giao diện theo phong cách "logistics đêm" của ảnh mẫu [`design/reference/reference.png`](design/reference/reference.png): nền xanh đêm,
ảnh lớn, tiêu đề cô đặc, điểm nhấn hổ phách. Ảnh minh hoạ do bạn tự bổ sung vào [`public/images/`](public/images/)
(xem `README.txt` trong đó); khi chưa có ảnh, trang hiện khung trống ghi tên file và kích thước cần dùng.

## Chạy thử

Yêu cầu Node.js 20+.

**Cách nhanh nhất (Windows):** bấm đúp **`Mo-StockWise.bat`** ở thư mục gốc.
Server đang chạy thì chỉ mở trình duyệt; chưa chạy thì tự bật server (lần đầu tự `npm install`) rồi mở
http://localhost:5173. Để cửa sổ đen mở trong lúc dùng web – đóng cửa sổ là tắt server.

Hoặc chạy bằng lệnh:

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # kiểm tra kiểu + build production vào dist/
npm run preview    # chạy bản build tại http://localhost:4173
```

## Tính năng

| Trang | Nội dung |
|---|---|
| **Trang chủ** | Ảnh hero, 3 thẻ dịch vụ Air / Road / Sea, dòng chảy fast/slow, quy trình 4 bước |
| **Dashboard** (Phân tích – biểu đồ theo chuẩn IBCS) | Bộ lọc **All / Air / Road / Sea**: chuyến, sản lượng luân chuyển, chi phí theo từng loại phí, tỉ lệ đúng hạn, dòng hàng theo tuần, lịch chạy (danh sách + lịch tháng), chuyến gần đây, tuyến chính; kèm sức khỏe tồn kho (cơ cấu fast/slow, tuổi tồn, vòng quay theo nhóm, ưu tiên xử lý); mục **Purchase discounts** (Admin, Thu mua) hoặc **Warehouse operations** (Thủ kho) |
| **Inventory** (Tồn kho) | 4 chỉ số nhanh; **Quick filters** dạng chip (nhóm hàng, tốc độ luân chuyển, trạng thái – kèm số đếm) + tóm tắt nhóm đang chọn; bảng SKU sắp xếp được (bộ lọc lưu trên URL), xuất CSV, thêm SKU; ngăn chi tiết với lô FIFO, hạn dùng, diễn biến tồn 90 ngày và khuyến nghị |
| **Transactions** (Xuất nhập) | Pop-up **Tạo phiếu xuất kho** (Thủ kho: chọn sản phẩm từ tồn kho, nhập số lượng, tự tính giá trị theo giá vốn, chặn vượt tồn) và **Tạo phiếu nhập kho** (Thu mua: 1 nhà cung cấp, nhiều sản phẩm, giá niêm yết + chiết khấu). Số phiếu tự sinh PX-/PN-yymmdd-nnn. **Lịch sử phiếu**: tìm, xem lại, **tải PDF / Word** theo mẫu (có khối ký tên Người lập – Thủ kho – Người nhận/giao) để in và ký. Import/xuất CSV, lịch sử phát sinh |
| **Alerts** (Cảnh báo) | Đề xuất đặt hàng (xuất CSV) và danh sách cảnh báo kèm hành động cụ thể |
| **Settings** (Tham số) | Chỉnh ngưỡng phân loại, mức phục vụ, kỳ phân tích; xem công thức; khôi phục/xoá dữ liệu |

Khác: tìm nhanh **Ctrl/⌘ + K** (gõ tên tiếng Anh hoặc tiếng Việt đều được), toast thông báo, điều hướng bằng URL.

## Tài khoản & phân quyền

Trang chủ ai cũng xem được; các trang nghiệp vụ yêu cầu đăng nhập.

| Vai trò | Đăng nhập | Mật khẩu | Được làm |
|---|---|---|---|
| **Admin** | `admin` | `Admin@123` | Toàn quyền: mọi trang, Settings, thêm SKU, nhập + xuất, import CSV, xem chiết khấu |
| **Thu mua** | `thumua` | `ThuMua@123` | Chỉ tạo **phiếu nhập** (kèm NCC, giá, chiết khấu); xem phân tích chiết khấu; xem Inventory/Alerts; không có Settings |
| **Thủ kho** | `thukho` | `ThuKho@123` | Tạo phiếu **xuất kho** (phiếu nhập do Thu mua tạo), import CSV; **không thấy chiết khấu** ở bất kỳ đâu – Dashboard thay bằng biểu đồ vận hành kho (số phiếu/ngày, SKU xuất nhiều, tồn theo điều kiện bảo quản) |

> ⚠️ Đây là phân quyền **phía trình duyệt, mức demo**: chưa có máy chủ nên người rành kỹ thuật vẫn đọc được dữ liệu
> trong localStorage. Hãy đổi mật khẩu (mã băm trong `src/state/auth.tsx`) và dựng backend trước khi dùng thật.

## Phương pháp tính

| Chỉ số | Công thức |
|---|---|
| Vòng quay hàng tồn kho | `(Σ xuất trong kỳ × 365 / kỳ) ÷ tồn kho bình quân` |
| Days on hand (DOH) | `tồn hiện tại ÷ nhu cầu TB mỗi ngày` |
| Tuổi tồn kho | `Σ(tuổi lô × SL còn lại) ÷ Σ SL còn lại`, xuất theo FIFO |
| Tồn kho an toàn | `SS = Z × √(LT·σd² + d²·σLT²)` |
| Điểm đặt hàng lại | `ROP = d·LT + SS` |
| Mức đặt tối đa | `order-up-to = d·(LT + R) + SS` (R = chu kỳ rà soát) |

**Phân loại**
- *Không luân chuyển*: còn tồn nhưng không xuất ≥ 60 ngày.
- *Fast moving*: vòng quay ≥ 24 lần/năm · *Trung bình*: 8–24 · *Slow moving*: < 8.
- *ABC*: theo giá trị xuất trong kỳ (80 % / 15 % / 5 %).

**Cảnh báo**: hết hàng, dưới tồn an toàn, chạm ROP, tồn dư (DOH vượt ngưỡng), tuổi tồn cao, không luân chuyển,
lô quá hạn, nguy cơ không bán hết trước hạn dùng (FEFO). Mọi ngưỡng chỉnh được ở trang **Tham số**.

## Dữ liệu

- Chưa có backend. Dữ liệu lưu trong `localStorage` của trình duyệt.
- Lần đầu mở, app sinh **dữ liệu mẫu** (86 SKU, 10 nhóm hàng gồm cả hàng mát/đông lạnh, 26 nhà cung cấp với
  chính sách chiết khấu riêng, 200 ngày lịch sử) bằng bộ sinh có seed cố định.
- **Bảng FACT/DIM** (star schema) ở [`data/raw/`](data/raw/) – xem [`data/README.md`](data/README.md).
  `npm run data:export` tạo lại từ dữ liệu mẫu; khi đang chạy web, dữ liệu trên trình duyệt tự ghi đè vào đây (2 giây sau mỗi thay đổi).
- **Sao lưu** tự động **10:00 hằng ngày** vào `data/backup/` (chỉ giữ 1 bản mới nhất): `npm run data:backup` để chạy tay,
  `npm run data:schedule` để đăng ký lại lịch Windows.
- Dùng dữ liệu thật: vào **Xuất nhập → Import CSV** với định dạng

  ```csv
  sku,date,type,qty,ref
  DU-001,2026-11-01,IN,500,PN-1001
  DU-001,2026-11-02,OUT,120,PX-2001
  ```

  `type` là `IN`/`OUT`, ngày dạng `yyyy-mm-dd`, `sku` phải có sẵn trong danh mục (dùng **Thêm SKU** để khai báo).
- Ở trang Tham số có nút khôi phục dữ liệu mẫu và xoá toàn bộ phát sinh.

## Công nghệ

Vite · React 19 · TypeScript · Recharts · lucide-react. Router băm tự viết, không dùng framework CSS.

Điểm đáng chú ý:
- Tách bundle theo trang (gói chính ≈ 44 kB; thư viện biểu đồ tải riêng khi cần).
- Ngăn chi tiết, hộp thoại, tìm nhanh dùng thẻ `<dialog>` gốc.
- Tôn trọng `prefers-reduced-motion`; hướng tới WCAG 2.2 AA (skip link, focus rõ, tương phản, nhãn form, mô tả biểu đồ).

## Cấu trúc thư mục

```
src/
  core/         logic thuần: engine (tính toán tồn kho), logistics (vận tải mẫu), discount (chiết khấu),
                tables (bảng FACT/DIM + CSV), seed, format, types
  state/        store, auth (tài khoản, quyền), scene (giờ GMT+7, sáng/tối), router
  components/   ui, feedback (toast, dialog), ImageSlot, HeroVideo, HelmSwitch, CommandPalette, StockChart
  pages/        Home, Login, Dashboard, Inventory, Transactions, Alerts, SettingsPage
scripts/        export-data.ts (xuất FACT/DIM), backup-data.mjs (sao lưu), schedule-backup.ps1 (lịch 10:00)
data/raw/       bảng FACT/DIM dạng CSV · data/backup/ bản sao lưu mới nhất + backup.log
  styles/       CSS chia theo chức năng (index.css nạp theo thứ tự) + palette.ts cho biểu đồ
public/images/  ảnh minh hoạ bạn tự bổ sung (danh sách tên file trong README.txt)
public/videos/  video nền trang chủ (hero.mp4)
docs/           tài liệu dự án (README.md là danh mục + trạng thái)
design/         reference/ (ảnh mẫu reference.png, tài liệu IBCS) · wireframes/ · template/ (mẫu phiếu) · anh-goc/ (ảnh, video gốc)
docs/bai-giang/      bộ prompt dạy tạo web app này (riêng project, không thuộc ứng dụng) – xem docs/bai-giang/README.txt
.claude/        skill dùng cho Claude Code
CLAUDE.md       hướng dẫn cho Claude Code
MEMORY.md       ghi nhớ về dự án và người dùng
```

## Hạn chế hiện tại

- Chưa tính **hàng đang về** (đơn đã đặt nhưng chưa nhận) nên đề xuất đặt hàng có thể trùng đơn đã đặt.
- Giá vốn là một giá cố định cho mỗi SKU; chưa có nhiều kho/vị trí.
- Số liệu vận tải (chuyến, chi phí, lịch chạy) là **dữ liệu mẫu suy ra từ phiếu nhập/xuất**, chưa nhập được từ nguồn thật.
- Đăng nhập/phân quyền chỉ ở phía trình duyệt (mức demo); chưa đồng bộ nhiều người dùng.
- Chưa có kiểm thử tự động; chưa chạy Lighthouse/trình đọc màn hình để xác nhận WCAG.

## Hướng phát triển

1. Backend + cơ sở dữ liệu (đồng bộ đa người dùng, phân quyền).
2. Đơn đặt hàng và hàng đang về; nhiều kho; điều chuyển giữa kho.
3. Dự báo nhu cầu (theo mùa/khuyến mãi), mô phỏng kịch bản tồn kho.
4. Kiểm thử tự động (Playwright) và kiểm tra trợ năng bằng công cụ.

# MEMORY.md – Bộ nhớ dự án StockWise

Ghi chú bền vững về người dùng, quyết định dự án và mẹo công cụ. Đọc cùng [CLAUDE.md](CLAUDE.md) trước khi làm việc.
Bản gốc từng mục nằm ở `C:\Users\LENOVO\.claude\projects\d--Phuc-Documents-B2C-AIP-Web\memory\`; khi sửa, cập nhật cả hai nơi.

## Người dùng
- Giao tiếp hoàn toàn bằng **tiếng Việt** → trả lời và giao diện app đều tiếng Việt.
- Làm trong lĩnh vực chuỗi cung ứng/FMCG, muốn web app dùng được thật, không phải bản demo sơ sài.
- Hay yêu cầu "chạy thử localhost tôi xem" → chạy sẵn dev server (`npm run dev`, cổng 5173) rồi chờ phản hồi trực tiếp.
- Chỉ ra sai khác giao diện rất cụ thể, mong sự chính xác chứ không chấp nhận "gần giống".

## Phản hồi đã nhận
**Giao diện phải bám sát ảnh mẫu người dùng đưa, chính xác như ảnh.**
- Ngày 2026-11-20 người dùng đổi hẳn sang phong cách mới (ảnh `design/reference/reference.png`, kiểu "МАРШРУТ" – logistics đêm) và yêu cầu **xoá mọi thứ của web cũ, không giữ lại** (đã xoá template/, home.css, logo/mascot, nút sáng/tối). Chỉ giữ tính năng tồn kho + phần tính toán (người dùng chọn "Giữ app tồn kho, đổi giao diện"); thương hiệu vẫn là StockWise.
- Trước đó, bản theo template cũ từng bị chê "chưa giống layout" cho tới khi dựng đúng từng khối → luôn so từng khối (thứ tự, vị trí, cỡ chữ, khoảng cách) với ảnh mẫu.
- Cách áp dụng: mọi chỉnh sửa giao diện, mở `design/reference/reference.png` so lại; chỉ dùng token trong `src/styles/tokens.css`.
- Mọi chỗ là hình minh hoạ để **khung trống** (`ImageSlot`) – người dùng tự tìm ảnh bỏ vào `public/images/` (card-{air,road,sea}-{light,dark}.jpg (mỗi thẻ 1 ảnh sáng + 1 ảnh tối), map.png). Không vẽ hình minh hoạ bằng CSS (yêu cầu 2026-11-20).
- 2026-11-20: người dùng bỏ dải chữ "STOCKWISE" cỡ lớn phía trên ("tôi chỉ cần website cỡ này") – trang bắt đầu ngay bằng khung nav + hero; dải chữ trong ảnh mẫu chỉ là phần trình bày poster, không phải website.
- 2026-11-20: người dùng muốn website **tràn toàn màn hình** (bỏ lề + khung bo góc quanh trang) và **bỏ ảnh nền đổi theo giờ** vì "về sau sẽ chèn 1 cái video" → hero dùng video `public/videos/hero.mp4`. Giữ sáng/tối tự động theo giờ + đồng hồ GMT+7.
- 2026-11-20: người dùng yêu cầu tiêu đề + tiêu đề phụ sang **tiếng Anh**; 3 thẻ trang chủ đổi thành **Air / Road / Sea (không có chữ "Freight")** (hàng không, đường bộ, đường thủy); nút sáng/tối làm lại "hiện đại hơn" (viên nhộng kính mờ, núm bánh lái).
- 2026-11-20: ảnh thẻ Air/Road/Sea lấy từ ảnh người dùng để trong `design/anh-goc/Air|Road|Sea`, chia **ảnh sáng / ảnh tối** theo chế độ (`ThemedImageSlot`, mờ chéo khi đổi). Ảnh poster có chữ/logo công ty khác thì KHÔNG dùng. Không tự cào ảnh Pinterest (bản quyền/điều khoản) – nếu cần ảnh mới, dùng ảnh người dùng đưa hoặc Pexels.
- Biểu đồ/phân tích để ở trang riêng, không nhét vào trang chủ.
- 2026-11-22: các trang nghiệp vụ dùng layout dashboard theo ảnh mẫu "Nexora" (thanh bên + thanh trên + thẻ chỉ số), giữ màu theme hiện tại. **Bỏ trang Nhóm hàng**, thay bằng Quick filters trong Tồn kho. Phân tích có bộ lọc Air/Road/Sea với dòng hàng, chi phí theo loại phí, lịch chạy (dữ liệu vận tải MẪU trong `src/core/logistics.ts`).
- 2026-11-25: bảng FACT/DIM lưu `data/raw`, sao lưu 10:00 hằng ngày vào `data/backup` (chỉ giữ 1 bản mới nhất); 3 tài khoản admin / thu mua (chỉ nhập + xem chiết khấu) / thủ kho (nhập xuất, **không thấy chiết khấu**, Analytics thay bằng biểu đồ vận hành kho); tên trang đổi sang tiếng Anh; dữ liệu mẫu phong phú hơn (86 SKU, 10 nhóm, 26 NCC có chiết khấu).
- 2026-11-26: người dùng CẦN BỘ PROMPT từng bước để tạo ra web app (không phải giáo trình) → `docs/bai-giang/` có `prompt-dung-ngay/` (đã điền cho StockWise) và `prompt-sample/` (phần tự điền trong [ngoặc vuông]), 6 bước Yêu cầu → Wireframe → UI Design → Prototype → Data & Backend → Kiểm thử & Publish; docx đơn giản không màu mè. Bộ giáo trình giảng viên/học viên làm trước đó đã XOÁ vì sai hướng. Nguồn dựng: `tools/bai-giang/`.
- Khi skill frontend-design khuyên tránh kiểu mặc định (nhãn chữ hoa giãn chữ…), ảnh mẫu của người dùng vẫn thắng – ảnh mẫu hiện tại dùng đúng kiểu nhãn đó.

## Dự án
**StockWise** – web app quản trị xuất nhập tồn FMCG tại `d:\Phuc Documents\B2C\AIP\Web` (chưa phải git repo).
- Mục tiêu: phân loại fast/slow, tuổi tồn (FIFO), tồn an toàn, vòng quay, DOH; cảnh báo + khuyến nghị theo SKU và nhóm hàng.
- Kiến trúc: Vite 8 + React 19 + TypeScript + Recharts; không backend, dữ liệu `localStorage`; dữ liệu mẫu sinh bằng seed (86 SKU, 10 nhóm, 26 NCC, 200 ngày); phân quyền ở `src/state/auth.tsx` (chỉ phía trình duyệt).
- Router băm tự viết (URL giữ bộ lọc + SKU); trang lazy-load; mọi công thức nằm trong `src/core/engine.ts`.
- Ngưỡng mặc định: fast ≥ 24 vòng/năm, slow < 8, không luân chuyển ≥ 60 ngày, mức phục vụ 95 %, kỳ phân tích 90 ngày (chỉnh từ 12/4 vì dữ liệu mẫu quá lệch về fast).
- Skill đã cài trong `.claude/skills/`: find-skills, frontend-design, vercel-react-best-practices, web-design-guidelines, accessibility, improve-animations, review-animations (chọn theo uy tín nguồn và lượt cài).
- Hạn chế đã biết: chưa có hàng đang về/đơn đặt, nhiều kho, backend/xác thực thật, kiểm thử tự động; chưa chạy Lighthouse/trình đọc màn hình; responsive điện thoại chưa xác nhận trên máy thật (ảnh mobile từ Chrome headless không đáng tin).

## Mẹo công cụ (Windows)
- **Bash heredoc** có tiếng Việt/nhiều dấu nháy từng lỗi `unexpected EOF…` (lệnh không chạy) → dùng Write/Edit để ghi file; script Python thì Write ra file rồi chạy.
- **Chụp UI:** `chrome.exe --headless=new --window-size=W,H --virtual-time-budget=15000 --screenshot=out.png URL`. Biểu đồ/số đếm trông trống nếu hoạt ảnh chưa xong → thêm `--force-prefers-reduced-motion`. Dark mode: `--force-dark-mode`. Route hash chạy được, ví dụ `http://localhost:5173/#/inventory?sku=DU-005`. Cửa sổ headless tối thiểu ~500px nên không dùng xác nhận mobile.
- **Skill:** `npx skills find <từ khoá>` để tìm; `npx skills add <owner/repo@skill> -y -a claude-code` để cài vào dự án (không `-g`); kiểm tra uy tín và lượt cài trước khi cài.
- **Server:** dev `npx vite --port 5173`; preview bản build `npx vite preview --port 4173`; dừng bằng cách kill tiến trình theo cổng.

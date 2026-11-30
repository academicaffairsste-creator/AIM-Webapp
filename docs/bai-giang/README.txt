BỘ PROMPT: TẠO WEB APP STOCKWISE TỪNG BƯỚC
==========================================

Đây là bộ prompt để TẠO RA web app StockWise (hoặc một web app khác theo cùng quy trình), không phải giáo trình.
Mỗi bước có 2 tệp cùng tên ở 2 thư mục:

  prompt-dung-ngay/   Prompt ĐÃ ĐIỀN SẴN cho StockWise. Sao chép nguyên khung, dán vào Claude, không cần sửa gì.
  prompt-sample/      Cùng prompt nhưng phần của người học tự điền để trong [NGOẶC VUÔNG]. Dùng để làm web app của riêng bạn.

6 BƯỚC (làm theo thứ tự)
  B0  Yêu cầu & Mô tả        5 prompt   0.0 tạo thư mục + tệp md khung; vai trò – quyền – phạm vi, user flow, mô tả, CLAUDE.md
  B1  Wireframe               7 prompt   sơ đồ trang, wireframe HTML xám từng trang, rà soát UX
  B2  UI Design               6 prompt   style guide, tokens sáng/tối (có đo tương phản), thành phần, hình ảnh, biểu đồ, truy cập
  B3  Prototype               22 prompt  dựng ứng dụng bằng code với dữ liệu mẫu: khung, công thức, dữ liệu, các trang,
                                         đăng nhập, phiếu nhập/xuất, PDF/Word, chiết khấu, bảng dữ liệu & sao lưu, kiểm tra
  B4  Data & Backend          9 prompt   mô hình dữ liệu, SQLite, API, đăng nhập & phân quyền ở máy chủ, nối giao diện, bảo mật, sao lưu
  B5  Kiểm thử & Publish      7 prompt   kế hoạch test, test tự động, Lighthouse, checklist, deploy, tài liệu bàn giao
  (Prompt Sample có thêm: 1.2–1.6 gộp thành "wireframe cho MỘT trang", 3.23 sửa lỗi, 5.8 xử lý lỗi sau deploy.)

CÁCH DÙNG
  1. Cài Node.js 20+, Git, Claude Code. Tạo thư mục dự án, mở terminal tại đó, chạy lệnh claude.
  2. Mở tệp của bước hiện tại, sao chép TOÀN BỘ nội dung trong khung, dán vào Claude.
  3. Đọc kết quả rồi mới sang prompt kế tiếp. Từ B3: sau MỖI prompt chạy npm run build, mở trình duyệt xem thật, rồi commit Git.
  4. Prompt Sample: thay mọi chỗ trong [ngoặc vuông] (xoá cả dấu ngoặc); không để sót.
  Mỗi prompt mở đầu bằng khối ĐẦU VÀO (tệp phải có sẵn / thông tin bạn đưa) và ĐẦU RA (tệp sẽ được tạo); các prompt sau đọc lại các tệp đó.
  Đầu vào/ra từng prompt nằm ở tools/bai-giang/io.cjs. Tệp Quy-trinh-hoc-vien.docx tóm tắt quy trình, công cụ và tệp vào – ra theo bước.

CẦN CÓ THÊM TỪ BẠN
  - Ảnh giao diện mẫu để đính kèm (Prompt 2.1) và tài liệu chuẩn biểu đồ nếu dùng (Prompt 2.5).
  - Ảnh, video của riêng bạn đặt vào public/images và public/videos (xem Prompt 2.4 về bản quyền).

LƯU Ý TRUNG THỰC
  - Các prompt được soạn theo đúng cấu trúc và hành vi của StockWise hiện có nhưng CHƯA được chạy lại toàn bộ từ thư mục trống.
    Claude có thể làm khác một chút ở mỗi lần chạy: hãy đọc kết quả, chạy build và xem bằng mắt sau mỗi prompt.
  - Prompt 3.15 tạo đăng nhập MỨC DEMO phía trình duyệt (không phải bảo mật thật). Bảo mật thật làm ở B4.
  - B4 chọn sẵn Node + Express + SQLite; B5 chọn sẵn Vercel (giao diện) + Render (máy chủ). Giá, giới hạn gói miễn phí và giao diện của
    các dịch vụ thay đổi theo thời gian: kiểm tra trang chính thức. Cơ sở dữ liệu SQLite cần ổ đĩa BỀN trên nền tảng máy chủ (Prompt 5.6 nhắc).
  - Không dùng ảnh tải bừa hoặc có hình mờ (watermark); xem Prompt 2.4.

SỬA NỘI DUNG RỒI DỰNG LẠI
  Mọi tệp .docx sinh từ MỘT nguồn: tools/bai-giang/b0..b5.cjs (b3 chia thành b3a, b3b, b3c). Trong lời prompt,
  T('nội dung StockWise', '[chỗ tự điền]') cho ra bản dùng ngay và bản sample cùng lúc, nên hai bản không lệch nhau.
  Sửa xong chạy:  node tools/bai-giang/build.cjs docs/bai-giang
  (kèm kiểm tra tự động: bản dùng ngay không được còn [ ]). Cần đã chạy npm install ở thư mục gốc dự án.
  Nếu một tệp .docx đang mở trong Word thì không ghi đè được: đóng tệp rồi chạy lại.

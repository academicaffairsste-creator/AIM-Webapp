const { P, T } = require('./lib.cjs')

// Thông tin StockWise dùng chung nhiều prompt
const IDEA = "một công ty phân phối hàng tiêu dùng nhanh (FMCG) có kho trung tâm tại TP. Hồ Chí Minh"
const PROBLEM = "công ty đang theo dõi tồn kho bằng nhiều file Excel rời rạc; không biết SKU nào bán nhanh hay chậm, hàng nào tồn quá lâu hoặc sắp hết hạn; đặt hàng theo cảm tính."
const GOAL = "tự phân loại hàng (fast / slow / không luân chuyển và ABC), tính tuổi tồn kho theo lô (FIFO), tồn kho an toàn, điểm đặt hàng lại (ROP), vòng quay, số ngày tồn (DOH); cảnh báo kèm khuyến nghị cho từng SKU và từng nhóm hàng; đề xuất số lượng đặt hàng; theo dõi vận tải Air / Road / Sea và chiết khấu mua hàng."

module.exports = {
  n: 0,
  file: 'B0-Yeu-cau-va-Mo-ta',
  title: 'Yêu cầu & Mô tả',
  before: ['Mở Claude (chat) hoặc Claude Code.', 'Tạo một thư mục dự án (ví dụ stockwise) và mở terminal tại đó. Thư mục này để TRỐNG: Prompt 0.0 sẽ tạo các thư mục con và tệp md khung, các prompt sau điền nội dung vào các tệp đó.'],
  prompts: [
    P('0.0', 'Tạo cấu trúc thư mục và các tệp md ban đầu', 'các thư mục của dự án, các tệp .md khung cho những prompt sau, README.md, CLAUDE.md khung, .gitignore và commit Git đầu tiên', [
      'Bạn là trợ lý khởi tạo dự án. Thư mục hiện tại đang TRỐNG. Hãy dựng cấu trúc ban đầu cho dự án; CHƯA viết mã ứng dụng, CHƯA cài thư viện, CHƯA tạo package.json.',
      T('Dự án: StockWise – web app quản trị xuất nhập tồn hàng FMCG.', 'Dự án: [TÊN ỨNG DỤNG] – [MỘT CÂU MÔ TẢ ỨNG DỤNG].'),
      '',
      'Bước 1 – Tạo các thư mục (thư mục nào còn rỗng thì thêm tệp .gitkeep):',
      '- docs: tài liệu của dự án (yêu cầu, user flow, mô tả, sơ đồ trang, kiểm thử…)',
      '- design/reference: ảnh giao diện mẫu do tôi bỏ vào',
      '- design/wireframes: wireframe HTML',
      T('- design/template: mẫu phiếu nhập / xuất do tôi bỏ vào (dùng ở Prompt 3.17)', '- design/template: [MẪU TÀI LIỆU IN RA DO TÔI BỎ VÀO – XOÁ DÒNG NÀY NẾU ỨNG DỤNG KHÔNG XUẤT TÀI LIỆU]'),
      '- public/images và public/videos: ảnh và video của tôi',
      T('- data/raw và data/backup: bảng dữ liệu xuất cho phân tích và bản sao lưu', '- [THƯ MỤC DỮ LIỆU XUẤT / SAO LƯU – XOÁ DÒNG NÀY NẾU KHÔNG CẦN]'),
      'Không tạo src, server hay các thư mục mã nguồn: các bước sau sẽ tạo.',
      '',
      'Bước 2 – Tạo các tệp Markdown KHUNG:',
      'Mỗi tệp chỉ gồm: tiêu đề, dòng “Trạng thái: chưa viết”, dòng “Tạo bởi: Prompt x.y” và các mục con để trống ghi “(chưa có)”. KHÔNG viết nội dung thật.',
      '- docs/yeu-cau.md (Prompt 0.1) · docs/user-flow.md (0.2) · docs/mo-ta.md (0.3) · docs/sitemap.md (1.1) · docs/ra-soat-wireframe.md (1.7)',
      '- design/style-guide.md (2.1) · design/tokens.md (2.2) · design/components.md (2.3) · design/image-guide.md (2.4) · design/chart-rules.md (2.5) · design/a11y-motion.md (2.6)',
      '- CLAUDE.md khung gồm các mục: Mục tiêu · Công nghệ · Lệnh · Cấu trúc thư mục · Quy tắc giao diện · Quy tắc nghiệp vụ · Cách kiểm tra (Prompt 0.4 sẽ điền)',
      '- README.md khung gồm: tên dự án, mô tả một câu, trạng thái “đang xây dựng”, mục “Cách chạy” ghi (chưa có)',
      '- docs/README.md: bảng danh mục tài liệu gồm cột Tệp | Do prompt nào tạo | Trạng thái',
      '- public/images/README.txt và public/videos/README.txt: ghi “Bỏ ảnh / video của bạn vào đây; danh sách cần có sẽ do Prompt 2.4 lập”',
      '',
      'Bước 3 – Khởi tạo Git:',
      'Tạo .gitignore (node_modules, dist, .env, tệp nhật ký *.log), chạy git init và commit đầu tiên với thông điệp “Cấu trúc ban đầu”.',
      'Ràng buộc: tên tệp và thư mục viết thường, không dấu, nối bằng dấu gạch ngang; nội dung tiếng Việt có dấu, lưu UTF-8; không đổi tên hay thêm tệp ngoài danh sách trên.',
      'Cuối cùng in cây thư mục đã tạo để tôi đối chiếu.',
    ]),

    P('0.1', 'Vai trò, quyền và phạm vi bản đầu', 'bảng vai trò, bảng quyền, danh sách tính năng chia theo Must / Should / Could / Won’t, lưu vào docs/yeu-cau.md', [
      'Bạn là chuyên viên phân tích nghiệp vụ (Business Analyst).',
      T(`Tôi muốn xây dựng web app tên StockWise để quản trị xuất – nhập – tồn kho cho ${IDEA}.`, 'Tôi muốn xây dựng web app tên [TÊN ỨNG DỤNG] để [MỤC ĐÍCH CHÍNH] cho [TỔ CHỨC / ĐỐI TƯỢNG SỬ DỤNG].'),
      '',
      T(`Vấn đề: ${PROBLEM}`, 'Vấn đề: [AI ĐANG GẶP KHÓ KHĂN GÌ, HIỆN GIỜ HỌ XOAY XỞ RA SAO].'),
      T(`Kết quả mong muốn: ${GOAL}`, 'Kết quả mong muốn: [NẾU ỨNG DỤNG LÀM TỐT THÌ ĐIỀU GÌ THAY ĐỔI, ĐO BẰNG GÌ].'),
      T('Người dùng gồm ba nhóm: (1) Admin – quản trị hệ thống; (2) Thu mua – lập phiếu nhập kho theo PO và theo dõi chiết khấu của nhà cung cấp; (3) Thủ kho / team kho – lập phiếu xuất kho. Thủ kho tuyệt đối không được thấy giá niêm yết và chiết khấu.', 'Người dùng: [LIỆT KÊ CÁC NHÓM NGƯỜI DÙNG, VIỆC CHÍNH CỦA TỪNG NHÓM VÀ DỮ LIỆU MÀ NHÓM NÀO KHÔNG ĐƯỢC THẤY].'),
      '',
      'Nhiệm vụ:',
      '1) Bảng vai trò: tên vai trò | họ là ai | họ dùng ứng dụng để làm gì.',
      T('2) Bảng quyền: hàng là chức năng (xem Dashboard, xem Inventory, xem Alerts, tạo phiếu nhập kho, tạo phiếu xuất kho, import CSV, thấy chiết khấu, thêm SKU, chỉnh tham số, khôi phục hoặc xoá dữ liệu mẫu), cột là 3 vai trò; ô ghi “Xem”, “Tạo/sửa” hoặc “—”.', '2) Bảng quyền: hàng là chức năng [LIỆT KÊ CHỨC NĂNG], cột là các vai trò; ô ghi “Xem”, “Tạo/sửa” hoặc “—”.'),
      T('3) Chia tính năng vào Must / Should / Could / Won’t cho bản đầu tiên. Won’t (chưa làm) gồm: hàng đang về và đơn đặt hàng, nhiều kho, quét mã vạch. Tính năng cần chia: ghi phiếu nhập và xuất, tính tồn kho, phân loại fast/slow/ABC, tuổi tồn FIFO, tồn an toàn và ROP, cảnh báo và khuyến nghị, đề xuất đặt hàng, theo dõi vận tải Air/Road/Sea, phân tích chiết khấu, xuất phiếu PDF/Word, xuất bảng dữ liệu cho BI, sao lưu tự động, chế độ sáng/tối.', '3) Chia các tính năng sau vào Must / Should / Could / Won’t cho bản đầu tiên: [LIỆT KÊ TÍNH NĂNG]. Mục Won’t phải ghi lý do.'),
      'Định dạng: ba phần có tiêu đề rõ ràng, dùng bảng Markdown. Mỗi mục Won’t ghi rõ làm ở đợt sau hay bỏ hẳn.',
      'Ràng buộc: chỉ dùng thông tin tôi đã cung cấp, không thêm tính năng cho đẹp; nhóm Must không quá 8 mục.',
      'Cuối cùng nêu 3 điểm bạn chưa chắc để tôi xác nhận. Lưu toàn bộ kết quả vào docs/yeu-cau.md.',
    ]),

    P('0.2', 'User flow cho các việc quan trọng nhất', 'danh sách bước và sơ đồ Mermaid cho từng luồng, lưu vào docs/user-flow.md', [
      'Dựa trên docs/yeu-cau.md, hãy mô tả USER FLOW cho các việc quan trọng nhất.',
      T('Ba luồng cần mô tả: (a) Thủ kho tạo phiếu xuất kho cho một đơn hàng gồm nhiều sản phẩm, có chặn xuất vượt tồn và tải phiếu PDF hoặc Word để ký; (b) Thu mua tạo phiếu nhập kho theo PO của một nhà cung cấp, nhập giá niêm yết và chiết khấu cho từng dòng; (c) Admin xem cảnh báo và đề xuất đặt hàng, sau đó chỉnh các ngưỡng phân loại ở trang Settings.', 'Các luồng cần mô tả: [LIỆT KÊ 3 VIỆC QUAN TRỌNG NHẤT, MỖI VIỆC GHI VAI TRÒ VÀ ĐIỀU KIỆN CẦN KIỂM TRA].'),
      '',
      'Định dạng cho mỗi luồng: (1) danh sách bước đánh số, mỗi bước một hành động; (2) mã Mermaid kiểu flowchart TD, có nhánh khi gặp lỗi hoặc điều kiện không thoả; (3) ba điểm người dùng dễ nhầm trong luồng đó.',
      'Ràng buộc: luồng phải khớp bảng quyền; không có ngõ cụt (mọi nhánh đều dẫn tới một bước tiếp theo).',
      'Lưu vào docs/user-flow.md, mã Mermaid đặt trong khối mã để tôi dán vào mermaid.live kiểm tra.',
    ]),

    P('0.3', 'Viết bản mô tả dự án', 'bản mô tả 2–4 trang để giao cho AI lập trình, lưu vào docs/mo-ta.md', [
      'Bạn là Senior Product Analyst. Hãy viết MÔ TẢ dự án bằng tiếng Việt, dài 2–4 trang A4, để giao cho một lập trình viên hoặc AI lập trình.',
      'Dữ liệu đầu vào: docs/yeu-cau.md và docs/user-flow.md, cùng các thông tin sau.',
      T('Sản phẩm: StockWise – web app quản trị xuất nhập tồn FMCG. Giao diện: trang chủ toàn bộ tiếng Anh; tên trang và tiêu đề tiếng Anh; nội dung nghiệp vụ (bảng, nhãn, nút, cảnh báo) tiếng Việt. Trang: Home (công khai), Login, Dashboard, Inventory, Transactions, Alerts, Settings (chỉ Admin).', 'Sản phẩm: [MÔ TẢ NGẮN]. Ngôn ngữ giao diện: [NGÔN NGỮ]. Các trang: [DANH SÁCH TRANG VÀ AI ĐƯỢC VÀO].'),
      T('Công thức: vòng quay = (tổng xuất trong kỳ × 365 ÷ số ngày kỳ) ÷ tồn kho bình quân; DOH = tồn hiện tại ÷ nhu cầu trung bình mỗi ngày; tồn kho an toàn SS = Z × căn bậc hai của (lead time × phương sai nhu cầu ngày + nhu cầu ngày bình phương × phương sai lead time); ROP = nhu cầu ngày × lead time + SS; mức đặt tối đa = nhu cầu ngày × (lead time + chu kỳ rà soát) + SS; tuổi tồn tính theo FIFO từ các phiếu; số lượng đề xuất đặt làm tròn lên theo quy cách đặt.', 'Công thức và quy tắc nghiệp vụ: [LIỆT KÊ TỪNG CÔNG THỨC / QUY TẮC, MỖI QUY TẮC PHẢI KIỂM CHỨNG ĐƯỢC].'),
      T('Phân loại: không luân chuyển (DEAD) nếu còn tồn và không xuất từ 60 ngày trở lên; fast nếu vòng quay từ 24 lần/năm; slow nếu dưới 8 lần/năm; còn lại trung bình. ABC theo giá trị xuất trong kỳ (80% / 15% / 5%). Mặc định: kỳ phân tích 90 ngày, mức phục vụ 95%, chu kỳ rà soát 7 ngày, tồn dư khi DOH trên 90 ngày, cận date khi hạn dùng còn từ 30% trở xuống, cảnh báo tuổi tồn khi trên 90 ngày; mọi ngưỡng chỉnh được ở trang Settings.', 'Ngưỡng mặc định: [LIỆT KÊ CÁC NGƯỠNG VÀ GIÁ TRỊ MẶC ĐỊNH, NÊU NƠI CHỈNH].'),
      T('Dữ liệu mẫu: 86 SKU, 10 nhóm hàng, 26 nhà cung cấp, 200 ngày lịch sử; phiếu nhập có nhà cung cấp, giá niêm yết, % chiết khấu. Dữ liệu vận tải Air/Road/Sea là dữ liệu mẫu suy ra từ phiếu. Phiếu: mỗi dòng phiếu là một giao dịch, các dòng cùng số chứng từ thuộc một phiếu; số phiếu tự sinh PN-yymmdd-nnn (nhập) và PX-yymmdd-nnn (xuất); không cho xuất vượt tồn.', 'Dữ liệu: [CÁC LOẠI DỮ LIỆU, SỐ LƯỢNG DỮ LIỆU MẪU, QUY TẮC ĐẶT SỐ CHỨNG TỪ, ĐIỀU KIỆN CHẶN].'),
      '',
      'Cấu trúc bắt buộc, đánh số: 1. Vai trò và mục tiêu · 2. Người dùng và phân quyền · 3. Công nghệ và lưu trữ (bản đầu: không có backend, lưu trong trình duyệt; ghi rõ giới hạn) · 4. Cấu trúc trang · 5. Chức năng chi tiết theo từng trang · 6. Quy tắc nghiệp vụ · 7. Dữ liệu và dữ liệu mẫu · 8. Giao diện · 9. Kiểm thử · 10. Điều không được làm.',
      'Ràng buộc: không thêm tính năng ngoài danh sách Must và Should; mỗi quy tắc nghiệp vụ phải có điều kiện hoặc con số cụ thể.',
      'Cuối bản mô tả thêm mục “Câu hỏi còn bỏ ngỏ”. Lưu vào docs/mo-ta.md.',
    ]),

    P('0.4', 'Tạo CLAUDE.md cho dự án', 'tệp CLAUDE.md ở thư mục gốc để mọi lần làm việc sau Claude đều tuân theo', [
      'Đọc docs/mo-ta.md và viết tệp CLAUDE.md ở thư mục gốc dự án (hướng dẫn cho trợ lý lập trình), bằng tiếng Việt, tối đa 80 dòng.',
      'Nội dung gồm:',
      T('- Mục tiêu sản phẩm (3–5 dòng).\n- Công nghệ: Vite, React 19, TypeScript chế độ strict, Recharts, lucide-react; không dùng thư viện router hay framework CSS; bản đầu lưu dữ liệu trong localStorage.\n- Lệnh: npm run dev (cổng 5173), npm run build (kiểm tra kiểu rồi đóng gói, phải thành công trước khi báo hoàn thành), npm run preview.\n- Cấu trúc thư mục: src/core là logic thuần, không import React và không import từ state, components, pages; src/state là dữ liệu, đăng nhập, điều hướng; src/components, src/pages, src/styles; toàn bộ công thức tồn kho chỉ đặt trong src/core/engine.ts.\n- Quy tắc giao diện: dùng biến CSS trong tokens.css, không ghi cứng mã màu; trang chủ tiếng Anh, tên trang và tiêu đề tiếng Anh, nội dung nghiệp vụ tiếng Việt; chỗ cần ảnh dùng thành phần ImageSlot trỏ vào public/images (chưa có ảnh thì hiện khung trống ghi tên tệp), không vẽ hình minh hoạ bằng CSS; chuyển động dưới 300ms, không dùng transition: all, luôn xử lý prefers-reduced-motion; hover chỉ trong media (hover: hover) and (pointer: fine).\n- Truy cập: dùng thẻ gốc (a cho điều hướng, button cho hành động, dialog cho hộp thoại); mọi ô nhập có label; lỗi form dùng role=alert; biểu đồ có role=img và aria-label.\n- Hiệu năng: các trang tải lười; Recharts chỉ import trong trang hoặc thành phần tải lười.\n- Phân quyền: thêm tính năng mới phải gắn quyền và kiểm tra cả 3 vai trò; mọi dữ liệu chiết khấu chỉ hiện với vai trò được phép.\n- Cách kiểm tra một thay đổi: npm run build xanh, mở trình duyệt xem thật, chụp màn hình so với wireframe.', '- Mục tiêu sản phẩm.\n- Công nghệ và lệnh chính: [CÔNG NGHỆ, CÁCH CHẠY, CÁCH BUILD].\n- Cấu trúc thư mục và quy ước: [MÔ TẢ].\n- Quy tắc giao diện: [NGÔN NGỮ, MÀU, HÌNH ẢNH, CHUYỂN ĐỘNG, ĐIỀU CẤM].\n- Truy cập và hiệu năng: [QUY TẮC].\n- Phân quyền: [QUY TẮC].\n- Cách kiểm tra một thay đổi là đạt: [TIÊU CHÍ].'),
      'Ràng buộc: chỉ ghi những điều đã chốt trong mô tả; chỗ chưa quyết ghi “(chưa quyết)”, không bịa thêm.',
    ]),
  ],
}

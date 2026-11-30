const { P, T } = require('./lib.cjs')

const READ = 'Đọc CLAUDE.md và docs/mo-ta.md trước khi làm.'
const PLACEHOLDER = '[TIÊU CHÍ XONG RIÊNG CỦA BƯỚC NÀY: ĐIỀU BẠN SẼ CHẠY VÀ KIỂM TRA]'
const DONE = (ready) => `Tiêu chí xong: ${T(ready, PLACEHOLDER)}. Khi xong, tóm tắt các tệp đã tạo hoặc sửa, cách chạy, và những chỗ bạn chưa chắc.`

module.exports = {
  n: 4,
  file: 'B4-Data-va-Backend',
  title: 'Data & Backend',
  before: [
    'Bản prototype ở Bước 3 lưu dữ liệu trong trình duyệt của từng người và đăng nhập chạy ở trình duyệt, nên CHƯA dùng được thật. Bước này thêm máy chủ và cơ sở dữ liệu.',
    'Cần Node.js bản 20 trở lên. Mở Claude Code ở thư mục dự án. Nếu cài thư viện bị lỗi (đặc biệt thư viện cơ sở dữ liệu), dán nguyên văn lỗi cho Claude theo Prompt 3.23 (tệp Prompt Sample của Bước 3).',
    'Prompt dùng ngay của bước này chọn sẵn: Node.js + Express + TypeScript, cơ sở dữ liệu SQLite (better-sqlite3), mật khẩu băm bằng bcryptjs, phiên đăng nhập bằng cookie. Muốn chọn công nghệ khác thì dùng tệp Sample (Prompt 4.2 giúp so sánh).',
  ],
  prompts: [
    P('4.1', 'Mô hình dữ liệu (ERD)', 'sơ đồ thực thể và quan hệ, lưu vào docs/erd.md', [
      READ,
      T('Đọc src/core/types.ts, src/core/seed.ts, src/core/tables.ts và src/state (prototype hiện lưu trong localStorage), cùng bảng vai trò và quyền trong docs/yeu-cau.md.', 'Đọc các tệp định nghĩa dữ liệu và dữ liệu mẫu của prototype: [LIỆT KÊ TỆP], cùng bảng vai trò và quyền trong docs/yeu-cau.md.'),
      'Nhiệm vụ: đề xuất MÔ HÌNH DỮ LIỆU quan hệ cho phiên bản có cơ sở dữ liệu thật.',
      T('Gợi ý thực thể: users, categories, suppliers, products, slips (đầu phiếu: số chứng từ, loại IN hoặc OUT, ngày, nơi nhận, nhà cung cấp, người lập), slip_lines (dòng phiếu: sản phẩm, số lượng, giá niêm yết, % chiết khấu), settings, audit_log. Tồn kho KHÔNG lưu cứng mà tính từ các dòng phiếu.', 'Thực thể gợi ý: [LIỆT KÊ THỰC THỂ CỦA ỨNG DỤNG]. Thông tin nào tính được từ dữ liệu khác thì không lưu cứng: [LIỆT KÊ].'),
      'Định dạng:',
      '1) Bảng: thực thể | các cột (kiểu dữ liệu) | khoá chính | khoá ngoại | ràng buộc.',
      '2) Sơ đồ Mermaid erDiagram.',
      T('3) Danh sách thông tin cần LƯU ẢNH CHỤP tại thời điểm giao dịch (giá niêm yết và chiết khấu của từng dòng phiếu nhập) và lý do: bảng giá đổi theo thời gian nhưng phiếu cũ không được đổi theo.', '3) Danh sách thông tin cần LƯU ẢNH CHỤP tại thời điểm giao dịch và lý do: [VÍ DỤ GIÁ, CHIẾT KHẤU, TÊN KHÁCH HÀNG].'),
      T('4) Danh sách cột nhạy cảm theo vai trò: giá niêm yết, chiết khấu và nhà cung cấp trên phiếu nhập KHÔNG được gửi cho vai trò Thủ kho.', '4) Danh sách cột nhạy cảm theo vai trò: [CỘT NÀO, VAI TRÒ NÀO KHÔNG ĐƯỢC THẤY].'),
      T('Ràng buộc: mỗi thông tin chỉ lưu một nơi; tiền lưu số nguyên theo đơn vị đồng; mọi bảng có khoá chính và thời điểm tạo; số chứng từ là duy nhất theo từng loại phiếu.', 'Ràng buộc: mỗi thông tin chỉ lưu một nơi; tiền lưu số nguyên theo đơn vị nhỏ nhất; mọi bảng có khoá chính và thời điểm tạo; [CÁC TRƯỜNG PHẢI DUY NHẤT].'),
      'Cuối cùng nêu 3 quyết định thiết kế còn phân vân để tôi chọn. Lưu vào docs/erd.md.',
    ]),

    P('4.2', 'So sánh hướng lưu trữ theo điều kiện của nhóm', 'bảng so sánh và đề xuất MỘT hướng, lưu vào docs/chon-luu-tru.md', [
      T('Bối cảnh: StockWise, khoảng 10 người dùng, tối đa 3 người ghi phiếu cùng lúc, dữ liệu có thông tin nhạy cảm (chiết khấu mua hàng). Nhóm có ít kinh nghiệm backend. Ngân sách vận hành thấp.', 'Bối cảnh: [TÊN ỨNG DỤNG]. Số người dùng dự kiến: [SỐ]. Số người ghi dữ liệu cùng lúc: [SỐ]. Dữ liệu nhạy cảm: [CÓ HAY KHÔNG, LOẠI NÀO]. Kinh nghiệm backend của nhóm: [MỨC]. Ngân sách vận hành: [MỨC].'),
      'So sánh 3 hướng: (A) dịch vụ backend dựng sẵn như Supabase hoặc Firebase; (B) tự viết backend Node.js + cơ sở dữ liệu SQLite hoặc PostgreSQL; (C) dùng tệp Excel hoặc CSV làm kho.',
      'Định dạng: bảng theo tiêu chí: tốc độ làm, độ kiểm soát, bảo mật và phân quyền, nhiều người ghi cùng lúc, sao lưu và khôi phục, chi phí vận hành, rủi ro lớn nhất. Sau bảng đề xuất MỘT hướng và nêu điều kiện khiến đề xuất đó không còn đúng.',
      'Ràng buộc: nêu rõ điểm nào bạn không chắc, và việc nào tôi phải tự kiểm tra trên trang chính thức của dịch vụ (giá, giới hạn gói miễn phí thay đổi theo thời gian); không khẳng định con số cụ thể nếu không chắc. Lưu vào docs/chon-luu-tru.md.',
    ]),

    P('4.3', 'Cơ sở dữ liệu và nạp dữ liệu mẫu', 'thư mục server có schema SQLite, script nạp dữ liệu mẫu và kiểm tra số dòng', [
      READ,
      T('Đọc docs/erd.md. Tạo thư mục server (Node.js + TypeScript, chạy bằng tsx) với cơ sở dữ liệu SQLite dùng thư viện better-sqlite3. Thêm vào package.json các script: server:dev (chạy máy chủ, tự tải lại khi sửa), db:migrate, db:seed.', 'Đọc docs/erd.md. Tạo thư mục server (Node.js + TypeScript, chạy bằng tsx) với cơ sở dữ liệu [CƠ SỞ DỮ LIỆU ĐÃ CHỌN] dùng thư viện [THƯ VIỆN]. Thêm vào package.json các script chạy máy chủ, tạo bảng và nạp dữ liệu.'),
      T('1) server/migrations/001_init.sql: tạo đủ bảng, khoá chính, khoá ngoại bật PRAGMA foreign_keys, ràng buộc CHECK (số lượng lớn hơn 0, loại phiếu chỉ IN hoặc OUT, chiết khấu từ 0 đến 1), UNIQUE (SKU, email hoặc tên đăng nhập, số chứng từ theo loại), chỉ mục cho cột hay tìm kiếm. Trình chạy migration ghi lại migration nào đã chạy để chạy lại không bị lỗi.', '1) server/migrations/001_init.sql: tạo đủ bảng, khoá chính, khoá ngoại bật PRAGMA foreign_keys, ràng buộc CHECK ([CÁC ĐIỀU KIỆN GIÁ TRỊ]), UNIQUE ([CÁC TRƯỜNG DUY NHẤT]), chỉ mục cho cột hay tìm kiếm. Trình chạy migration ghi lại migration nào đã chạy để chạy lại không bị lỗi.'),
      T('2) server/seed.ts: nạp dữ liệu từ generateSeed() trong src/core/seed.ts (dùng lại, không viết lại): nhóm hàng, nhà cung cấp kèm chính sách, sản phẩm, và các phiếu (gom giao dịch cùng loại và cùng số chứng từ thành một phiếu có nhiều dòng). Chạy lại không được nhân đôi dữ liệu. Tạo 3 tài khoản admin, thumua, thukho; mật khẩu lấy từ biến môi trường, băm bằng bcryptjs; KHÔNG viết mật khẩu trong mã.', '2) server/seed.ts: nạp dữ liệu mẫu từ prototype (dùng lại, không viết lại). Chạy lại không được nhân đôi dữ liệu. Tạo các tài khoản [DANH SÁCH TÀI KHOẢN]; mật khẩu lấy từ biến môi trường, băm bằng thuật toán chuyên cho mật khẩu; KHÔNG viết mật khẩu trong mã.'),
      T('3) Tạo .env.example (tên biến, không có giá trị thật) và thêm .env vào .gitignore; cơ sở dữ liệu nằm ở data/stockwise.db và cũng không được commit.', '3) Tạo .env.example (tên biến, không có giá trị thật) và thêm .env vào .gitignore; cơ sở dữ liệu nằm ở data/[TÊN].db và cũng không được commit.'),
      T('4) server/check-seed.ts: in số dòng từng bảng và so với số dòng trong dữ liệu mẫu của prototype (số sản phẩm, số nhà cung cấp, số dòng phiếu, tổng tồn).', '4) server/check-seed.ts: in số dòng từng bảng và so với số liệu trong dữ liệu mẫu của prototype: [CÁC SỐ LIỆU CẦN ĐỐI CHIẾU].'),
      DONE('chạy db:migrate rồi db:seed hai lần liên tiếp thì check-seed in cùng số liệu và khớp với prototype; mở cơ sở dữ liệu không thấy mật khẩu dạng thường'),
    ]),

    P('4.4', 'Thiết kế API', 'tài liệu API: endpoint, quyền, dữ liệu gửi lên, mã trạng thái; lưu vào docs/api.md', [
      READ,
      T('Đọc docs/erd.md và bảng quyền trong docs/yeu-cau.md. Thiết kế API REST cho StockWise.', 'Đọc docs/erd.md và bảng quyền trong docs/yeu-cau.md. Thiết kế API REST cho [TÊN ỨNG DỤNG].'),
      T('Gồm tối thiểu: đăng nhập, đăng xuất, thông tin người đang đăng nhập; danh sách và thêm sản phẩm (thêm: chỉ Admin); danh sách giao dịch (dạng phẳng tương thích kiểu Txn của prototype để giao diện tính chỉ số như cũ); tạo phiếu xuất (Thủ kho, Admin) và tạo phiếu nhập (Thu mua, Admin) nhiều dòng; danh sách phiếu và chi tiết một phiếu; import CSV phiếu (Thủ kho, Admin); đọc và đổi cài đặt (đổi: chỉ Admin); khôi phục dữ liệu mẫu và xoá phiếu (chỉ Admin).', 'Gồm tối thiểu: [LIỆT KÊ NHÓM ENDPOINT THEO TÀI NGUYÊN, MỖI NHÓM GHI AI ĐƯỢC GỌI].'),
      'Định dạng: bảng: phương thức | địa chỉ | mô tả | vai trò được gọi | dữ liệu gửi lên | phản hồi | các mã trạng thái có thể trả về (200, 201, 400, 401, 403, 404, 409).',
      T('Quy tắc: địa chỉ dạng /api/danh-từ-số-nhiều; dữ liệu nhạy cảm (giá niêm yết, chiết khấu, nhà cung cấp trên phiếu nhập) CHỈ có trong phản hồi cho vai trò có quyền thấy chiết khấu; với Thủ kho các trường đó KHÔNG được gửi đi (không phải gửi rồi ẩn ở giao diện), và Thủ kho không xem được phiếu nhập; có phân trang và lọc theo ngày.', 'Quy tắc: địa chỉ dạng /api/danh-từ-số-nhiều; dữ liệu nhạy cảm [LIỆT KÊ] CHỈ có trong phản hồi cho vai trò [VAI TRÒ ĐƯỢC PHÉP]; vai trò khác KHÔNG nhận trường đó (không phải gửi rồi ẩn ở giao diện); có phân trang và lọc.'),
      T('Thêm mục các quy tắc nghiệp vụ mà MÁY CHỦ phải kiểm tra lại: không xuất vượt tồn (kiểm tra và ghi trong CÙNG MỘT giao dịch cơ sở dữ liệu, vi phạm trả 409), số lượng lớn hơn 0, chiết khấu từ 0 đến 50%, số chứng từ do máy chủ sinh chứ không nhận từ giao diện, ghi phiếu nhiều dòng thì hoặc ghi hết hoặc không ghi dòng nào.', 'Thêm mục các quy tắc nghiệp vụ mà MÁY CHỦ phải kiểm tra lại: [LIỆT KÊ, ví dụ không vượt tồn, giá trị hợp lệ, số chứng từ do máy chủ sinh, ghi nhiều dòng thì hoặc ghi hết hoặc không ghi gì].'),
      'Lưu vào docs/api.md và nêu 3 điểm bạn chưa chắc.',
    ]),

    P('4.5', 'Dựng máy chủ API', 'các endpoint chạy được, kiểm tra dữ liệu, giao dịch, mã trạng thái đúng', [
      READ,
      T('Viết máy chủ theo docs/api.md bằng Express + TypeScript trong thư mục server, chạy cổng 3001. Thư viện: express, zod (kiểm tra dữ liệu gửi lên), better-sqlite3, cors, cookie-parser, helmet. Cấu trúc: server/index.ts, server/db.ts, server/routes/*.ts, server/middleware/*.ts.', 'Viết máy chủ theo docs/api.md bằng [FRAMEWORK] trong thư mục server, chạy cổng [SỐ CỔNG]. Thư viện: [DANH SÁCH, gồm thư viện kiểm tra dữ liệu gửi lên]. Cấu trúc: [MÔ TẢ THƯ MỤC].'),
      T('Làm trước các tài nguyên: sản phẩm, giao dịch, phiếu xuất, phiếu nhập, cài đặt. Đăng nhập làm ở prompt sau; tạm cho các endpoint đọc người dùng từ một middleware có thể thay thế.', 'Làm trước các tài nguyên: [LIỆT KÊ 3–5 TÀI NGUYÊN QUAN TRỌNG NHẤT]. Đăng nhập làm ở prompt sau; tạm cho các endpoint đọc người dùng từ một middleware có thể thay thế.'),
      'Quy tắc:',
      '- Mọi dữ liệu gửi lên được kiểm tra bằng zod (kiểu, giới hạn, trùng lặp, khoá ngoại tồn tại); sai thì trả 400 kèm thông báo tiếng Việt nói rõ trường nào sai.',
      '- Số chứng từ do máy chủ sinh trong giao dịch (PX-yymmdd-nnn hoặc PN-yymmdd-nnn), không nhận từ giao diện.',
      T('- Tạo phiếu nhiều dòng chạy trong MỘT giao dịch cơ sở dữ liệu; kiểm tra tồn ngay trong giao dịch; không đủ tồn thì huỷ toàn bộ và trả 409 kèm dòng nào thiếu bao nhiêu.', '- Thao tác ghi nhiều dòng liên quan [VÍ DỤ: CHỨNG TỪ CÓ NHIỀU DÒNG] chạy trong MỘT giao dịch cơ sở dữ liệu; kiểm tra điều kiện [VÍ DỤ: ĐỦ TỒN] ngay trong giao dịch; vi phạm thì huỷ toàn bộ và trả 409 kèm chi tiết.'),
      '- Số tiền là số nguyên theo đồng. Câu truy vấn dùng tham số (không ghép chuỗi từ dữ liệu người dùng).',
      '- Lỗi không lường trước trả 500 với thông báo chung; chi tiết chỉ ghi vào nhật ký máy chủ, không trả cho người dùng; không in mật khẩu hay dữ liệu nhạy cảm ra nhật ký.',
      T('Cấu hình Vite: proxy /api sang http://localhost:3001 trong lúc phát triển; thêm script npm chạy đồng thời giao diện và máy chủ.', 'Cấu hình công cụ phát triển giao diện: chuyển tiếp /api sang máy chủ trong lúc phát triển; thêm script npm chạy đồng thời giao diện và máy chủ.'),
      DONE('gọi từng endpoint bằng curl hoặc công cụ gọi API và nhận đúng mã trạng thái; gửi số lượng âm nhận 400; hai lệnh gọi xuất cùng một mặt hàng khi chỉ còn đủ cho một lệnh thì đúng một lệnh thành công, lệnh kia nhận 409. Kèm 8 lệnh gọi mẫu'),
    ]),

    P('4.6', 'Đăng nhập và phân quyền ở máy chủ', 'đăng nhập thật, mật khẩu băm đúng cách, mỗi endpoint kiểm tra quyền', [
      READ,
      'Thêm xác thực và phân quyền cho máy chủ.',
      T('- Mật khẩu băm bằng bcryptjs (chi phí 10 trở lên, có muối); không bao giờ lưu hay in mật khẩu thường. Các tài khoản mẫu lấy mật khẩu từ biến môi trường.', '- Mật khẩu băm bằng thuật toán chuyên dụng cho mật khẩu ([TÊN THUẬT TOÁN]) có muối; không bao giờ lưu hay in mật khẩu thường.'),
      T('- Đăng nhập thành công thì máy chủ cấp token JWT (thư viện jsonwebtoken) đặt trong cookie httpOnly, sameSite lax, secure khi chạy production, hết hạn sau 8 giờ; khoá ký lấy từ biến môi trường JWT_SECRET (bắt buộc, máy chủ từ chối khởi động nếu thiếu). Đăng xuất xoá cookie.', '- Đăng nhập thành công thì máy chủ cấp [LOẠI PHIÊN: cookie phiên hoặc token] đặt trong cookie httpOnly, sameSite lax, secure khi chạy production, hết hạn sau [THỜI GIAN]; khoá ký lấy từ biến môi trường (bắt buộc, máy chủ từ chối khởi động nếu thiếu). Đăng xuất xoá cookie.'),
      '- Middleware requireAuth và requirePerm(tên quyền) dùng cho TỪNG endpoint theo bảng quyền; chưa đăng nhập trả 401, không đủ quyền trả 403. Danh sách quyền khớp với prototype.',
      T('- Lọc trường theo vai trò: với tài khoản không có quyền see:discount, phản hồi KHÔNG chứa supplier, listPrice, discountPct và không trả phiếu nhập.', '- Lọc trường theo vai trò: với tài khoản không có quyền [TÊN QUYỀN], phản hồi KHÔNG chứa [CÁC TRƯỜNG NHẠY CẢM] và không trả [LOẠI DỮ LIỆU NHẠY CẢM].'),
      '- Giới hạn đăng nhập sai bằng express-rate-limit: tối đa 5 lần mỗi 15 phút theo địa chỉ và tên đăng nhập; thông báo sai chung chung (không tiết lộ tên đăng nhập có tồn tại hay không).',
      T('- CORS chỉ cho phép địa chỉ giao diện lấy từ biến môi trường ALLOWED_ORIGIN, không mở cho mọi nguồn. Ghi nhật ký thao tác quan trọng (đăng nhập, tạo phiếu, đổi cài đặt, khôi phục dữ liệu) vào bảng audit_log: ai, làm gì, lúc nào.', '- CORS chỉ cho phép địa chỉ giao diện lấy từ biến môi trường ALLOWED_ORIGIN, không mở cho mọi nguồn. Ghi nhật ký thao tác quan trọng ([LIỆT KÊ THAO TÁC]) vào bảng audit_log: ai, làm gì, lúc nào.'),
      DONE('tài khoản thukho gọi endpoint tạo phiếu nhập nhận 403; chưa đăng nhập nhận 401; phản hồi danh sách giao dịch cho thukho không có trường listPrice hay discountPct; sai mật khẩu 6 lần liên tiếp bị chặn; không có khoá hay mật khẩu nào trong mã hoặc lịch sử Git'),
    ]),

    P('4.7', 'Nối giao diện với API', 'frontend dùng dữ liệu từ máy chủ, bỏ đăng nhập demo', [
      READ,
      T('Giao diện hiện lưu dữ liệu trong localStorage qua src/state/store.tsx và đăng nhập demo ở src/state/auth.tsx. Hãy thay bằng gọi API của máy chủ (docs/api.md).', 'Giao diện hiện lưu dữ liệu trong localStorage qua [TỆP DỮ LIỆU] và đăng nhập demo ở [TỆP ĐĂNG NHẬP]. Hãy thay bằng gọi API của máy chủ (docs/api.md).'),
      'Ràng buộc:',
      T('- Giữ NGUYÊN giao diện, tokens, các trang và logic tính toán ở src/core (engine vẫn chạy ở giao diện trên dữ liệu giao dịch nhận về). Chỉ sửa tầng dữ liệu ở src/state và thêm một tệp api client.', '- Giữ NGUYÊN giao diện, tokens, các trang và logic tính toán. Chỉ sửa tầng dữ liệu và thêm một tệp api client.'),
      '- Địa chỉ API lấy từ biến môi trường của giao diện (VITE_API_URL), không viết cứng; trong lúc phát triển dùng đường dẫn /api đi qua proxy.',
      T('- Mọi nơi gọi API có trạng thái đang tải và lỗi mạng; thông báo lỗi nói cách làm tiếp. Nhận 401 thì chuyển về màn hình đăng nhập; nhận 403 thì hiện thông báo không có quyền; nhận 409 khi ghi phiếu thì hiện dòng nào thiếu hàng.', '- Mọi nơi gọi API có trạng thái đang tải và lỗi mạng; thông báo lỗi nói cách làm tiếp. Nhận 401 thì chuyển về màn hình đăng nhập; nhận 403 thì hiện thông báo không có quyền; nhận 409 khi ghi dữ liệu thì hiện chi tiết [VÍ DỤ: DÒNG NÀO THIẾU HÀNG].'),
      '- Đăng nhập, đăng xuất, người dùng hiện tại lấy từ API; xoá hẳn phần băm mật khẩu và lưu quyền ở trình duyệt. Khi tải trang thì hỏi máy chủ xem còn phiên đăng nhập không.',
      T('- Số phiếu và người lập do máy chủ trả về. Sau khi ghi phiếu, tải lại dữ liệu để các chỉ số cập nhật.', '- Số chứng từ và người lập do máy chủ trả về. Sau khi ghi, tải lại dữ liệu để các chỉ số cập nhật.'),
      T('- Nút khôi phục dữ liệu mẫu và xoá phát sinh ở Settings gọi API (chỉ Admin).', '- Các thao tác quản trị ([VÍ DỤ: KHÔI PHỤC DỮ LIỆU MẪU, XOÁ DỮ LIỆU]) gọi API và chỉ vai trò [VAI TRÒ QUẢN TRỊ] làm được.'),
      DONE('tạo một phiếu xuất ở trình duyệt thứ nhất rồi mở trình duyệt thứ hai (hoặc cửa sổ ẩn danh) thấy phiếu đó; đăng nhập từng vai trò thấy đúng phần của mình; tắt máy chủ thì giao diện báo lỗi mạng rõ ràng thay vì trang trắng'),
    ]),

    P('4.8', 'Rà soát bảo mật cơ bản', 'bảng vấn đề bảo mật kèm cách sửa, lưu vào docs/ra-soat-bao-mat.md', [
      READ,
      'Rà soát mã nguồn (giao diện và máy chủ) theo danh sách sau và LIỆT KÊ vấn đề, CHƯA sửa:',
      '1) Có khoá, mật khẩu, chuỗi kết nối nào nằm trong mã, trong tệp được commit hoặc trong lịch sử Git không? (chạy git log và git grep để kiểm tra).',
      '2) Mọi endpoint ghi dữ liệu đã kiểm tra đăng nhập và quyền chưa?',
      T('3) Có endpoint nào trả nhiều dữ liệu hơn mức vai trò được thấy không (đặc biệt giá niêm yết, chiết khấu, nhà cung cấp trên phiếu nhập)?', '3) Có endpoint nào trả nhiều dữ liệu hơn mức vai trò được thấy không (đặc biệt [DỮ LIỆU NHẠY CẢM CỦA ỨNG DỤNG])?'),
      '4) Dữ liệu gửi lên đã được kiểm tra ở máy chủ chưa (kiểu, giới hạn, trùng lặp, khoá ngoại)?',
      '5) Có câu truy vấn nào ghép chuỗi từ dữ liệu người dùng (nguy cơ SQL injection) không?',
      '6) Mật khẩu đã băm đúng cách chưa; cookie đã đặt httpOnly, sameSite, secure chưa?',
      '7) Giới hạn đăng nhập sai đã hoạt động chưa; thông báo lỗi đăng nhập có tiết lộ thông tin không?',
      '8) CORS có đang cho phép mọi nguồn không?',
      '9) Có chỗ nào giao diện chèn dữ liệu người dùng vào HTML không an toàn (dangerouslySetInnerHTML) không?',
      '10) Chạy npm audit và nêu các lỗ hổng mức cao.',
      'Định dạng: bảng: hạng mục | tệp và dòng | phát hiện | mức độ (Cao / Trung bình / Thấp) | cách sửa. Chỉ ghi điều bạn THẤY trong mã hoặc chạy được; không chắc thì ghi “cần kiểm tra”. Cuối cùng nêu rõ giới hạn của việc rà soát này: ứng dụng dùng cho dữ liệu thật cần người có chuyên môn bảo mật xem lại. Lưu vào docs/ra-soat-bao-mat.md rồi hỏi tôi sửa những mục nào.',
    ]),

    P('4.9', 'Sao lưu và khôi phục cơ sở dữ liệu', 'script sao lưu, script khôi phục và đã thử khôi phục thành công', [
      READ,
      T('Viết sao lưu và khôi phục cho cơ sở dữ liệu SQLite data/stockwise.db.', 'Viết sao lưu và khôi phục cho cơ sở dữ liệu [CƠ SỞ DỮ LIỆU ĐÃ CHỌN] của ứng dụng.'),
      T('1) scripts/backup-db.mjs: dùng cơ chế sao lưu an toàn của better-sqlite3 (hàm backup) để tạo bản sao nhất quán ngay cả khi máy chủ đang chạy; ghi vào data/backup/db_YYYY-MM-DD_HHmm.db; chạy PRAGMA integrity_check trên bản sao; CHỈ KHI bản sao hợp lệ mới xoá các bản db_* cũ (chỉ giữ MỘT bản mới nhất); ghi nhật ký vào data/backup/backup.log. Script npm db:backup.', '1) Script sao lưu: tạo bản sao nhất quán ngay cả khi máy chủ đang chạy; kiểm tra tính toàn vẹn của bản sao; chỉ khi hợp lệ mới xoá bản cũ (giữ [SỐ BẢN]); ghi nhật ký.'),
      T('2) scripts/restore-db.mjs: nhận đường dẫn bản sao lưu, kiểm tra tính toàn vẹn, hỏi xác nhận, tự sao lưu bản hiện tại thành data/backup/truoc-khi-khoi-phuc_*.db rồi mới thay thế; yêu cầu dừng máy chủ trước khi khôi phục. Script npm db:restore.', '2) Script khôi phục: kiểm tra bản sao, hỏi xác nhận, tự sao lưu bản hiện tại trước khi thay thế, yêu cầu dừng máy chủ trước khi khôi phục.'),
      T('3) Lập lịch sao lưu 10:00 mỗi ngày bằng cách mở rộng scripts/schedule-backup.ps1 (Windows Task Scheduler) để chạy cả data:backup và db:backup.', '3) Lập lịch sao lưu hằng ngày lúc [GIỜ] theo hệ điều hành của bạn.'),
      '4) Hướng dẫn trong docs/sao-luu.md: cách sao lưu, cách khôi phục từng bước, cách kiểm tra bản sao còn dùng được, và giới hạn của kế hoạch (điều gì vẫn có thể mất, ví dụ dữ liệu phát sinh giữa hai lần sao lưu).',
      DONE('chạy db:backup, thêm một phiếu mới, chạy db:restore bằng bản sao lưu và thấy phiếu mới biến mất (quay về đúng thời điểm sao lưu); chụp lại kết quả để làm bằng chứng đã THỬ khôi phục'),
    ]),
  ],
}

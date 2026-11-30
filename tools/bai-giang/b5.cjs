const { P, T } = require('./lib.cjs')

const READ = 'Đọc CLAUDE.md và docs/mo-ta.md trước khi làm.'
const PLACEHOLDER = '[TIÊU CHÍ XONG RIÊNG CỦA BƯỚC NÀY: ĐIỀU BẠN SẼ CHẠY VÀ KIỂM TRA]'
const DONE = (ready) => `Tiêu chí xong: ${T(ready, PLACEHOLDER)}. Khi xong, tóm tắt các tệp đã tạo hoặc sửa, cách chạy và những chỗ bạn chưa chắc.`

module.exports = {
  n: 5,
  file: 'B5-Kiem-thu-va-Publish',
  title: 'Kiểm thử & Publish',
  before: [
    'Kiểm thử xong rồi mới publish. Publish chỉ là lần đầu đưa ứng dụng ra người dùng; sau đó còn sao lưu, theo dõi và cập nhật.',
    'Cần tài khoản GitHub (mã nguồn đã đẩy lên) và tài khoản trên nền tảng hosting. Prompt dùng ngay của bước này chọn sẵn Vercel cho giao diện và Render cho máy chủ Node; muốn nền tảng khác thì dùng tệp Sample. Giá và giới hạn gói miễn phí của các nền tảng thay đổi theo thời gian, hãy đọc trang chính thức trước khi chọn.',
    'Nếu chưa làm Bước 4 (chưa có máy chủ) vẫn publish được giao diện như một bản DEMO với dữ liệu mẫu; khi đó bỏ qua phần máy chủ ở Prompt 5.6 và ghi rõ trên trang “dữ liệu mẫu, không dùng cho dữ liệu thật”.',
  ],
  prompts: [
    P('5.1', 'Kế hoạch kiểm thử và ma trận phân quyền', 'tối thiểu 25 test case và bảng vai trò × chức năng, lưu vào docs/ke-hoach-kiem-thu.md', [
      READ,
      T('Đọc docs/mo-ta.md, docs/yeu-cau.md, docs/user-flow.md và docs/api.md (nếu có). Viết KẾ HOẠCH KIỂM THỬ cho StockWise.', 'Đọc docs/mo-ta.md, docs/yeu-cau.md, docs/user-flow.md và docs/api.md (nếu có). Viết KẾ HOẠCH KIỂM THỬ cho [TÊN ỨNG DỤNG].'),
      '1) TEST CASE thủ công: bảng: mã | tiền điều kiện | các bước | kết quả mong đợi | loại. Ít nhất 25 ca gồm: 12 ca chức năng chính, 6 ca phân quyền (mỗi vai trò thử làm điều không được phép), 4 ca dữ liệu sai hoặc biên, 3 ca truy cập (chỉ dùng bàn phím, màn hình hẹp, chế độ tối).',
      T('Các ca bắt buộc có: Thủ kho xuất vượt tồn bị chặn và không ghi phiếu; Thủ kho mở Settings bằng địa chỉ trực tiếp thấy No access; Thu mua tạo phiếu nhập 2 dòng để trống chiết khấu thì dùng mức gợi ý và tổng tiền khớp tính tay; Thủ kho không thấy bất kỳ dữ liệu chiết khấu nào ở Dashboard, Transactions, tệp CSV; đổi ngưỡng Fast moving ở Settings thì phân loại đổi theo; số phiếu không bao giờ trùng; tải PDF và Word của một phiếu có dấu tiếng Việt đúng; tải lại trang vẫn giữ dữ liệu.', 'Các ca bắt buộc phải có: [LIỆT KÊ 8–10 TÌNH HUỐNG QUAN TRỌNG NHẤT CỦA ỨNG DỤNG, ĐẶC BIỆT CÁC QUY TẮC CHẶN VÀ QUY TẮC PHÂN QUYỀN].'),
      '2) MA TRẬN PHÂN QUYỀN: hàng là chức năng hoặc endpoint, cột là các vai trò và “chưa đăng nhập”; ô ghi kết quả mong đợi (cho phép, 401, 403 hoặc “không có trường X”).',
      '3) Cột “Kết quả thực tế” và “Đạt?” để trống cho người kiểm thử điền.',
      'Ràng buộc: kết quả mong đợi phải kiểm tra được (có con số, thông báo hoặc mã trạng thái cụ thể); không viết ca cho tính năng nằm ngoài phạm vi (Won’t). Lưu vào docs/ke-hoach-kiem-thu.md.',
    ]),

    P('5.2', 'Kiểm thử tự động cho logic nghiệp vụ', 'bộ kiểm thử Vitest cho src/core chạy bằng npm test', [
      READ,
      T('Cài Vitest và viết kiểm thử tự động cho logic thuần trong src/core (engine.ts, slips.ts, numwords.ts, discount.ts, seed.ts). Thêm script npm test. KHÔNG sửa mã nguồn để cho kiểm thử qua; nếu phát hiện lỗi thì báo lại.', 'Cài công cụ kiểm thử tự động [TÊN CÔNG CỤ] và viết kiểm thử cho logic thuần của ứng dụng: [CÁC TỆP LOGIC]. Thêm script npm test. KHÔNG sửa mã nguồn để cho kiểm thử qua; nếu phát hiện lỗi thì báo lại.'),
      'Quy tắc chung: mỗi hàm có ít nhất 3 ca (bình thường, biên, sai); dùng dữ liệu NHỎ mà tôi có thể tự tính tay, ghi cách tính trong chú thích của từng ca; không phụ thuộc giao diện hay trình duyệt.',
      T('Các ca bắt buộc:\n- engine: một SKU với 3 phiếu (nhập 100, xuất 30, xuất 20) cho tồn đúng, tuổi tồn FIFO đúng; vòng quay và DOH đúng theo công thức với số tính tay; zScore(0.95) gần 1.645; tồn kho an toàn, ROP, số lượng đề xuất làm tròn lên theo quy cách đặt; phân loại FAST, MEDIUM, SLOW, DEAD đúng tại các giá trị ngay sát ngưỡng; mỗi mã cảnh báo (STOCKOUT, BELOW_SS, REORDER, EXPIRED, EXPIRY_RISK, DEAD, OVERSTOCK, AGING) được kích hoạt đúng khi đủ điều kiện và không kích hoạt khi chưa đủ; lô quá hạn và lô cận date.\n- slips: newSlipNo không trùng số đã có; buildSlips gom đúng dòng cùng loại và cùng số chứng từ; tổng tiền phiếu nhập đúng sau chiết khấu.\n- numwords: 0, 15, 21, 101, 1.001, 1.250.000, 2.000.000.000 và số lẻ đọc đúng (lẻ, mốt, tư, lăm).\n- discount: discountFor luôn trong khoảng 0 đến 0.15; tổng hợp chiết khấu khớp tính tay.\n- seed: generateSeed gọi hai lần cho cùng kết quả; không có tồn âm ở bất kỳ ngày nào; số SKU FAST, MEDIUM, SLOW, DEAD nằm trong khoảng gần 19, 48, 11, 8.', 'Các ca bắt buộc: [LIỆT KÊ TỪNG HÀM QUAN TRỌNG VÀ CÁC TÌNH HUỐNG PHẢI KIỂM TRA, KỂ CẢ GIÁ TRỊ SÁT NGƯỠNG VÀ DỮ LIỆU RỖNG].'),
      DONE('chạy npm test và tất cả đạt; cố ý đổi một công thức trong engine.ts thì ít nhất một kiểm thử báo lỗi (rồi hoàn lại)'),
    ]),

    P('5.3', 'Kiểm thử máy chủ API', 'bộ kiểm thử API cho phân quyền, dữ liệu sai và giao dịch', [
      READ,
      T('Viết kiểm thử tự động cho máy chủ trong server bằng Vitest và supertest (dùng cơ sở dữ liệu SQLite tạm trong bộ nhớ hoặc tệp tạm, KHÔNG dùng data/stockwise.db thật). Thêm script npm test:api.', 'Viết kiểm thử tự động cho máy chủ bằng [CÔNG CỤ KIỂM THỬ API] (dùng cơ sở dữ liệu tạm, KHÔNG dùng cơ sở dữ liệu thật). Thêm script npm test:api.'),
      T('Gồm:\n1) Ma trận quyền: với mỗi vai trò (admin, thumua, thukho, chưa đăng nhập) gọi từng endpoint của docs/api.md và so với kết quả mong đợi (cho phép, 401, 403).\n2) Lọc trường: phản hồi danh sách giao dịch và danh sách phiếu cho thukho không chứa supplier, listPrice, discountPct và không có phiếu nhập.\n3) Dữ liệu sai: số lượng âm hoặc bằng 0, thiếu trường bắt buộc, sản phẩm không tồn tại, chiết khấu trên 50%, số chứng từ gửi từ giao diện bị bỏ qua.\n4) Giao dịch: tạo phiếu xuất 3 dòng mà dòng thứ hai vượt tồn thì không dòng nào được ghi và nhận 409; tạo phiếu hợp lệ thì tồn giảm đúng.\n5) Đồng thời: hai yêu cầu xuất cùng một mặt hàng chỉ còn đủ cho một yêu cầu thì đúng một yêu cầu thành công.\n6) Đăng nhập: sai mật khẩu 6 lần liên tiếp bị chặn; cookie có httpOnly; mật khẩu không bao giờ xuất hiện trong phản hồi hay nhật ký.', 'Gồm:\n1) Ma trận quyền: với mỗi vai trò và “chưa đăng nhập”, gọi từng endpoint và so với kết quả mong đợi.\n2) Lọc trường: [VAI TRÒ NÀO KHÔNG ĐƯỢC NHẬN TRƯỜNG NÀO].\n3) Dữ liệu sai: [CÁC TRƯỜNG HỢP SAI CẦN THỬ].\n4) Giao dịch: ghi nhiều dòng mà một dòng sai thì không dòng nào được ghi.\n5) Đồng thời: hai yêu cầu cùng lúc cho tài nguyên chỉ đủ một yêu cầu thì đúng một thành công.\n6) Đăng nhập: giới hạn thử sai, cookie an toàn, mật khẩu không xuất hiện ở đâu.'),
      DONE('chạy npm run test:api và tất cả đạt; in bảng kết quả ma trận quyền dạng vai trò × endpoint để tôi đưa vào báo cáo'),
    ]),

    P('5.4', 'Đo và tối ưu hiệu năng, truy cập bằng Lighthouse', 'điểm Lighthouse trước và sau, lưu vào docs/lighthouse.md', [
      READ,
      'Đo và cải thiện hiệu năng và truy cập của ứng dụng.',
      T('1) Chạy npm run build rồi npm run preview. Dùng Lighthouse (lệnh npx lighthouse, hoặc Chrome DevTools nếu không chạy được lệnh) đo các trang trang chủ, Dashboard, Inventory, Transactions ở chế độ máy tính để bàn. Ghi bảng điểm 4 hạng mục: Performance, Accessibility, Best Practices, SEO, TRƯỚC khi sửa.', '1) Chạy npm run build rồi npm run preview. Dùng Lighthouse (lệnh npx lighthouse, hoặc Chrome DevTools nếu không chạy được lệnh) đo các trang [LIỆT KÊ CÁC TRANG CHÍNH] ở chế độ máy tính để bàn. Ghi bảng điểm 4 hạng mục: Performance, Accessibility, Best Practices, SEO, TRƯỚC khi sửa.'),
      T('2) Phân tích nguyên nhân điểm thấp và sửa theo thứ tự ưu tiên. Gợi ý cần xem: video nền hero rất nặng (khoảng 8 MB) – nén lại hoặc chỉ nạp metadata, giữ ảnh poster, không tự tải khi người dùng bật giảm chuyển động hoặc đang dùng dữ liệu di động; ảnh quá lớn so với khung hiển thị – dùng kích thước vừa đủ và thuộc tính loading lazy ngoài màn hình đầu; trang nào chưa tải lười; chunk quá lớn (kiểm tra bằng báo cáo của npm run build); thư viện tạo PDF và Word chỉ được nạp khi bấm nút tải.', '2) Phân tích nguyên nhân điểm thấp và sửa theo thứ tự ưu tiên. Những chỗ hay gặp: [VIDEO / ẢNH NẶNG, TRANG CHƯA TẢI LƯỜI, THƯ VIỆN LỚN NẠP SỚM, FONT]. Chỉ sửa điều đo được là có vấn đề.'),
      '3) Với hạng mục Accessibility: sửa các lỗi Lighthouse nêu (tương phản, nhãn thiếu, tên nút) và tự kiểm tra thêm bằng bàn phím.',
      '4) Chạy lại và ghi điểm SAU khi sửa. Mục tiêu gợi ý: Accessibility từ 90 trở lên. Điểm nào chưa đạt thì giải thích lý do thật sự (không che giấu).',
      'Lưu bảng trước/sau, các thay đổi đã làm và điểm còn tồn đọng vào docs/lighthouse.md. Không đổi giao diện ngoài những gì cần để sửa lỗi đo được.',
    ]),

    P('5.5', 'Danh sách kiểm tra trước khi publish', 'checklist riêng cho dự án với bằng chứng từng mục, lưu vào docs/truoc-khi-publish.md', [
      READ,
      'Đọc toàn bộ mã nguồn của dự án (cấu trúc thư mục, package.json, tệp cấu hình, nơi gọi API, tệp .env.example, .gitignore) và lập DANH SÁCH KIỂM TRA TRƯỚC KHI PUBLISH dành riêng cho dự án này.',
      'Nhóm kiểm tra:',
      '- Bảo mật: khoá, mật khẩu, chuỗi kết nối không nằm trong mã hay lịch sử Git; .env không bị commit; mật khẩu mẫu của tài khoản demo đã được đổi; CORS chỉ cho phép địa chỉ giao diện; cookie an toàn; giới hạn đăng nhập sai; quyền ở máy chủ.',
      '- Cấu hình: mọi địa chỉ và bí mật lấy từ biến môi trường; có .env.example đầy đủ tên biến; địa chỉ gốc (base) của Vite phù hợp nơi đặt ứng dụng; kiểu điều hướng hoạt động khi tải lại trang ở một trang con.',
      '- Dữ liệu: dữ liệu mẫu hay dữ liệu thử cần xoá; cơ sở dữ liệu nằm trên ổ đĩa bền của nền tảng; đã có sao lưu và đã thử khôi phục.',
      '- Chất lượng: npm run build, npm test, npm run test:api đều đạt; không có lỗi đỏ trong Console ở các trang chính; điểm Lighthouse đã ghi.',
      '- Tài liệu: README, hướng dẫn người dùng, kế hoạch vận hành.',
      'Định dạng: bảng: hạng mục | trạng thái hiện tại (đạt / chưa đạt / chưa rõ) | bằng chứng (tệp và dòng, hoặc lệnh đã chạy) | việc cần làm. Chỉ đánh “đạt” khi THẤY bằng chứng; không thấy thì ghi “chưa rõ”. Cuối cùng liệt kê tối đa 5 việc quan trọng nhất phải làm trước khi publish. Lưu vào docs/truoc-khi-publish.md.',
    ]),

    P('5.6', 'Hướng dẫn đưa lên mạng từng bước', 'giao diện trên Vercel, máy chủ trên Render, có kiểm tra sau khi deploy', [
      READ,
      T('Tôi là người mới. Dự án StockWise: giao diện Vite + React + TypeScript ở thư mục gốc; máy chủ Node.js + Express + SQLite ở thư mục server; mã đã nằm trên GitHub. Tôi muốn đưa giao diện lên Vercel và máy chủ lên Render.', 'Tôi là người mới. Dự án [TÊN ỨNG DỤNG]: giao diện [CÔNG NGHỆ] ở [THƯ MỤC]; máy chủ [CÔNG NGHỆ] ở [THƯ MỤC]; mã đã nằm trên GitHub tại [TÊN KHO]. Tôi muốn đưa giao diện lên [NỀN TẢNG GIAO DIỆN] và máy chủ lên [NỀN TẢNG MÁY CHỦ].'),
      'Hãy hướng dẫn TỪNG BƯỚC đánh số, mỗi bước nói rõ: bấm vào đâu, điền gì, kết quả mong đợi. Gồm:',
      '1) Chuẩn bị: dựa trên docs/truoc-khi-publish.md, nhắc các việc phải xong trước khi bắt đầu.',
      '2) Máy chủ: kết nối kho mã, thư mục gốc là server, lệnh build và lệnh chạy, cổng, bảng biến môi trường cần khai báo (cho tôi TÊN biến và ý nghĩa, KHÔNG cần giá trị thật; JWT_SECRET phải tạo ngẫu nhiên và dài), ALLOWED_ORIGIN đặt thành địa chỉ giao diện sau khi có.',
      'QUAN TRỌNG – dữ liệu SQLite: kiểm tra và nói rõ gói tôi dùng trên nền tảng máy chủ có ổ đĩa BỀN không; nếu ổ đĩa bị xoá khi khởi động lại thì dữ liệu sẽ mất. Nếu không có ổ đĩa bền ở gói tôi dùng, hãy nói thẳng và đề xuất giải pháp (gắn ổ đĩa bền hoặc chuyển sang PostgreSQL) cùng việc phải sửa trong mã.',
      '3) Giao diện: kết nối kho mã, lệnh build npm run build, thư mục đầu ra dist, biến môi trường VITE_API_URL trỏ tới địa chỉ máy chủ; vì ứng dụng dùng điều hướng dạng #/trang nên không cần cấu hình chuyển hướng.',
      '4) Kiểm tra bản xem trước, rồi đưa lên bản chính thức. Nếu muốn dùng tên miền riêng: các bước trỏ DNS và bật HTTPS.',
      '5) Kiểm tra nhanh sau khi deploy (smoke test) bằng thiết bị và mạng khác máy của tôi: đăng nhập từng vai trò, làm trọn một luồng chính, tải lại trang con, mở Console không có lỗi đỏ, thử sai mật khẩu nhiều lần có bị giới hạn.',
      'Nếu bạn không chắc giao diện hiện tại của nền tảng, hãy nói rõ và chỉ cho tôi tên mục cần tìm trong tài liệu chính thức thay vì đoán. Lưu hướng dẫn vào docs/huong-dan-deploy.md.',
    ]),

    P('5.7', 'README, hướng dẫn người dùng và kế hoạch vận hành', 'ba tài liệu bàn giao: README.md, docs/huong-dan-su-dung.md, docs/van-hanh.md', [
      READ,
      'Dựa trên mã nguồn và mô tả của dự án, viết 3 tài liệu bằng tiếng Việt:',
      '1) README.md cho lập trình viên kế tiếp: mục đích; công nghệ; cách cài và chạy trên máy (từng lệnh); danh sách biến môi trường (tên và ý nghĩa, không giá trị thật); cách build, kiểm thử và deploy; cấu trúc thư mục; các hạn chế đã biết.',
      T('2) docs/huong-dan-su-dung.md cho người dùng cuối, mỗi vai trò (Admin, Thu mua, Thủ kho) tối đa 1 trang gồm: đăng nhập; 3 việc chính theo từng bước đánh số (Thủ kho: lập phiếu xuất và tải phiếu để ký; Thu mua: lập phiếu nhập kèm giá và chiết khấu; Admin: đọc cảnh báo và chỉnh tham số); 3 lỗi thường gặp và cách xử lý.', '2) docs/huong-dan-su-dung.md cho người dùng cuối, mỗi vai trò tối đa 1 trang gồm: đăng nhập; 3 việc chính theo từng bước đánh số; 3 lỗi thường gặp và cách xử lý. Các vai trò: [DANH SÁCH VAI TRÒ VÀ VIỆC CHÍNH CỦA TỪNG VAI TRÒ].'),
      '3) docs/van-hanh.md: kế hoạch vận hành 1 trang: sao lưu (tần suất, nơi lưu, cách khôi phục, tần suất thử khôi phục); theo dõi (xem nhật ký ở đâu, dấu hiệu bất thường); cập nhật (làm trên một nhánh, kiểm tra bản xem trước, rồi hợp nhất); quay về bản cũ (các bước cụ thể trên nền tảng đã chọn); xử lý sự cố (ai làm gì trong 30 phút đầu); bảo trì định kỳ (cập nhật thư viện, kiểm tra quyền, đổi khoá bí mật). Có bảng: hạng mục | việc | tần suất | người chịu trách nhiệm.',
      'Ràng buộc: chỉ nêu điều có thật trong dự án; điều chưa chắc ghi “cần xác nhận”; không bịa lệnh hay đường dẫn. Nêu rõ các giới hạn còn lại của ứng dụng.',
    ]),

    P('5.8', 'Xử lý lỗi sau khi deploy', 'danh sách nguyên nhân có khả năng nhất và cách kiểm tra nhanh trước khi sửa', [
      'Ứng dụng chạy đúng trên máy tôi nhưng sau khi deploy gặp vấn đề.',
      'Địa chỉ: [ĐỊA CHỈ ỨNG DỤNG ĐÃ DEPLOY].',
      'Việc tôi làm: [BƯỚC BẠN ĐANG LÀM].',
      'Mong đợi: [ĐIỀU MONG ĐỢI]. Thực tế: [ĐIỀU ĐÃ XẢY RA].',
      'Nhật ký build hoặc triển khai nguyên văn: [DÁN NGUYÊN VĂN].',
      'Lỗi trong Console của trình duyệt nguyên văn (nhấn F12): [DÁN NGUYÊN VĂN].',
      'Thẻ Network cho thấy yêu cầu bị lỗi: [MÃ TRẠNG THÁI VÀ ĐỊA CHỈ YÊU CẦU].',
      '(Tôi đã che mọi khoá, mật khẩu và chuỗi kết nối trước khi dán.)',
      '',
      'Hãy liệt kê 3 đến 5 NGUYÊN NHÂN có khả năng nhất theo thứ tự (ví dụ: thiếu biến môi trường, sai địa chỉ API, CORS, địa chỉ gốc sai, điều hướng, lẫn HTTP và HTTPS, cookie không được gửi giữa hai tên miền, ổ đĩa không bền), với mỗi nguyên nhân nêu cách kiểm tra nhanh để biết có đúng không TRƯỚC khi sửa mã.',
    ], { only: 'sample' }),
  ],
}

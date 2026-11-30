const { P, T } = require('./lib.cjs')

module.exports = {
  n: 2,
  file: 'B2-UI-Design',
  title: 'UI Design',
  before: ['Mở Claude Code trong thư mục dự án. Chuẩn bị ảnh giao diện mẫu bạn thích (sẽ đính kèm ở Prompt 2.1) và tài liệu chuẩn biểu đồ nếu có (Prompt 2.5).', 'Kết quả của bước này nằm trong thư mục design. Chưa viết mã ứng dụng ở bước này.'],
  prompts: [
    P('2.1', 'Rút style guide từ ảnh mẫu', 'tệp design/style-guide.md', [
      T('(Đính kèm: design/reference/reference.png – ảnh mẫu trang chủ; ảnh mẫu dashboard; ảnh mẫu trang đăng nhập; design/template/template1.jpg – mẫu phiếu in.)', '(Đính kèm 1–4 ảnh giao diện mẫu bạn thích và cho biết mỗi ảnh dùng cho trang nào: [TÊN TỆP VÀ TRANG TƯƠNG ỨNG].)'),
      T('Dự án: StockWise – web app quản trị tồn kho FMCG, người dùng là nhân viên kho và thu mua làm việc nhiều giờ trên máy tính, cần giao diện dễ nhìn lâu.', 'Dự án: [TÊN ỨNG DỤNG] – [MÔ TẢ NGẮN]; người dùng: [AI, DÙNG TRONG HOÀN CẢNH NÀO].'),
      '',
      'Hãy phân tích phong cách của các ảnh và viết STYLE GUIDE gồm: (1) bố cục tổng thể từng loại trang; (2) bảng màu với mã hex ước lượng và vai trò từng màu; (3) kiểu chữ (đậm nhạt, in hoa, cỡ chữ, chữ nào dùng cho tiêu đề và số lớn); (4) bo góc, viền, độ đậm bóng; (5) cách dùng ảnh; (6) cảm xúc chung (ba từ).',
      T('Hướng phong cách đã chọn: “logistics đêm” – nền xanh đêm, ảnh lớn tràn màn hình, tiêu đề cô đặc in hoa, điểm nhấn hổ phách và xanh tuyến biển, viền mảnh, bo góc nhỏ 6–12 px, không đổ bóng nặng. Trang chủ tràn toàn màn hình, không có dải chữ thương hiệu cỡ lớn. Trang nghiệp vụ dùng khung dashboard có thanh bên và thanh trên.', 'Hướng phong cách tôi muốn: [MÔ TẢ BẰNG 2–3 CÂU].'),
      'Ràng buộc: CHỈ mô tả phong cách để học theo; KHÔNG sao chép logo, tên thương hiệu, chữ hay hình minh hoạ có trong ảnh mẫu. Mỗi nhận định phải nhìn thấy được trong ảnh, đừng suy diễn thêm.',
      'Cuối cùng nêu 3 điểm trong ảnh mẫu có thể KHÔNG hợp với người dùng của dự án và vì sao. Lưu vào design/style-guide.md.',
    ]),

    P('2.2', 'Design tokens sáng và tối, có kiểm tra tương phản', 'design/tokens.css, design/tokens.md và một script đo tương phản', [
      'Đọc design/style-guide.md. Tạo bộ DESIGN TOKENS cho cả chế độ TỐI (mặc định) và chế độ SÁNG.',
      T('Chế độ tối: nền trang #0a1322; nền phụ #0d1829; bề mặt thẻ #101c31; bề mặt nổi #15243f; nền ô nhập #0b1526; viền rgba(170,190,225,0.14) và viền đậm rgba(170,190,225,0.28); chữ chính #eef2f8; chữ phụ #9aa7bf; chữ mềm #c9d2e3; màu nhấn hổ phách #f2a54a (đậm hơn khi rê chuột #ffbb66); xanh tuyến biển #5aa9ff; thành công #46c08a; cảnh báo #e8b13c; lỗi #ff6b5b; chữ báo thành công #6fd7a5; chữ cảnh báo #f0c25a; màu chữ trên nút hổ phách #1a1205; màu viền focus #8fc2ff.', 'Chế độ tối: [LIỆT KÊ GIÁ TRỊ: nền trang, nền phụ, bề mặt thẻ, bề mặt nổi, nền ô nhập, viền, chữ chính, chữ phụ, màu nhấn, màu thành công, cảnh báo, lỗi, màu viền focus].'),
      T('Chế độ sáng: nền trang #eef2f7; nền phụ #f7f9fc; bề mặt thẻ #ffffff; bề mặt nổi #e7edf6; viền rgba(15,30,55,0.12) và đậm rgba(15,30,55,0.24); chữ chính #0f1b2d; chữ phụ #536079; chữ mềm #33415a; màu nhấn #b4590a (đậm hơn để đạt tương phản trên nền sáng); xanh biển #1f6fd1; thành công #17804e; cảnh báo #8f6200; lỗi #c4321f; chữ trên nút nhấn #ffffff; viền focus #1a56db. Không đảo màu máy móc: nền sáng, nhấn đậm hơn.', 'Chế độ sáng: [LIỆT KÊ GIÁ TRỊ TƯƠNG ỨNG; KHÔNG ĐẢO MÀU MÁY MÓC, CHỌN LẠI ĐỂ ĐẠT TƯƠNG PHẢN].'),
      T('Màu biểu đồ chuẩn IBCS (thang xám): chế độ tối ac #e3e9f2, g2 #9fadc2, g3 #66758d, g4 #3b475c, chữ trên ac #0a1322; chế độ sáng ac #2d3648, g2 #6b7a90, g3 #a9b4c4, g4 #d5dce6, chữ trên ac #ffffff. Màu độ lệch tốt #38a169 và xấu #e53e3e dùng chung hai chế độ và CHỈ dùng cho độ lệch.', 'Màu biểu đồ: [THANG XÁM CHO SỐ LIỆU THỰC TẾ VÀ PHÂN ĐOẠN; MÀU CHO ĐỘ LỆCH TỐT / XẤU – CHỈ DÙNG CHO ĐỘ LỆCH].'),
      T('Chữ: tiêu đề và số lớn dùng Oswald (in hoa, cô đặc); nội dung dùng Inter; cả hai có bộ ký tự tiếng Việt. Thang cỡ chữ 12 / 14 / 16 / 20 / 28 / 40 px. Khoảng cách theo thang 4 (4, 8, 12, 16, 24, 32, 48). Bo góc 8 px và 12 px. Chuyển động: dưới 300 ms, ba đường cong easing (ra, vào-ra, ngăn kéo).', 'Chữ: [FONT TIÊU ĐỀ, FONT NỘI DUNG – CÓ KÝ TỰ TIẾNG VIỆT]; thang cỡ chữ [CÁC CỠ]; khoảng cách [THANG]; bo góc [CÁC MỨC]; chuyển động [THỜI LƯỢNG].'),
      '',
      'Yêu cầu đầu ra:',
      '1) design/tokens.css: khối :root cho chế độ tối và một khối áp dụng khi thẻ html có thuộc tính data-theme bằng light cho chế độ sáng, tên biến bắt đầu bằng --, có chú thích nhóm.',
      '2) design/tokens.md: bảng tên token | giá trị sáng | giá trị tối | dùng cho.',
      '3) Một script Node nhỏ design/contrast.mjs tính tỉ lệ tương phản theo công thức WCAG 2 cho các cặp: chữ chính trên nền trang, chữ phụ trên nền trang, chữ chính trên bề mặt thẻ, chữ phụ trên bề mặt thẻ, chữ trên nút nhấn, màu nhấn trên nền, màu lỗi trên nền, chữ báo thành công và cảnh báo trên bề mặt thẻ — ở cả hai chế độ. In bảng kết quả và đánh dấu cặp nào dưới 4,5 : 1 (chữ thường).',
      '4) Chạy script, sửa giá trị token nào không đạt (giữ gần màu gốc nhất có thể) rồi chạy lại cho đến khi đạt. Báo cáo các giá trị đã chỉnh.',
    ]),

    P('2.3', 'Bộ thành phần giao diện và mọi trạng thái', 'design/components.md và trang xem thử design/components.html', [
      'Đọc design/style-guide.md và design/tokens.css. Thiết kế BỘ THÀNH PHẦN giao diện dùng chung.',
      T('Danh sách thành phần: nút (chính màu nhấn, phụ viền mảnh, nguy hiểm, nút icon, cỡ nhỏ); ô nhập, ô chọn, ô tìm kiếm, nút chọn một trong nhiều (segmented), chip lọc có số đếm; huy hiệu phân loại (Fast, Trung bình, Slow, Không luân chuyển) và huy hiệu trạng thái (Nghiêm trọng, Cảnh báo, Ổn định); thẻ nội dung có tiêu đề và phụ đề; thẻ chỉ số (biểu đồ nhỏ, số lớn, phần trăm so với kỳ trước, mũi tên tăng giảm); bảng (tiêu đề in hoa giãn chữ, số căn phải, dòng bấm được); ngăn kéo bên phải; hộp thoại giữa màn hình (cỡ thường và cỡ rộng); thông báo ngắn (toast); khung chờ tải (skeleton); trạng thái rỗng; thanh tiến độ; lịch tháng nhỏ có chấm màu; công tắc sáng/tối.', 'Danh sách thành phần: [LIỆT KÊ THÀNH PHẦN ỨNG DỤNG CẦN: nút, ô nhập, bảng, thẻ, hộp thoại, thông báo, trạng thái rỗng, khung chờ tải, …].'),
      'Với mỗi thành phần nêu đủ trạng thái: mặc định, rê chuột, đang chọn bằng bàn phím (focus), nhấn, vô hiệu, lỗi (nếu có), và cả hai chế độ sáng/tối.',
      'Ràng buộc: chỉ dùng biến trong tokens.css, không ghi cứng mã màu; vùng chạm tối thiểu 24×24 px; hover chỉ áp dụng trong media (hover: hover) and (pointer: fine); nút có hiệu ứng nhấn thu nhỏ nhẹ; không dùng transition: all; xử lý prefers-reduced-motion.',
      'Đầu ra: (1) design/components.md: bảng thành phần | trạng thái | token sử dụng | ghi chú truy cập; (2) design/components.html: một trang HTML xem thử mọi thành phần với đủ trạng thái, có nút đổi sáng/tối. Mở được trong Chrome mà không cần cài gì.',
    ]),

    P('2.4', 'Quy tắc hình ảnh và danh sách ảnh cần có', 'design/image-guide.md', [
      T('Dự án StockWise dùng ảnh ở các chỗ sau: ba thẻ Air / Road / Sea trên trang chủ (mỗi thẻ một ảnh cho chế độ sáng và một ảnh cho chế độ tối, tỉ lệ 10:7, 960×672 px); banner trang Dashboard theo từng bộ lọc (Air, Road, Sea, mỗi loại ảnh sáng và tối, tỉ lệ 3:1, 1200×400 px; riêng bộ lọc All ghép ba ảnh thẻ); ba ảnh bản đồ tuyến vận tải 16:9 cho mục trình chiếu; ảnh nền trang đăng nhập (ngang, từ 1280 px); video nền hero trang chủ (mp4, tắt tiếng, lặp, kèm ảnh poster).', 'Ứng dụng dùng ảnh ở các chỗ sau: [LIỆT KÊ TỪNG CHỖ DÙNG ẢNH, KÍCH THƯỚC VÀ TỈ LỆ, CÓ CẦN BẢN SÁNG / TỐI KHÔNG].'),
      '',
      'Hãy viết hướng dẫn hình ảnh design/image-guide.md gồm:',
      T('1) Bảng: tên tệp (đặt trong public/images hoặc public/videos, tên không dấu, ví dụ card-air-light.jpg) | dùng ở đâu | kích thước | yêu cầu nội dung.', '1) Bảng: tên tệp (đặt trong public/images hoặc public/videos, tên không dấu, ví dụ [ten-anh-sang.jpg]) | dùng ở đâu | kích thước | yêu cầu nội dung.'),
      '2) Quy tắc chọn ảnh: ảnh ngang cho khung ngang; chủ thể (máy bay, xe, tàu, sản phẩm) phải nhìn thấy rõ SAU KHI cắt theo khung và đặt ở nửa trên của ảnh thẻ vì nửa dưới bị chữ che; ảnh chế độ tối phải tối và không chói; không có chữ, logo hay hình mờ (watermark) trong ảnh.',
      '3) Quy tắc bản quyền: chỉ dùng ảnh do mình chụp, do mình tạo, hoặc ảnh có giấy phép cho phép sử dụng (đọc điều khoản từng nguồn); không tải ảnh hàng loạt từ mạng xã hội hay từ trang tìm kiếm khi chưa rõ bản quyền; ghi nguồn và giấy phép từng ảnh vào tệp public/images/CREDITS.txt.',
      '4) Quy trình kiểm tra trước khi dùng: cắt thử theo đúng tỉ lệ, xem lại bằng mắt xem chủ thể còn thấy rõ không, rồi mới đưa vào public/images.',
      '5) Quy tắc chỗ chưa có ảnh: dùng thành phần ImageSlot hiện khung nét đứt ghi tên tệp và kích thước cần có; KHÔNG vẽ hình minh hoạ giả bằng CSS.',
      '6) Quy tắc video nền: tự chạy, tắt tiếng, lặp, có nút tạm dừng; khi người dùng chọn giảm chuyển động thì không tự chạy; dung lượng nên dưới 5 MB nếu có thể.',
    ]),

    P('2.5', 'Quy tắc biểu đồ theo chuẩn IBCS', 'design/chart-rules.md – quy tắc và cách áp dụng cho từng biểu đồ của ứng dụng', [
      T('(Đính kèm tài liệu chuẩn biểu đồ: design/reference/IBCS - Standard.docx.)', '(Đính kèm tài liệu chuẩn biểu đồ của bạn: [TÊN TỆP].)'),
      'Đọc tài liệu và design/tokens.md. Viết design/chart-rules.md áp dụng chuẩn đó cho các biểu đồ của ứng dụng.',
      T('Các biểu đồ của StockWise: dòng hàng nhập/xuất theo tuần (chuỗi thời gian); chi phí logistics theo phương thức hoặc theo loại phí (danh mục); cơ cấu SKU fast / trung bình / slow / không luân chuyển; vòng quay theo nhóm hàng; giá trị tồn theo nhóm tuổi tồn; xu hướng chiết khấu 12 tuần kết hợp cột và đường; xếp hạng nhà cung cấp hoặc nhóm hàng theo chiết khấu; số phiếu mỗi ngày (cột xếp chồng nhập và xuất); SKU xuất nhiều nhất; tồn theo điều kiện bảo quản.', 'Các biểu đồ của ứng dụng: [LIỆT KÊ TỪNG BIỂU ĐỒ VÀ DỮ LIỆU CỦA NÓ].'),
      T('Định dạng: (1) tóm tắt các quy tắc chung (bỏ lưới, trục số, bóng đổ; nhãn trực tiếp; thang xám cho số liệu thực tế; xanh/đỏ chỉ cho độ lệch; thanh ngang sắp giảm dần; cơ cấu tối đa 4 phần; đơn vị ghi ở phụ đề); (2) bảng: biểu đồ | kiểu nên dùng | cách gắn nhãn | màu | lưu ý; (3) quy ước độ lệch: ví dụ chi phí tăng là bất lợi (đỏ), chiết khấu tăng là thuận lợi (xanh).', 'Định dạng: (1) tóm tắt các quy tắc chung của tài liệu chuẩn; (2) bảng: biểu đồ | kiểu nên dùng | cách gắn nhãn | màu | lưu ý; (3) quy ước độ lệch: [ĐIỀU GÌ TĂNG LÀ THUẬN LỢI, ĐIỀU GÌ TĂNG LÀ BẤT LỢI].'),
      'Ràng buộc: bám đúng tài liệu; chỗ tài liệu không nói thì ghi “theo thông lệ” và nêu rõ để tôi duyệt.',
    ]),

    P('2.6', 'Quy tắc truy cập và chuyển động', 'design/a11y-motion.md – bảng kiểm dùng ở các bước sau', [
      'Đọc design/tokens.md và design/components.md. Viết design/a11y-motion.md gồm hai phần.',
      'Phần 1 – Truy cập theo WCAG 2.2 mức AA, mỗi mục ghi “cách làm” và “cách kiểm tra”: tương phản chữ thường 4,5:1 và chữ lớn, biểu tượng, viền ô nhập 3:1; vùng chạm từ 24×24 px; thấy rõ ô đang chọn bằng bàn phím; mọi ô nhập có nhãn nhìn thấy được; lỗi form dùng role=alert và đặt cạnh ô sai; thông báo dùng vùng aria-live; biểu đồ có role=img và mô tả tóm tắt; biểu tượng trang trí ẩn với trình đọc màn hình; không truyền thông tin chỉ bằng màu; có liên kết “Bỏ qua điều hướng”; dùng thẻ gốc (a, button, dialog).',
      'Phần 2 – Chuyển động: chuyển động giao diện dưới 300 ms (ngoại lệ: ngăn kéo, hộp thoại, thông báo); chỉ có MỘT chuỗi hiệu ứng vào trang (hero); thao tác tần suất cao như tìm nhanh Ctrl K không có hiệu ứng; không dùng easing ease-in, không dùng transition: all, không bắt đầu từ scale(0); hover chỉ trong media (hover: hover) and (pointer: fine); luôn xử lý prefers-reduced-motion (bỏ dịch chuyển, giữ mờ dần); ' + T('chuyển trang bằng View Transitions API có ba kiểu: từ trang chủ vào ứng dụng, từ ứng dụng về trang chủ, giữa các trang trong ứng dụng; lọc và sắp xếp trong cùng một trang không chạy hiệu ứng.', 'chuyển trang bằng View Transitions API: [CÁC KIỂU CHUYỂN TRANG CỦA ỨNG DỤNG; LỌC VÀ SẮP XẾP TRONG CÙNG MỘT TRANG CÓ CHẠY HIỆU ỨNG KHÔNG].') + '',
      'Cuối tệp thêm bảng kiểm 15 dòng để rà soát giao diện trước khi nộp.',
    ]),
  ],
}

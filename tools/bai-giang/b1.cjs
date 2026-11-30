const { P, T } = require('./lib.cjs')

// Quy tắc chung cho mọi wireframe HTML (không có chỗ điền → giống nhau ở cả 2 bản)
const WF_RULES = [
  'Quy tắc chung cho wireframe:',
  '- Một tệp HTML duy nhất, CSS viết trong thẻ style, không dùng thư viện ngoài.',
  '- CHỈ dùng thang xám (nền #f2f2f2, khối #d9d9d9, viền #999, chữ #333). Không màu, không ảnh thật: chỗ ảnh là khối xám có nhãn “Ảnh: …”, chỗ biểu đồ là khối xám có nhãn “Biểu đồ: …”.',
  '- Dùng nội dung thật (tên sản phẩm, số liệu mẫu hợp lý), không dùng Lorem ipsum. Nhãn nút nêu hành động.',
  '- Ở đầu trang có 4 nút chuyển trạng thái xem thử: Bình thường · Đang tải · Rỗng · Lỗi (JavaScript đơn giản). Trạng thái rỗng phải có câu giải thích và nút làm gì tiếp; trạng thái lỗi nói rõ cách làm tiếp.',
  '- Bố cục cho màn hình rộng 1440 px, tự xuống dòng gọn khi hẹp. Mỗi nút hoặc liên kết ghi bằng thuộc tính title là nó dẫn tới đâu.',
  '- Không thêm tính năng ngoài danh sách nội dung dưới đây.',
]
const SHELL = 'Khung ứng dụng dùng chung: thanh bên trái (logo STOCKWISE, menu Dashboard / Inventory / Transactions / Alerts, mục Settings và thẻ “Dữ liệu mẫu” ở đáy) và thanh trên (ô tìm Ctrl K, nút sáng/tối, chuông cảnh báo, thẻ người dùng kèm nút đăng xuất).'

module.exports = {
  n: 1,
  file: 'B1-Wireframe',
  title: 'Wireframe',
  before: ['Mở Claude Code trong thư mục dự án (đã có CLAUDE.md và thư mục docs từ Bước 0).', 'Các wireframe sẽ lưu trong thư mục design/wireframes. Mở từng tệp .html trong Chrome để xem.'],
  prompts: [
    P('1.1', 'Sơ đồ trang và kiểm kê nội dung', 'bảng trang, nội dung từng trang và sơ đồ điều hướng, lưu vào docs/sitemap.md', [
      'Đọc docs/mo-ta.md, docs/yeu-cau.md và docs/user-flow.md.',
      'Nhiệm vụ: lập SƠ ĐỒ TRANG (sitemap) và KIỂM KÊ NỘI DUNG từng trang.',
      T('Các trang: Home (công khai); Login; Dashboard; Inventory; Transactions; Alerts; Settings (chỉ Admin). Tên trang và menu dùng tiếng Anh.', 'Các trang: [LIỆT KÊ TRANG, MỖI TRANG GHI AI ĐƯỢC VÀO]. Tên trang và menu dùng từ của người dùng.'),
      'Định dạng:',
      '1) Bảng: trang | mục đích (1 câu) | vai trò được vào | trang dẫn tới.',
      '2) Với mỗi trang, một bảng: khối nội dung (từ trên xuống) | dữ liệu hiển thị | hành động người dùng làm được | khác biệt theo vai trò (nếu có).',
      '3) Một sơ đồ Mermaid (flowchart TD) thể hiện điều hướng giữa các trang.',
      'Ràng buộc: mọi chức năng Must trong docs/yeu-cau.md phải xuất hiện ở ít nhất một trang; không thêm trang cho chức năng Won’t; menu chính không quá 7 mục.',
      'Cuối cùng liệt kê 3 chỗ bạn chưa chắc. Lưu vào docs/sitemap.md.',
    ]),

    P('1.2', 'Wireframe Home và Login', 'hai tệp design/wireframes/home.html và login.html', [
      'Đọc docs/sitemap.md. Tạo 2 wireframe HTML: design/wireframes/home.html và design/wireframes/login.html.',
      ...WF_RULES,
      '',
      'HOME – nội dung từ trên xuống:',
      '- Thanh menu trong suốt đè lên khối hero cao đúng 1 màn hình: chữ STOCKWISE bên trái; menu Dashboard, Inventory, Transactions, Alerts; bên phải nút sáng/tối, ô tìm Ctrl K, biểu tượng Settings (chỉ hiện nếu có quyền) và nút Sign in (đổi thành Sign out khi đã đăng nhập).',
      '- Hero: khối nền video có nút tạm dừng; nhãn đồng hồ “Ho Chi Minh City · 14:05 GMT+7 · Daytime”; tiêu đề hai dòng “Cargo keeps moving. Business keeps growing.”; một câu mô tả; hai nút hành động.',
      '- Ba thẻ ảnh Air, Road, Sea (chỉ ghi tên phương thức, không thêm chữ Freight), mỗi thẻ một câu mô tả và liên kết sang Dashboard đã lọc theo phương thức.',
      '- Mục bản đồ tuyến vận tải: khối ảnh trình chiếu 3 ảnh bản đồ (có chấm chọn và nút dừng) cùng chú giải tuyến.',
      '- Khối “quy trình” 4 bước nối bằng đường kẻ: Record, Analyze, Alert, Recommend, mỗi bước có biểu tượng và một câu.',
      '- Chân trang có vạch kẻ.',
      '',
      'LOGIN – nội dung:',
      '- Ảnh tràn màn hình; nửa trái hiện rõ với lời chào hai dòng “Welcome back to your supply chain.” và một câu mô tả; nửa phải là cùng ảnh nhưng làm mờ, chứa form.',
      '- Form: tiêu đề “Sign In”; ô tên đăng nhập; ô mật khẩu; ô tick “Ghi nhớ đăng nhập trên máy này”; nút “Đăng nhập”; liên kết “Về trang chủ”; mục thu gọn “Tài khoản dùng thử” liệt kê 3 tên đăng nhập.',
      '- Các ô nhập dạng gạch chân, nhãn nằm trong ô và nổi lên khi gõ. Trạng thái lỗi: “Sai tên đăng nhập hoặc mật khẩu.”',
    ]),

    P('1.3', 'Wireframe Dashboard', 'tệp design/wireframes/dashboard.html (thể hiện cả 3 vai trò)', [
      'Đọc docs/sitemap.md. Tạo wireframe HTML design/wireframes/dashboard.html.',
      ...WF_RULES,
      SHELL,
      'Thêm 3 nút chọn vai trò xem thử: Admin, Thu mua, Thủ kho (chỉ đổi phần chiết khấu / vận hành kho bên dưới).',
      '',
      'DASHBOARD – nội dung từ trên xuống:',
      '- Banner chào: dòng “Good afternoon · 14:05 GMT+7”, tiêu đề “Let’s keep stock moving today.”, một câu phụ; bên phải khối ảnh tràn đến mép, đổi theo bộ lọc.',
      '- Bộ lọc phương thức vận tải: All / Air / Road / Sea (4 nút chọn một).',
      '- Hàng 4 thẻ chỉ số: Giá trị tồn kho (kèm số SKU và DOH), Vòng quay / năm, Chuyến vận tải 30 ngày, Chi phí logistics 30 ngày; mỗi thẻ có biểu tượng, số lớn, phần trăm so với kỳ trước và đường xu hướng nhỏ.',
      '- Hàng 1 (hai khối, trái rộng gấp đôi phải): “Goods flow” biểu đồ đường nhập và xuất theo tuần, có chọn 8 / 12 / 26 tuần; “Upcoming runs” danh sách 6 chuyến sắp khởi hành.',
      '- Hàng 2: “Logistics cost breakdown” (4 ô tổng + thanh ngang chi phí theo phương thức hoặc theo loại phí) và “Schedule” lịch tháng có chấm màu theo phương thức.',
      '- Hàng 3: “Recent shipments” bảng 8 chuyến (tuyến, trạng thái, tiến độ, ngày đến, chi phí) và “Top lanes” 6 tuyến chính.',
      '- Mục theo vai trò: Admin và Thu mua thấy “Purchase discounts” (xu hướng chiết khấu 12 tuần, xếp hạng nhà cung cấp hoặc nhóm hàng, phiếu có chiết khấu cao nhất); Thủ kho thay bằng “Warehouse operations” (số phiếu mỗi ngày 14 ngày, SKU xuất nhiều nhất, tồn theo điều kiện bảo quản). Thủ kho không thấy bất kỳ thông tin chiết khấu nào.',
      '- Mục “Inventory health”: cơ cấu fast / trung bình / slow / không luân chuyển, vòng quay theo nhóm hàng, giá trị tồn theo tuổi (0–30, 31–60, 61–90, 91–180, trên 180 ngày), danh sách “Ưu tiên xử lý” 5 dòng.',
    ]),

    P('1.4', 'Wireframe Inventory', 'tệp design/wireframes/inventory.html (kèm ngăn kéo chi tiết SKU và pop-up thêm SKU)', [
      'Đọc docs/sitemap.md. Tạo wireframe HTML design/wireframes/inventory.html.',
      ...WF_RULES,
      SHELL,
      '',
      'INVENTORY – nội dung từ trên xuống:',
      '- Hàng 4 thẻ chỉ số: SKU đang quản lý; Dưới tồn an toàn; Cần đặt hàng; Slow và không luân chuyển.',
      '- “Quick filters” dạng chip, kèm số đếm: theo nhóm hàng (10 nhóm), theo tốc độ luân chuyển (Fast, Trung bình, Slow, Không luân chuyển), theo trạng thái (Nghiêm trọng, Cảnh báo, Ổn định); chip đang chọn nổi rõ; khối tóm tắt nhóm hàng đang chọn (số SKU, giá trị tồn, vòng quay, DOH, khuyến nghị).',
      '- Thanh công cụ: ô tìm kiếm, nút “Xuất CSV”, nút “Thêm SKU” (chỉ Admin thấy).',
      '- Bảng SKU 12 dòng mẫu, cột: SKU và tên, nhóm, tồn, giá trị, bán TB/ngày, DOH, vòng quay, tuổi tồn, tồn an toàn, phân loại, trạng thái; cột sắp xếp được; bấm dòng thì mở ngăn kéo.',
      '- Ngăn kéo chi tiết SKU trượt từ bên phải: tên, nhóm, nhà cung cấp; ba huy hiệu (phân loại, trạng thái, ABC); lưới chỉ số (tồn, giá trị, bán TB, DOH, vòng quay, tuổi tồn, tồn an toàn, ROP, đề xuất đặt); khuyến nghị; cảnh báo kèm hành động; biểu đồ tồn 90 ngày so với tồn an toàn và ROP; bảng lô đang tồn (ngày nhập, số lượng, tuổi, hạn dùng, % vòng đời còn lại); nút “Ghi nhận nhập/xuất”.',
      '- Pop-up “Add new SKU”: mã SKU, tên, nhóm hàng, đơn vị, giá vốn, quy cách đặt, hạn dùng, lead time, độ lệch lead time, nhà cung cấp; thông báo lỗi đặt cạnh ô sai.',
    ]),

    P('1.5', 'Wireframe Transactions và các pop-up phiếu', 'tệp design/wireframes/transactions.html (kèm pop-up phiếu xuất, phiếu nhập, màn hình đã ghi, khung xem lại phiếu)', [
      'Đọc docs/sitemap.md. Tạo wireframe HTML design/wireframes/transactions.html.',
      ...WF_RULES,
      SHELL,
      'Thêm 3 nút chọn vai trò xem thử: Admin, Thu mua, Thủ kho. Thủ kho chỉ thấy phần phiếu xuất; Thu mua chỉ thấy phần phiếu nhập và chiết khấu; Admin thấy cả hai.',
      '',
      'TRANSACTIONS – nội dung:',
      '- Hàng 4 thẻ chỉ số (khác nhau theo vai trò): nhập 30 ngày; xuất 30 ngày hoặc giá trị mua sau chiết khấu; số dòng phát sinh hoặc chiết khấu nhận được; chuyến đang chạy.',
      '- Khối “Create a slip”: hai nút lớn “Tạo phiếu nhập kho” và “Tạo phiếu xuất kho” (hiện theo quyền), cùng nút “Import CSV” và “Xuất CSV”.',
      '- Khối “Slip history”: ô tìm theo số phiếu, nơi nhận hoặc nhà cung cấp; nút lọc Tất cả / Nhập / Xuất; bảng phiếu (số phiếu, loại, ngày, nơi nhận hoặc nhà cung cấp, số dòng, tổng số lượng, tổng giá trị, người lập, nút tải PDF và Word); bấm số phiếu để xem lại; nút “Xem thêm”.',
      '- Khối “Recent movements”: bảng 120 dòng giao dịch gần nhất có lọc theo loại và SKU.',
      '',
      'POP-UP – vẽ thành các lớp phủ riêng, mở bằng nút:',
      '- Phiếu xuất kho: số phiếu tự động PX-yymmdd-nnn (chỉ hiển thị, không sửa); nơi nhận (gợi ý từ phiếu cũ); ngày xuất; hàng chọn sản phẩm từ danh sách chỉ gồm hàng còn tồn (hiện số tồn) + ô số lượng + nút “Thêm vào phiếu”; bảng dòng phiếu (STT, sản phẩm, tồn hiện có, số lượng xuất có nút cộng trừ, giá vốn, thành tiền, xoá dòng); dòng vượt tồn báo đỏ; chân phiếu: số dòng, tổng số lượng, số dòng vượt tồn, tổng giá trị, số tiền bằng chữ; nút “Hủy” và “Ghi phiếu xuất”.',
      '- Phiếu nhập kho: như phiếu xuất nhưng có số phiếu PN-yymmdd-nnn, chọn nhà cung cấp, tick “chỉ hiện sản phẩm của nhà cung cấp này”, mỗi dòng có giá niêm yết và ô chiết khấu % (để trống thì dùng mức gợi ý), chân phiếu có tiền hàng, chiết khấu, tổng giá trị.',
      '- Màn hình “Đã ghi phiếu” (sau khi ghi): dấu tick, số phiếu, tóm tắt, nút PDF, Word, “Tạo phiếu mới”, “Xong”.',
      '- Khung xem lại phiếu: giống tờ phiếu in (dải đầu, nơi nhận, số phiếu, ngày, người lập, bảng hàng, bằng chữ, tổng) với nút tải PDF và Word.',
    ]),

    P('1.6', 'Wireframe Alerts và Settings', 'hai tệp design/wireframes/alerts.html và settings.html', [
      'Đọc docs/sitemap.md. Tạo 2 wireframe HTML: design/wireframes/alerts.html và design/wireframes/settings.html.',
      ...WF_RULES,
      SHELL,
      '',
      'ALERTS – nội dung:',
      '- Hàng 4 thẻ chỉ số: SKU nghiêm trọng; SKU cần theo dõi; Đề xuất đặt hàng (số tiền); Lô cận hoặc quá hạn.',
      '- “Reorder suggestions”: bảng đề xuất đặt hàng (SKU, tên, nhà cung cấp, tồn, ROP, số lượng đề xuất, giá trị) và nút “Xuất CSV”.',
      '- Danh sách cảnh báo theo mức (nghiêm trọng, cảnh báo, thông tin): mỗi cảnh báo có thanh màu bên trái, tiêu đề, mô tả số liệu và dòng “hành động” cụ thể; có bộ lọc theo mức; bấm cảnh báo mở chi tiết SKU.',
      '',
      'SETTINGS (chỉ Admin) – nội dung:',
      '- Hàng 4 thẻ tóm tắt tham số hiện hành.',
      '- Form 9 tham số, mỗi ô có nhãn, đơn vị và một dòng giải thích: kỳ phân tích (ngày); mức phục vụ (%); chu kỳ rà soát đặt hàng (ngày); ngưỡng Fast moving (vòng/năm); ngưỡng Slow moving (vòng/năm); số ngày không xuất để coi là không luân chuyển; ngưỡng tồn dư (DOH); ngưỡng cận date (% hạn dùng còn lại); ngưỡng tuổi tồn cảnh báo (ngày). Nút “Lưu” và “Khôi phục mặc định”.',
      '- Khối “Công thức sử dụng” liệt kê các công thức tồn kho.',
      '- Khối dữ liệu: nút “Khôi phục dữ liệu mẫu” và “Xoá toàn bộ phát sinh”, mỗi nút có hộp xác nhận.',
    ]),

    P('1.7', 'Rà soát wireframe theo 10 nguyên tắc Nielsen', 'bảng vấn đề kèm cách sửa, lưu vào docs/ra-soat-wireframe.md', [
      'Bạn là chuyên gia UX. Hãy mở và đọc các tệp trong design/wireframes và đánh giá theo 10 nguyên tắc usability của Nielsen, đối chiếu với docs/user-flow.md và bảng quyền trong docs/yeu-cau.md.',
      T('Chú ý đặc biệt: (a) mỗi luồng trong user-flow có hoàn thành được không và qua mấy lần bấm; (b) mỗi vai trò chỉ thấy đúng phần của mình (đặc biệt Thủ kho không thấy chiết khấu); (c) mọi màn hình đã có đủ bốn trạng thái bình thường, đang tải, rỗng, lỗi; (d) nhãn nút có nêu hành động.', 'Chú ý đặc biệt: (a) mỗi luồng trong user-flow có hoàn thành được không và qua mấy lần bấm; (b) mỗi vai trò chỉ thấy đúng phần của mình (dữ liệu nhạy cảm nào vai trò nào không được thấy: [LIỆT KÊ]); (c) mọi màn hình đã có đủ bốn trạng thái bình thường, đang tải, rỗng, lỗi; (d) nhãn nút có nêu hành động.'),
      'Định dạng: bảng: tệp | nguyên tắc | vấn đề | mức nghiêm trọng (Cao / Trung bình / Thấp) | cách sửa cụ thể. Tối đa 15 dòng, xếp theo mức nghiêm trọng giảm dần.',
      'Ràng buộc: chỉ nêu vấn đề THẤY được trong các tệp; không chắc thì ghi “cần xác nhận”. Chưa sửa tệp nào. Lưu vào docs/ra-soat-wireframe.md, rồi hỏi tôi nên sửa những mục nào.',
    ]),

    P('1.2–1.6', 'Wireframe cho MỘT trang (dùng lại cho từng trang của ứng dụng)', 'một tệp wireframe HTML xám cho trang đó', [
      'Đọc docs/sitemap.md. Tạo wireframe HTML cho trang [TÊN TRANG] và lưu tại design/wireframes/[TÊN TỆP].html.',
      'Quy tắc chung cho wireframe:',
      '- Một tệp HTML duy nhất, CSS viết trong thẻ style, không dùng thư viện ngoài.',
      '- CHỈ dùng thang xám (nền #f2f2f2, khối #d9d9d9, viền #999, chữ #333). Không màu, không ảnh thật: chỗ ảnh là khối xám có nhãn “Ảnh: …”, chỗ biểu đồ là khối xám có nhãn “Biểu đồ: …”.',
      '- Dùng nội dung thật (tên, số liệu mẫu hợp lý), không dùng Lorem ipsum. Nhãn nút nêu hành động.',
      '- Ở đầu trang có 4 nút chuyển trạng thái xem thử: Bình thường · Đang tải · Rỗng · Lỗi. Trạng thái rỗng có câu giải thích và nút làm gì tiếp; trạng thái lỗi nói rõ cách làm tiếp.',
      '- Bố cục cho màn hình rộng 1440 px, tự xuống dòng gọn khi hẹp. Mỗi nút hoặc liên kết ghi bằng thuộc tính title là nó dẫn tới đâu.',
      '- Không thêm tính năng ngoài danh sách nội dung dưới đây.',
      'Khung ứng dụng dùng chung: [MÔ TẢ THANH BÊN, THANH TRÊN, CÁCH ĐIỀU HƯỚNG].',
      'Vai trò xem trang này: [DANH SÁCH VAI TRÒ]; nếu nội dung khác nhau theo vai trò thì thêm nút chọn vai trò xem thử và mô tả khác biệt: [MÔ TẢ KHÁC BIỆT THEO VAI TRÒ].',
      'Nội dung trang từ trên xuống (lấy từ bảng kiểm kê nội dung của trang này trong docs/sitemap.md): [LIỆT KÊ TỪNG KHỐI: tên khối, dữ liệu hiển thị, hành động người dùng làm được].',
      'Nếu trang có hộp thoại hoặc ngăn kéo: [MÔ TẢ NỘI DUNG TỪNG HỘP THOẠI].',
    ], { only: 'sample' }),
  ],
}

// 1.2–1.6 chỉ có bản dùng ngay; bản Sample dùng chung prompt '1.2–1.6' (một trang)
module.exports.prompts.forEach((p) => {
  if (['1.2', '1.3', '1.4', '1.5', '1.6'].includes(p.id)) p.only = 'ready'
})

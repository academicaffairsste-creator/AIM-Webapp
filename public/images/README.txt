Bỏ ảnh vào thư mục này với ĐÚNG tên file bên dưới. Ảnh tự hiện, không cần sửa code.
Chưa có ảnh -> trang hiện khung nét đứt ghi tên file và kích thước.

3 thẻ trang chủ có 2 ảnh mỗi thẻ: một cho chế độ SÁNG, một cho chế độ TỐI (bấm nút bánh lái để đổi – ảnh mờ chéo).
BANNER trang Phân tích: lọc All = ghép 3 ảnh card-*; lọc Air/Road/Sea = ảnh banner-{air,road,sea}-{light,dark}.jpg (1200 x 400, 3:1).
Ảnh banner phải được REVIEW: chủ thể (máy bay/xe/tàu) phải nằm trọn trong dải 3:1, lệch về bên phải (mép trái bị gradient phủ).
Tạo lại bằng: python tools/make_banners.py design <thư mục ra>  (sửa vị trí cắt trong JOBS rồi xem _review.png trước khi chép vào đây).
Kích thước: 960 x 672 px (tỉ lệ 10:7), JPG < 200 KB. Đặt chủ thể ở NỬA TRÊN ảnh (nửa dưới bị chữ và lớp phủ tối che).

Tên file              Thẻ    Chế độ  Nội dung hiện tại
card-air-light.jpg    Air    Sáng    Máy bay giữa các toà nhà, trời xanh
card-air-dark.jpg     Air    Tối     Máy bay hạ cánh, đường băng lên đèn ban đêm
card-road-light.jpg   Road   Sáng    Xe tải trên cao tốc lúc bình minh
card-road-dark.jpg    Road   Tối     Xe tải dưới bầu trời hoàng hôn đỏ rực
card-sea-light.jpg    Sea    Sáng    Tàu container giữa biển xanh, nhìn từ trên cao
card-sea-dark.jpg     Sea    Tối     Tàu container lên đèn ban đêm
map-1.jpg, map-2.jpg, map-3.jpg   Mục "Connecting warehouses and markets" – trình chiếu 3 ảnh 16:9 (mờ chéo 6s, có chấm chọn + nút dừng).
                 Gốc trong design/anh-goc/Map/. Thêm ảnh: cắt 16:9 rồi khai báo trong ROUTE_MAPS (src/pages/Home.tsx).

login-bg.jpg      Nền trang đăng nhập (ảnh ngang ≥ 1280 px). Hiện = khung poster của video hero (cảng biển lúc bình minh).
                  Nửa trái hiện rõ + lời chào, nửa phải bị làm mờ để đặt form -> chọn ảnh có chủ thể lệch TRÁI,
                  không có chữ/logo. Chỉnh khung cắt bằng object-position trong .login-bg (src/styles/shell.css).

Ảnh gốc nằm trong design/anh-goc/Air, design/anh-goc/Road, design/anh-goc/Sea (chủ dự án cung cấp); xem CREDITS.txt.
Nền hero là VIDEO, không phải ảnh -> xem public/videos/README.txt.

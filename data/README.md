# Thư mục dữ liệu StockWise

```
data/
  raw/        bảng FACT/DIM (CSV UTF-8 có BOM – mở thẳng bằng Excel/Power BI) + _manifest.json (mô tả cột, số dòng)
  backup/     raw_YYYY-MM-DD_HHmm/ = bản sao lưu MỚI NHẤT của raw/ · backup.log = nhật ký sao lưu
```

## Mô hình dữ liệu (star schema)

Bảng `dim_*` mô tả đối tượng, bảng `fact_*` ghi sự kiện/số đo. Nối bằng các cột `*_key`.

| Bảng | Loại | Một dòng là | Khoá nối chính |
|---|---|---|---|
| `dim_date` | DIM | một ngày (ngày, tháng, quý, thứ, cuối tuần) | `date_key` (yyyymmdd) |
| `dim_category` | DIM | một nhóm hàng | `category_key` |
| `dim_supplier` | DIM | một nhà cung cấp + chính sách chiết khấu, hạn thanh toán | `supplier_key` |
| `dim_product` | DIM | một SKU (mã vạch EAN-13, thương hiệu, quy cách, giá vốn, lead time, hạn dùng, điều kiện bảo quản) | `product_key` |
| `dim_transport_mode` | DIM | phương thức Air / Road / Sea | `mode_key` |
| `dim_lane` | DIM | một tuyến vận tải | `lane_key` |
| `fact_inventory_movement` | FACT | một dòng phiếu nhập/xuất (nhiều dòng cùng `document_ref` = 1 phiếu PO/SO; `partner` = nơi nhận của phiếu xuất; `created_by` = tài khoản lập phiếu) | `date_key`, `product_key` |
| `fact_purchase` | FACT | một phiếu nhập có giá: niêm yết, chiết khấu, thành tiền | `date_key`, `product_key`, `supplier_key` |
| `fact_shipment` | FACT | một chuyến vận tải (mẫu) | `depart_date_key`, `lane_key`, `mode_key` |
| `fact_shipment_cost` | FACT | một loại phí của một chuyến | `shipment_id` |
| `fact_inventory_snapshot` | FACT | tồn kho cuối ngày hiện tại của một SKU + chỉ số (vòng quay, DOH, SS, ROP, phân loại…) | `snapshot_date_key`, `product_key` |

Chi tiết từng cột: xem `raw/_manifest.json`.

## Dữ liệu đến từ đâu

- `npm run data:export` – tạo lại toàn bộ từ **dữ liệu mẫu** (seed cố định).
- Khi đang chạy web (`Mo-StockWise.bat` / `npm run dev`), dữ liệu trên trình duyệt **tự ghi đè** vào `raw/`
  khoảng 2 giây sau mỗi thay đổi (tạo phiếu, import CSV, thêm SKU…). `_manifest.json` ghi rõ nguồn và thời điểm.
- Số liệu vận tải (shipment) là **mẫu** suy ra từ phiếu nhập/xuất.

## Sao lưu

- Windows Task Scheduler chạy `scripts/backup-data.mjs` lúc **10:00 hằng ngày**
  (tác vụ "StockWise - Sao luu du lieu 10h"; máy tắt lúc 10:00 thì chạy bù khi bật lại).
- Chỉ giữ **1 bản mới nhất**: bản cũ chỉ bị xoá sau khi bản mới đã chép đủ và kiểm tra khớp dung lượng.
- Chạy tay: `npm run data:backup` · Đăng ký lại lịch: `npm run data:schedule` · Gỡ lịch:
  `powershell -ExecutionPolicy Bypass -File scripts\schedule-backup.ps1 -Remove`

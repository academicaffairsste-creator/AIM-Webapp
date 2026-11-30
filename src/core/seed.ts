import type { Product, Storage, Txn } from './types'
import { addDays, iso, today } from './format'

/**
 * DỮ LIỆU MẪU – 86 SKU FMCG, 10 nhóm hàng, 26 nhà cung cấp, 200 ngày vận hành.
 * Mô phỏng: nhu cầu theo ngày (thứ trong tuần + mùa vụ + nhiễu), chính sách đặt hàng theo kiểu hàng,
 * lead time có trễ ngẫu nhiên; phiếu NHẬP mang giá niêm yết + % chiết khấu theo chính sách NCC.
 * PRNG có seed cố định → dữ liệu ổn định giữa các lần chạy.
 */

function mulberry32(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// fast · medium · slow · dead (ngừng bán) · over (đặt dư) · risk (đặt thiếu, dễ đứt hàng)
type Arch = 'fast' | 'medium' | 'slow' | 'dead' | 'over' | 'risk'

// ---------- Nhà cung cấp & chính sách chiết khấu ----------
export interface SupplierPolicy {
  name: string
  region: string
  base: number // chiết khấu cơ bản
  volQty: number // đặt từ số lượng này trở lên…
  volBonus: number // …được cộng thêm
  promoMonths: number[] // tháng (0–11) có chương trình khuyến mãi
  promoBonus: number
  paymentDays: number // công nợ
}

const S = (name: string, region: string, base: number, volQty: number, volBonus: number, promoMonths: number[], promoBonus: number, paymentDays: number): SupplierPolicy => ({
  name, region, base, volQty, volBonus, promoMonths, promoBonus, paymentDays,
})

export const SUPPLIERS: SupplierPolicy[] = [
  S('Pacific Drinks', 'Bình Dương', 0.04, 600, 0.02, [5, 6, 7], 0.03, 30),
  S('Vĩnh Hảo Beverage', 'Bình Thuận', 0.03, 800, 0.015, [4, 5], 0.02, 30),
  S('Vạn Phúc Beverage', 'Long An', 0.05, 300, 0.02, [9, 10], 0.03, 45),
  S('Nam Á Foods', 'TP.HCM', 0.045, 300, 0.015, [0, 11], 0.025, 30),
  S('Sông Lam Brewery', 'Nghệ An', 0.06, 500, 0.03, [0, 1, 11], 0.04, 15),
  S('Đồng Xanh Dairy', 'Bình Dương', 0.035, 500, 0.015, [2, 8], 0.02, 15),
  S('Nutri Việt', 'TP.HCM', 0.05, 60, 0.02, [5], 0.03, 45),
  S('Alpen Cheese', 'Nhập khẩu (EU)', 0.02, 60, 0.01, [], 0, 60),
  S('Á Châu Foods', 'Bình Dương', 0.04, 900, 0.02, [6, 7], 0.02, 30),
  S('Gạo Sóc Trăng', 'Sóc Trăng', 0.025, 400, 0.02, [3], 0.015, 15),
  S('Bếp Việt', 'Đồng Nai', 0.05, 200, 0.02, [8], 0.03, 30),
  S('Tường Phát Oil', 'TP.HCM', 0.03, 300, 0.02, [10, 11], 0.025, 30),
  S('Phú Hải Sauce', 'Phan Thiết', 0.04, 200, 0.02, [0], 0.03, 30),
  S('Gia Vị Việt', 'Long An', 0.045, 250, 0.015, [11], 0.02, 30),
  S('Kinh Đô Foods', 'Bình Dương', 0.05, 200, 0.02, [7, 8], 0.04, 45),
  S('Orion Việt', 'Bình Dương', 0.04, 300, 0.02, [4], 0.03, 30),
  S('Sweet Land', 'Nhập khẩu (TH)', 0.03, 150, 0.01, [0, 1], 0.02, 60),
  S('Unity Care', 'TP.HCM', 0.055, 150, 0.02, [2, 9], 0.035, 45),
  S('Phương Nam Paper', 'Đồng Nai', 0.04, 300, 0.02, [6], 0.02, 30),
  S('Home Clean', 'Bình Dương', 0.05, 200, 0.025, [3, 9], 0.03, 45),
  S('Biển Xanh Seafood', 'Bà Rịa – Vũng Tàu', 0.03, 120, 0.015, [], 0, 15),
  S('Ba Miền Foods', 'Long An', 0.04, 150, 0.02, [0, 1], 0.03, 30),
  S('Polar Ice Cream', 'TP.HCM', 0.035, 100, 0.015, [3, 4, 5], 0.03, 30),
  S('Hạ Long Canfoco', 'Hải Phòng', 0.045, 150, 0.02, [8], 0.02, 45),
  S('Golden Farm', 'Đồng Nai', 0.04, 120, 0.015, [], 0, 30),
  S('BabySoft', 'Nhập khẩu (KR)', 0.03, 80, 0.02, [5, 11], 0.025, 60),
]
const SUP = new Map(SUPPLIERS.map((s) => [s.name, s]))

/** % chiết khấu cho một lần nhập (cơ bản + theo lô + khuyến mãi tháng + dao động nhỏ) */
export function discountFor(supplier: string, qty: number, date: Date, rnd: () => number): number {
  const p = SUP.get(supplier)
  if (!p) return 0
  let d = p.base + (qty >= p.volQty ? p.volBonus : 0) + (p.promoMonths.includes(date.getMonth()) ? p.promoBonus : 0)
  d += (rnd() - 0.5) * 0.008
  return Math.round(Math.min(0.15, Math.max(0, d)) * 1000) / 1000
}

// ---------- Danh mục ----------
interface Cat {
  code: string
  name: string
  unit: string
  shelfLife: number
  leadTime: number
  leadTimeStd: number
  packSize: number
  storage: Storage
}
const CATS: Cat[] = [
  { code: 'DU', name: 'Đồ uống', unit: 'thùng', shelfLife: 360, leadTime: 5, leadTimeStd: 1.5, packSize: 20, storage: 'ambient' },
  { code: 'SU', name: 'Sữa & từ sữa', unit: 'thùng', shelfLife: 180, leadTime: 4, leadTimeStd: 1, packSize: 12, storage: 'ambient' },
  { code: 'MI', name: 'Mì & thực phẩm khô', unit: 'thùng', shelfLife: 240, leadTime: 4, leadTimeStd: 1, packSize: 20, storage: 'ambient' },
  { code: 'GV', name: 'Dầu ăn & gia vị', unit: 'thùng', shelfLife: 540, leadTime: 6, leadTimeStd: 1.5, packSize: 10, storage: 'ambient' },
  { code: 'BK', name: 'Bánh kẹo', unit: 'thùng', shelfLife: 270, leadTime: 6, leadTimeStd: 2, packSize: 10, storage: 'ambient' },
  { code: 'CS', name: 'Chăm sóc cá nhân', unit: 'thùng', shelfLife: 1080, leadTime: 7, leadTimeStd: 2, packSize: 6, storage: 'ambient' },
  { code: 'HP', name: 'Hóa phẩm gia dụng', unit: 'thùng', shelfLife: 900, leadTime: 7, leadTimeStd: 2, packSize: 10, storage: 'ambient' },
  { code: 'DL', name: 'Thực phẩm đông lạnh', unit: 'thùng', shelfLife: 180, leadTime: 3, leadTimeStd: 1, packSize: 10, storage: 'frozen' },
  { code: 'DH', name: 'Thực phẩm đóng hộp', unit: 'thùng', shelfLife: 720, leadTime: 8, leadTimeStd: 2, packSize: 10, storage: 'ambient' },
  { code: 'TE', name: 'Mẹ & bé', unit: 'thùng', shelfLife: 720, leadTime: 9, leadTimeStd: 3, packSize: 6, storage: 'ambient' },
]

// [mã nhóm, thương hiệu, tên + quy cách, giá vốn/đv, nhu cầu TB/ngày, kiểu, NCC, ghi đè?]
type Item = [string, string, string, number, number, Arch, string, Partial<Pick<Product, 'shelfLife' | 'unit' | 'leadTime' | 'packSize' | 'storage'>>?]
const ITEMS: Item[] = [
  // Đồ uống
  ['DU', 'Aqua Viva', 'Nước khoáng 500ml (24 chai)', 96000, 95, 'fast', 'Vĩnh Hảo Beverage', { shelfLife: 540 }],
  ['DU', 'Aqua Viva', 'Nước khoáng 1.5L (12 chai)', 88000, 40, 'fast', 'Vĩnh Hảo Beverage', { shelfLife: 540 }],
  ['DU', 'Cola Max', 'Nước ngọt cola lon 330ml (24 lon)', 185000, 70, 'fast', 'Pacific Drinks'],
  ['DU', 'Cola Max', 'Cola Zero lon 330ml (24 lon)', 192000, 18, 'medium', 'Pacific Drinks'],
  ['DU', 'Green Leaf', 'Trà xanh 455ml (24 chai)', 168000, 38, 'medium', 'Pacific Drinks', { shelfLife: 270 }],
  ['DU', 'Green Leaf', 'Trà chanh 455ml (24 chai)', 168000, 22, 'medium', 'Pacific Drinks', { shelfLife: 270 }],
  ['DU', 'Bolt', 'Nước tăng lực 250ml (24 lon)', 240000, 14, 'medium', 'Vạn Phúc Beverage', { packSize: 10 }],
  ['DU', 'FruitJoy', 'Nước ép cam 1L (12 hộp)', 210000, 6, 'over', 'Vạn Phúc Beverage', { shelfLife: 180, packSize: 10 }],
  ['DU', 'FruitJoy', 'Nước ép táo 1L (12 hộp)', 210000, 3, 'slow', 'Vạn Phúc Beverage', { shelfLife: 180, packSize: 10 }],
  ['DU', 'Cafe Việt', 'Cà phê hòa tan 3in1 (20 gói × 10 hộp)', 128000, 33, 'medium', 'Nam Á Foods', { shelfLife: 450, packSize: 10 }],
  ['DU', 'Cafe Việt', 'Cà phê sữa đá lon 235ml (24 lon)', 220000, 9, 'medium', 'Nam Á Foods', { packSize: 10 }],
  ['DU', 'Sông Lam', 'Bia lon 330ml (24 lon)', 310000, 45, 'fast', 'Sông Lam Brewery', { shelfLife: 270 }],
  ['DU', 'Sông Lam', 'Bia Premium chai 450ml (20 chai)', 360000, 5, 'slow', 'Sông Lam Brewery', { shelfLife: 270, packSize: 10 }],
  ['DU', 'Cool Mint', 'Siro bạc hà 700ml (12 chai)', 420000, 1.2, 'dead', 'Vạn Phúc Beverage', { packSize: 6 }],
  // Sữa & từ sữa
  ['SU', 'Đồng Xanh', 'Sữa tươi tiệt trùng 180ml (48 hộp)', 340000, 55, 'fast', 'Đồng Xanh Dairy'],
  ['SU', 'Đồng Xanh', 'Sữa tươi ít đường 180ml (48 hộp)', 340000, 30, 'fast', 'Đồng Xanh Dairy'],
  ['SU', 'Đồng Xanh', 'Sữa thanh trùng 950ml (12 chai)', 360000, 8, 'risk', 'Đồng Xanh Dairy', { shelfLife: 12, storage: 'chilled', leadTime: 2, packSize: 6 }],
  ['SU', 'Đồng Xanh', 'Sữa chua uống 100ml (48 chai)', 262000, 30, 'risk', 'Đồng Xanh Dairy', { shelfLife: 60, storage: 'chilled', leadTime: 3 }],
  ['SU', 'Đồng Xanh', 'Sữa chua ăn 100g (48 hộp)', 290000, 26, 'fast', 'Đồng Xanh Dairy', { shelfLife: 45, storage: 'chilled', leadTime: 3 }],
  ['SU', 'Nutri Việt', 'Sữa bột trẻ em 900g', 395000, 9, 'slow', 'Nutri Việt', { unit: 'hộp', shelfLife: 540, leadTime: 10, packSize: 6 }],
  ['SU', 'Nutri Việt', 'Sữa bột người lớn 800g', 365000, 4, 'slow', 'Nutri Việt', { unit: 'hộp', shelfLife: 540, leadTime: 10, packSize: 6 }],
  ['SU', 'Đồng Xanh', 'Sữa đặc có đường 380g (48 lon)', 780000, 11, 'medium', 'Đồng Xanh Dairy', { shelfLife: 540, packSize: 6 }],
  ['SU', 'Alpen', 'Phô mai lát 150g (24 gói)', 520000, 2.5, 'over', 'Alpen Cheese', { shelfLife: 120, storage: 'chilled', packSize: 6 }],
  ['SU', 'Alpen', 'Bơ lạt 200g (24 hộp)', 610000, 1, 'dead', 'Alpen Cheese', { shelfLife: 150, storage: 'chilled', packSize: 6 }],
  // Mì & thực phẩm khô
  ['MI', 'Á Châu', 'Mì tôm chua cay (30 gói)', 108000, 140, 'fast', 'Á Châu Foods', { packSize: 30 }],
  ['MI', 'Á Châu', 'Mì gà (30 gói)', 108000, 60, 'fast', 'Á Châu Foods', { packSize: 30 }],
  ['MI', 'Á Châu', 'Mì ly 65g (24 ly)', 156000, 28, 'medium', 'Á Châu Foods'],
  ['MI', 'Á Châu', 'Phở ăn liền 65g (24 gói)', 168000, 3.5, 'slow', 'Á Châu Foods'],
  ['MI', 'Á Châu', 'Cháo ăn liền 50g (30 gói)', 150000, 1.2, 'dead', 'Á Châu Foods', { shelfLife: 300, packSize: 12 }],
  ['MI', 'Hạt Ngọc', 'Gạo thơm ST25 5kg', 142000, 26, 'medium', 'Gạo Sóc Trăng', { unit: 'bao', shelfLife: 365, leadTime: 6 }],
  ['MI', 'Hạt Ngọc', 'Gạo Jasmine 10kg', 230000, 14, 'medium', 'Gạo Sóc Trăng', { unit: 'bao', shelfLife: 365, leadTime: 6, packSize: 10 }],
  ['MI', 'Bếp Việt', 'Bún khô 500g (20 gói)', 210000, 7, 'slow', 'Bếp Việt', { shelfLife: 360, packSize: 10 }],
  ['MI', 'Bếp Việt', 'Miến dong 200g (40 gói)', 280000, 2, 'slow', 'Bếp Việt', { shelfLife: 360, packSize: 10 }],
  // Dầu ăn & gia vị
  ['GV', 'Tường Phát', 'Dầu đậu nành 1L (12 chai)', 430000, 24, 'fast', 'Tường Phát Oil', { packSize: 12 }],
  ['GV', 'Tường Phát', 'Dầu đậu nành 5L (4 can)', 720000, 8, 'medium', 'Tường Phát Oil'],
  ['GV', 'Tường Phát', 'Dầu hướng dương 1L (12 chai)', 520000, 3, 'slow', 'Tường Phát Oil'],
  ['GV', 'Phú Hải', 'Nước mắm 750ml (12 chai)', 360000, 18, 'medium', 'Phú Hải Sauce', { shelfLife: 720 }],
  ['GV', 'Phú Hải', 'Nước mắm cá cơm 500ml (12 chai)', 420000, 6, 'slow', 'Phú Hải Sauce', { shelfLife: 720 }],
  ['GV', 'Phú Hải', 'Nước tương 500ml (12 chai)', 192000, 7, 'slow', 'Phú Hải Sauce', { shelfLife: 720 }],
  ['GV', 'Gia Vị Việt', 'Bột ngọt 1kg (10 gói)', 330000, 12, 'medium', 'Gia Vị Việt', { shelfLife: 720, leadTime: 7 }],
  ['GV', 'Gia Vị Việt', 'Hạt nêm 900g (12 gói)', 640000, 15, 'medium', 'Gia Vị Việt', { shelfLife: 540 }],
  ['GV', 'Phú Hải', 'Tương ớt 250g (24 chai)', 204000, 1.8, 'over', 'Phú Hải Sauce'],
  ['GV', 'Gia Vị Việt', 'Muối i-ốt 500g (50 gói)', 175000, 9, 'medium', 'Gia Vị Việt', { shelfLife: 1080 }],
  ['GV', 'Gia Vị Việt', 'Đường tinh luyện 1kg (20 gói)', 420000, 16, 'fast', 'Gia Vị Việt', { shelfLife: 720 }],
  // Bánh kẹo
  ['BK', 'Kinh Đô', 'Bánh quy bơ 150g (36 gói)', 305000, 16, 'medium', 'Kinh Đô Foods', { shelfLife: 300 }],
  ['BK', 'Orion', 'Snack khoai tây 54g (30 gói)', 255000, 22, 'fast', 'Orion Việt', { shelfLife: 180, leadTime: 5 }],
  ['BK', 'Orion', 'Bánh Choco-pie 12P (16 hộp)', 600000, 14, 'medium', 'Orion Việt'],
  ['BK', 'Sweet Land', 'Kẹo dẻo trái cây 100g (48 gói)', 288000, 3.2, 'slow', 'Sweet Land', { shelfLife: 360, packSize: 8 }],
  ['BK', 'Sweet Land', 'Socola thanh 40g (24 thanh)', 336000, 4.5, 'slow', 'Sweet Land', { leadTime: 8, packSize: 6 }],
  ['BK', 'Kinh Đô', 'Bánh trung thu mini (20 hộp)', 640000, 0.8, 'dead', 'Kinh Đô Foods', { shelfLife: 90, leadTime: 8, packSize: 4 }],
  ['BK', 'Orion', 'Bánh gạo 150g (24 gói)', 330000, 10, 'medium', 'Orion Việt'],
  ['BK', 'Kinh Đô', 'Bánh mì tươi 70g (40 cái)', 180000, 20, 'risk', 'Kinh Đô Foods', { shelfLife: 10, leadTime: 2 }],
  // Chăm sóc cá nhân
  ['CS', 'Unity Care', 'Dầu gội 650ml (12 chai)', 710000, 12, 'medium', 'Unity Care', { leadTime: 8 }],
  ['CS', 'Unity Care', 'Dầu xả 620ml (12 chai)', 690000, 5, 'slow', 'Unity Care', { leadTime: 8 }],
  ['CS', 'Unity Care', 'Sữa tắm 800ml (12 chai)', 640000, 9, 'medium', 'Unity Care', { leadTime: 8 }],
  ['CS', 'Unity Care', 'Kem đánh răng 180g (24 tuýp)', 420000, 32, 'fast', 'Unity Care', { shelfLife: 900, packSize: 10 }],
  ['CS', 'Unity Care', 'Bàn chải đánh răng (60 cái)', 360000, 8, 'medium', 'Unity Care', { shelfLife: 1800, packSize: 10 }],
  ['CS', 'Unity Care', 'Nước súc miệng 500ml (12 chai)', 520000, 2, 'over', 'Unity Care'],
  ['CS', 'Phương Nam', 'Khăn giấy ướt 80 tờ (36 gói)', 380000, 6, 'over', 'Phương Nam Paper', { shelfLife: 720, leadTime: 6, packSize: 10 }],
  ['CS', 'Phương Nam', 'Băng vệ sinh ban ngày (48 gói)', 520000, 10, 'medium', 'Phương Nam Paper', { packSize: 8 }],
  ['CS', 'Unity Care', 'Lăn khử mùi 50ml (24 chai)', 610000, 1.4, 'dead', 'Unity Care'],
  // Hóa phẩm gia dụng
  ['HP', 'Home Clean', 'Nước giặt 3.2kg (4 can)', 690000, 14, 'medium', 'Home Clean', { leadTime: 9, packSize: 6 }],
  ['HP', 'Home Clean', 'Bột giặt 3kg (6 bao)', 540000, 11, 'medium', 'Home Clean', { packSize: 6 }],
  ['HP', 'Home Clean', 'Nước xả vải 3.6L (4 túi)', 560000, 7, 'slow', 'Home Clean', { packSize: 6 }],
  ['HP', 'Home Clean', 'Nước rửa chén 750ml (12 chai)', 270000, 27, 'fast', 'Home Clean'],
  ['HP', 'Home Clean', 'Nước lau sàn 1L (12 chai)', 252000, 8.5, 'slow', 'Home Clean'],
  ['HP', 'Phương Nam', 'Giấy vệ sinh 10 cuộn (12 lốc)', 360000, 34, 'fast', 'Phương Nam Paper', { shelfLife: 1500, leadTime: 5 }],
  ['HP', 'Phương Nam', 'Khăn giấy hộp (30 hộp)', 330000, 12, 'medium', 'Phương Nam Paper', { shelfLife: 1500 }],
  ['HP', 'Home Clean', 'Xịt côn trùng 600ml (12 chai)', 480000, 1.5, 'dead', 'Home Clean', { leadTime: 9, packSize: 6 }],
  ['HP', 'Home Clean', 'Túi rác cuộn (50 cuộn)', 300000, 9, 'medium', 'Home Clean', { shelfLife: 1800 }],
  // Thực phẩm đông lạnh
  ['DL', 'Biển Xanh', 'Cá viên 500g (20 gói)', 600000, 9, 'medium', 'Biển Xanh Seafood'],
  ['DL', 'Biển Xanh', 'Tôm viên 500g (20 gói)', 760000, 4, 'slow', 'Biển Xanh Seafood'],
  ['DL', 'Ba Miền', 'Há cảo 500g (20 gói)', 640000, 6, 'medium', 'Ba Miền Foods'],
  ['DL', 'Ba Miền', 'Chả giò 500g (20 gói)', 600000, 12, 'medium', 'Ba Miền Foods'],
  ['DL', 'Ba Miền', 'Xúc xích tiệt trùng 500g (20 gói)', 520000, 18, 'fast', 'Ba Miền Foods', { storage: 'chilled', shelfLife: 120 }],
  ['DL', 'Polar', 'Kem hộp 450ml (12 hộp)', 420000, 2, 'over', 'Polar Ice Cream', { shelfLife: 270 }],
  // Thực phẩm đóng hộp
  ['DH', 'Hạ Long', 'Cá mòi sốt cà 155g (50 lon)', 950000, 6, 'medium', 'Hạ Long Canfoco', { packSize: 6 }],
  ['DH', 'Hạ Long', 'Pate gan 150g (48 lon)', 880000, 4, 'slow', 'Hạ Long Canfoco', { packSize: 6 }],
  ['DH', 'Ba Miền', 'Thịt hộp 200g (48 lon)', 1100000, 2, 'slow', 'Ba Miền Foods', { packSize: 6 }],
  ['DH', 'Golden', 'Ngô ngọt hộp 340g (24 lon)', 480000, 3, 'slow', 'Golden Farm'],
  ['DH', 'Golden', 'Sữa dừa 400ml (24 lon)', 520000, 1, 'dead', 'Golden Farm'],
  // Mẹ & bé
  ['TE', 'BabySoft', 'Tã quần size L (6 bịch)', 1150000, 7, 'medium', 'BabySoft'],
  ['TE', 'BabySoft', 'Tã dán size M (6 bịch)', 1080000, 5, 'medium', 'BabySoft'],
  ['TE', 'BabySoft', 'Khăn ướt em bé 100 tờ (24 gói)', 560000, 8, 'medium', 'BabySoft', { packSize: 10 }],
  ['TE', 'Nutri Việt', 'Bột ăn dặm 200g (24 hộp)', 980000, 1.5, 'slow', 'Nutri Việt', { shelfLife: 540 }],
  ['TE', 'BabySoft', 'Sữa tắm em bé 500ml (12 chai)', 720000, 0.9, 'dead', 'BabySoft'],
]

export const HISTORY_DAYS = 200

/** Giá niêm yết của NCC (trước chiết khấu): cao hơn giá vốn chuẩn ~5% */
export const listPriceOf = (cost: number) => Math.round((cost * 1.05) / 100) * 100

/** Nơi nhận mẫu của phiếu xuất – tên tự đặt (không dùng tên chuỗi bán lẻ có thật) */
export const CUSTOMERS = [
  'Đại lý Minh Phát – Quận 7',
  'Cửa hàng Thanh Bình – Thủ Đức',
  'Siêu thị mini Hoà An – Bình Thạnh',
  'Nhà phân phối Phú Gia – Biên Hoà',
  'Đại lý Kim Ngân – Quận 12',
  'Cửa hàng Tiện Lợi 24h – Gò Vấp',
  'Đại lý Hưng Thịnh – Dĩ An',
  'Siêu thị mini Bình Minh – Tân Phú',
  'Nhà phân phối Sao Việt – Long An',
  'Cửa hàng Ngọc Lan – Quận 3',
]

export function generateSeed(): { products: Product[]; txns: Txn[] } {
  const rnd = mulberry32(20260101)
  const t0 = today()
  const products: Product[] = []
  const txns: Txn[] = []
  const counters: Record<string, number> = {}
  const catBy = new Map(CATS.map((c) => [c.code, c]))
  let seq = 1

  for (const [code, brand, name, cost, base, arch, supplier, over = {}] of ITEMS) {
    const cat = catBy.get(code)!
    counters[code] = (counters[code] ?? 0) + 1
    const sku = `${code}-${String(counters[code]).padStart(3, '0')}`
    const prod: Product = {
      sku,
      name: `${brand} ${name}`,
      category: cat.name,
      unit: over.unit ?? cat.unit,
      cost,
      shelfLife: over.shelfLife ?? cat.shelfLife,
      leadTime: over.leadTime ?? cat.leadTime,
      leadTimeStd: cat.leadTimeStd,
      packSize: over.packSize ?? cat.packSize,
      supplier,
      brand,
      storage: over.storage ?? cat.storage,
    }
    products.push(prod)

    const lt = prod.leadTime
    const list = listPriceOf(cost)
    // mô phỏng 200 ngày: chính sách đặt hàng khác nhau tuỳ kiểu hàng
    const cover = { fast: 2.2, medium: 4, slow: 4, dead: 3.5, over: 8, risk: 0.35 }[arch]
    const orderDays = { fast: 12, medium: 30, slow: 40, dead: 45, over: 60, risk: 5 }[arch]
    let stock = 0
    const pending: { arrive: number; qty: number }[] = []
    const deadFrom = arch === 'dead' ? HISTORY_DAYS - 70 : Infinity

    const receive = (dayIdx: number, qty: number) => {
      const date = addDays(t0, dayIdx - HISTORY_DAYS)
      txns.push({
        id: `T${String(seq++).padStart(6, '0')}`,
        date: iso(date),
        sku,
        type: 'IN',
        qty,
        ref: `PN-${1000 + seq}`,
        supplier,
        listPrice: list,
        discountPct: discountFor(supplier, qty, date, rnd),
        by: 'thumua',
      })
      stock += qty
    }

    // tồn đầu kỳ
    const opening = Math.ceil((base * orderDays * (arch === 'over' ? 2.5 : 1.2)) / prod.packSize) * prod.packSize
    receive(0, Math.max(prod.packSize, opening))

    for (let d = 1; d <= HISTORY_DAYS; d++) {
      for (let i = pending.length - 1; i >= 0; i--) {
        if (pending[i].arrive <= d) {
          receive(d, pending[i].qty)
          pending.splice(i, 1)
        }
      }
      const date = addDays(t0, d - HISTORY_DAYS)
      const wd = date.getDay()
      const wf = wd === 0 ? 0.7 : wd === 6 ? 1.2 : 1
      const season = 1 + 0.18 * Math.sin((d / 30) * Math.PI)
      let demand = base * wf * season * (0.55 + rnd() * 0.9)
      if (arch === 'slow' || base < 6) demand = rnd() < Math.min(0.9, base / 4) ? demand * (base < 6 ? 1.6 : 1.2) : 0
      if (d > deadFrom) demand = 0
      const out = Math.min(stock, Math.round(demand))
      if (out > 0) {
        // nơi nhận chọn theo số thứ tự (không dùng rnd → không làm lệch phần còn lại của dữ liệu mẫu)
        txns.push({ id: `T${String(seq++).padStart(6, '0')}`, date: iso(date), sku, type: 'OUT', qty: out, ref: `PX-${2000 + seq}`, partner: CUSTOMERS[seq % CUSTOMERS.length], by: 'thukho' })
        stock -= out
      }
      const onOrder = pending.reduce((s, x) => s + x.qty, 0)
      const dailyEst = arch === 'dead' && d > deadFrom ? 0.05 : base
      const rop = dailyEst * (lt + 3) * (arch === 'risk' ? 0.35 : arch === 'fast' ? 1.1 : 0.9)
      if (stock + onOrder <= rop && d < HISTORY_DAYS - lt && !(arch === 'dead' && d > deadFrom - 20)) {
        const want = dailyEst * (lt + orderDays) * (cover / 2) + rop - stock
        const qty = Math.max(prod.packSize, Math.ceil(want / prod.packSize) * prod.packSize)
        pending.push({ arrive: d + lt + (rnd() < 0.25 ? Math.round(prod.leadTimeStd) : 0), qty })
      }
    }
  }

  txns.sort((a, b) => (a.date === b.date ? (a.type === b.type ? 0 : a.type === 'IN' ? -1 : 1) : a.date < b.date ? -1 : 1))
  return { products, txns }
}

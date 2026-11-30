"""Ảnh banner 3:1 (1200x400) – đã review vị trí chủ thể từng ảnh.
 - 'full': cắt dải 3:1 dùng hết bề ngang ảnh gốc, tâm dọc = cy (chủ thể vừa khung).
 - 'span': giữ TRỌN vùng dọc (y0..y1) chứa chủ thể, đặt sát phải; phần trái lấp bằng chính ảnh làm mờ
   (vùng này nằm dưới gradient của banner nên không lộ). Dùng khi ảnh gốc hẹp mà chủ thể cao (xe tải).
"""
import os, sys
from PIL import Image, ImageDraw, ImageFilter

design, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
W, H = 1200, 400

JOBS = [
    ('Air/281c71667e34a8055f2d4bf589f16c84.jpg', 'banner-air-light.jpg', ('full', 0.49)),
    ('Air/810e65dd75ccc61d797a6a2240c70b00.jpg', 'banner-air-dark.jpg', ('full', 0.22)),
    # Road: ảnh NGANG người dùng bổ sung (ảnh dọc cũ phải lấp nền mờ → chuyển nền xấu, đã bỏ)
    ('Road/7379ed2cab8e357793330c6311284d75.jpg', 'banner-road-light.jpg', ('full', 0.5)),
    ('Road/4eac17984ea693b02613781ad5986b1b.jpg', 'banner-road-dark.jpg', ('full', 0.6)),
    ('Sea/ae3c0d61c360ed92800599f31cb004eb.jpg', 'banner-sea-light.jpg', ('full', 0.47)),
    ('Sea/31d8083a7295ceba6ade26ef1c9e4422.jpg', 'banner-sea-dark.jpg', ('full', 0.57)),
]


def full(im, cy):
    ch = round(im.width / 3)
    top = int(min(max(cy * im.height - ch / 2, 0), im.height - ch))
    return im.crop((0, top, im.width, top + ch)).resize((W, H), Image.LANCZOS), f'y {top}-{top + ch}'


def span(im, y0, y1, tint):
    a, b = int(y0 * im.height), int(y1 * im.height)
    part = im.crop((0, a, im.width, b))
    w = round(part.width * H / part.height)
    part = part.resize((w, H), Image.LANCZOS)
    # nền: cùng ảnh phóng phủ kín khung rồi làm mờ mạnh + tối nhẹ
    s = max(W / part.width, H / part.height)
    bg = part.resize((round(part.width * s), round(part.height * s)), Image.LANCZOS)
    bg = bg.crop((0, (bg.height - H) // 2, W, (bg.height - H) // 2 + H)).filter(ImageFilter.GaussianBlur(28))
    # pha nền mờ về màu nền banner của chế độ tương ứng để dải nối chìm hẳn
    bg = Image.blend(bg, Image.new('RGB', (W, H), tint), 0.6)
    canvas = bg.copy()
    x = W - w
    # mép nối mềm: chồng ảnh thật lên nền mờ với mặt nạ chuyển dần 80px
    mask = Image.new('L', (w, H), 255)
    md = ImageDraw.Draw(mask)
    for i in range(80):
        md.line((i, 0, i, H), fill=int(255 * i / 80))
    canvas.paste(part, (x, 0), mask)
    return canvas, f'y {a}-{b}, ảnh thật rộng {w}px đặt sát phải'


sheet = Image.new('RGB', (1220, 6 * 215 + 10), (20, 20, 20))
d = ImageDraw.Draw(sheet)
for i, (src, dst, spec) in enumerate(JOBS):
    im = Image.open(os.path.join(design, src)).convert('RGB')
    img, note = full(im, spec[1]) if spec[0] == 'full' else span(im, spec[1], spec[2], spec[3])
    img.save(os.path.join(out, dst), 'JPEG', quality=84, optimize=True, progressive=True)
    prev = img.resize((600, 200))
    ov = Image.new('RGBA', prev.size)
    od = ImageDraw.Draw(ov)
    for x in range(int(600 * 0.3)):  # mô phỏng gradient mép trái trên trang
        od.line((x, 0, x, 200), fill=(16, 28, 49, int(255 * (1 - x / 180) ** 1.4)))
    y = 5 + i * 215
    sheet.paste(img.resize((600, 200)), (5, y))
    sheet.paste(Image.alpha_composite(prev.convert('RGBA'), ov).convert('RGB'), (615, y))
    d.text((10, y + 4), dst, fill=(255, 220, 0))
    print(dst, f'{os.path.getsize(os.path.join(out, dst)) // 1024}KB', note)
sheet.save(os.path.join(out, '_review.png'))

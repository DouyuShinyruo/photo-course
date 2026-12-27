# 行人运动主体的抠图（重做 R11，docs/STAGES-2-6.md 8.1）。
# 从一张 CC0 的街拍里抠出一个全身、侧面、腿分开的走路的人，水平翻转成朝右走，
# 缩到场景需要的尺寸，脚下加一块软影子，存成 assets/scenes/street-noon-walker.png。
#
# 来源：Fons Heijnsbroek 拍的阿姆斯特丹车站广场（CC0），画面里穿芥末黄大衣的女士。
#       背对镜头，看不清脸（主计划 5.4：能认出脸的陌生人照片不进仓库）。
# 抠图：rembg（isnet-general-use 模型，带 alpha matting）。模型文件在用户目录 ~/.u2net，不进仓库。
#
# 运行：.venv/Scripts/python scripts/make-walker.py
#   原图放在 .cache/scout/src1600/walker-source.jpg（Wikimedia Commons 的 3840 像素缩略图，不进仓库）；
#   抠好的 matte 缓存在 .cache/scene-previews/，有了就不再跑模型（CPU 上要几分钟）。
#
# 尺寸怎么定的（都按引擎的内部画幅 480×320 算，运动主体不缩放、纵向居中，见 src/sim/frame.js 文件头）：
#   35 mm 镜头，竖直方向 320 像素对应 24 毫米传感器高度 → 每米 466.7 / 距离 像素。
#   行人 1.70 米，站在约 4.1 米处：身高 198 像素；脚底落在画面第 309 行（照片里的地平线约在第 127 行，
#   相机高度按 1.6 米算：127 + 466.7 × 1.6 / 4.1 ≈ 309）。
#   主体纵向居中：画布高 307 时上边落在第 6 行，脚底（离画布底边 4 像素，留给影子）正好在第 309 行。
#   翻转后她朝右走，光从左后方来，影子落向右前方——和 street-noon 底图里太阳的方向一致。
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / '.cache' / 'scout' / 'src1600' / 'walker-source.jpg'
MATTE = ROOT / '.cache' / 'scene-previews' / 'walker-matte-isnet-general-use.png'
OUT = ROOT / 'assets' / 'scenes' / 'street-noon-walker.png'
PREVIEW = ROOT / '.cache' / 'scene-previews' / 'walker-on-scene.jpg'
BASE = ROOT / 'assets' / 'scenes' / 'street-noon.jpg'

# 原图（3840 × 2889）里的裁切框：连左边的一点路面一起裁
CROP = (660, 1398, 1060, 1878)
FIGURE_H = 198      # 行人身高，内部像素
CANVAS_W = 180
CANVAS_H = 307
FEET_Y = 303        # 脚底在画布里的行
FOOT_X = 62         # 脚底中心在画布里的列
SHADOW_LEN = 112    # 影子往右伸多长


def make_matte():
    if MATTE.exists():
        return Image.open(MATTE).convert('RGBA')
    from rembg import new_session, remove
    crop = Image.open(SRC).convert('RGB').crop(CROP)
    big = crop.resize((crop.width * 2, crop.height * 2), Image.LANCZOS)
    session = new_session('isnet-general-use')
    out = remove(big, session=session, alpha_matting=True, alpha_matting_foreground_threshold=240,
                 alpha_matting_background_threshold=12, alpha_matting_erode_size=8)
    MATTE.parent.mkdir(parents=True, exist_ok=True)
    out.save(MATTE)
    return out


def premultiply(img):
    a = np.asarray(img.split()[3], dtype=np.float32) / 255
    rgb = np.asarray(img.convert('RGB'), dtype=np.float32)
    return Image.fromarray(np.dstack([rgb * a[..., None], a * 255]).round().clip(0, 255).astype(np.uint8), 'RGBA')


def unpremultiply(img):
    arr = np.asarray(img, dtype=np.float32)
    a = arr[..., 3:4] / 255
    rgb = np.where(a > 0, arr[..., :3] / np.maximum(a, 1e-6), 0)
    return Image.fromarray(np.dstack([rgb, arr[..., 3:4]]).round().clip(0, 255).astype(np.uint8), 'RGBA')


def main():
    matte = make_matte()
    # 朝右走
    matte = matte.transpose(Image.FLIP_LEFT_RIGHT)
    bbox = matte.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox()
    figure = matte.crop(bbox)
    scale = FIGURE_H / figure.height
    size = (max(1, round(figure.width * scale)), FIGURE_H)
    # 缩小之前先预乘，免得透明像素的颜色在边缘留下白边
    figure = unpremultiply(premultiply(figure).resize(size, Image.LANCZOS))
    print('抠图', matte.size, '人物', bbox, '→', size)

    canvas = Image.new('RGBA', (CANVAS_W, CANVAS_H), (0, 0, 0, 0))
    # 影子：脚底往右前方的一块椭圆，糊开
    shadow = Image.new('L', (CANVAS_W, CANVAS_H), 0)
    from PIL import ImageDraw
    draw = ImageDraw.Draw(shadow)
    draw.ellipse([FOOT_X + 2, FEET_Y - 7, FOOT_X + SHADOW_LEN, FEET_Y + 7], fill=110)
    shadow = shadow.filter(ImageFilter.GaussianBlur(5))
    shadow_rgba = Image.new('RGBA', (CANVAS_W, CANVAS_H), (18, 22, 26, 0))
    shadow_rgba.putalpha(shadow)
    canvas.alpha_composite(shadow_rgba)
    canvas.alpha_composite(figure, (FOOT_X - size[0] // 2, FEET_Y - FIGURE_H + 1))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(OUT, optimize=True)
    print('已输出', OUT.relative_to(ROOT), canvas.size, '%.0f KB' % (OUT.stat().st_size / 1024))

    # 预览：按引擎的规则摆在 480×320 画幅上（时间 1.5 秒：左边缘 = ((1.5 × 180) mod (480 + 180)) − 180 = 90），再放大两倍看
    base = Image.open(BASE).convert('RGBA')
    scene = base.copy()
    big = canvas.resize((CANVAS_W * 2, CANVAS_H * 2), Image.LANCZOS)
    x0 = int((1.5 * 180) % (480 + CANVAS_W) - CANVAS_W)
    y0 = (320 - CANVAS_H) // 2
    scene.alpha_composite(big, (x0 * 2, y0 * 2))
    scene.convert('RGB').save(PREVIEW, quality=88)
    print('预览', PREVIEW.relative_to(ROOT), '左上角', (x0, y0))


if __name__ == '__main__':
    os.chdir(ROOT)
    main()

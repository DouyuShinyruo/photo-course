# 2.5 课“镜头的脾气”配图：在 CC0 的白色格栅立面照片上，用程序加上广角镜头常见的四种毛病——
# 桶形畸变（边缘的直线往外弯）、暗角（四角发暗）、色边（边缘的红和蓝分家）、眩光（一串光斑加一层灰雾）。
# 这是示意图，毛病是加出来的，课文图注要写明“示意图”。Commons 的 CC0 库里找不到同时带这四种毛病的建筑照，所以自己做。
# 底图：assets/scenes/white-facade.jpg（Matthew Hamilton，CC0，已在清单里）。
# 运行：.venv/Scripts/python scripts/make-lens-figure.py
# 输出：assets/figures/lens-wide-building.jpg（960×640、JPEG 85）
# 给课文的热区位置（占画面的比例 x、y，2026-12-27 按成图定的）：边缘变弯的竖线 (0.29, 0.62)；发暗的角 (0.07, 0.90)；
#   眩光的光斑 (0.555, 0.72)；画面中间清楚的部分 (0.70, 0.42)。
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets' / 'scenes' / 'white-facade.jpg'
OUT = ROOT / 'assets' / 'figures' / 'lens-wide-building.jpg'

BARREL = 0.14       # 桶形畸变的强度：边缘的采样位置比中间多往外 14%
FRINGE = 0.004      # 色边：红、蓝两个通道在边缘各往外、往里错开一点
VIGNETTE = 0.70     # 暗角：四角最暗只剩三成亮度
SUN = np.array([-0.30, -0.62])   # 太阳的位置：左上角画面外（x、y 以画面半宽为单位，画面中心是 0,0）

# 眩光的光斑：沿着“太阳 → 画面中心”这条线对称过去，一串大小、颜色不同的半透明圆
GHOSTS = [
    (0.34, 64, (0.62, 0.90, 0.55), 0.22),
    (0.52, 30, (0.80, 0.58, 0.92), 0.34),
    (0.68, 48, (1.00, 0.78, 0.45), 0.22),
    (0.84, 22, (0.55, 0.85, 0.95), 0.38),
    (0.98, 40, (0.92, 0.60, 0.60), 0.20),
]


def sample(img, su, sv):
    """按归一化坐标（画面半宽为单位）双线性采样；越界的部分沿用边缘像素。"""
    h, w = img.shape[:2]
    pad = 80
    padded = np.pad(img, ((pad, pad), (pad, pad), (0, 0)), mode='edge')
    x = su * (w / 2) + w / 2 + pad
    y = sv * (w / 2) + h / 2 + pad
    x0 = np.clip(np.floor(x).astype(int), 0, padded.shape[1] - 2)
    y0 = np.clip(np.floor(y).astype(int), 0, padded.shape[0] - 2)
    fx = (x - x0)[..., None]
    fy = (y - y0)[..., None]
    top = padded[y0, x0] * (1 - fx) + padded[y0, x0 + 1] * fx
    bot = padded[y0 + 1, x0] * (1 - fx) + padded[y0 + 1, x0 + 1] * fx
    return top * (1 - fy) + bot * fy


def disc(u, v, center, radius_px, half_w):
    """软边的圆：圆心处 1，到边缘平滑降到 0。"""
    d = np.sqrt((u - center[0]) ** 2 + (v - center[1]) ** 2) * half_w
    t = np.clip((radius_px - d) / (radius_px * 0.35), 0, 1)
    return t * t * (3 - 2 * t)


def main():
    base = Image.open(SRC).convert('RGB').resize((960, 640), Image.LANCZOS)
    img = np.asarray(base, dtype=np.float32) / 255
    h, w = img.shape[:2]
    half_w = w / 2
    ys, xs = np.mgrid[0:h, 0:w]
    u = (xs - w / 2) / half_w
    v = (ys - h / 2) / half_w
    r2 = u ** 2 + v ** 2

    # 桶形畸变 + 色边：三个通道各按自己的采样位置取像素
    out = np.empty_like(img)
    # 采样位置整体除以角落处的放大倍数，保证没有一个像素取到画面外面（否则边缘会被拉成丝）
    r_max2 = 1 + (h / w) ** 2        # 画面四个角到中心的距离的平方（以半宽为单位）
    norm = 1 + BARREL * r_max2 + FRINGE * r_max2 + 0.01
    for c, sign in ((0, +1), (1, 0), (2, -1)):
        f = (1 + BARREL * r2) * (1 + sign * FRINGE * r2) / norm
        out[..., c] = sample(img, u * f, v * f)[..., c]

    # 暗角：按到画面中心的距离压暗
    gain = np.clip(1 - VIGNETTE * (np.sqrt(r2) / np.sqrt(r_max2)) ** 2.2, 0.25, 1)[..., None]
    out *= gain

    # 眩光：左上角一团亮光、一层灰雾，加一串光斑
    glow = np.exp(-np.sqrt((u - SUN[0]) ** 2 + (v - SUN[1]) ** 2) / 0.42)
    haze = 0.11 * np.exp(-((u - SUN[0]) ** 2 + (v - SUN[1]) ** 2) / 1.4)
    out = out + (0.45 * glow + haze)[..., None] * np.array([1.0, 0.96, 0.88])
    for g, radius, color, alpha in GHOSTS:
        center = -SUN * g            # 太阳在画面中心另一侧的镜像位置
        out = out * (1 - alpha * disc(u, v, center, radius, half_w)[..., None]) \
            + disc(u, v, center, radius, half_w)[..., None] * alpha * np.array(color)

    out = np.clip(out, 0, 1)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray((out * 255).round().astype(np.uint8)).save(OUT, 'JPEG', quality=85, optimize=True)
    print(OUT.relative_to(ROOT), '%.0f KB' % (OUT.stat().st_size / 1024))


if __name__ == '__main__':
    main()

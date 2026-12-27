# 4.4 课“滤色”配图：把一张有红、绿、蓝的彩色照片，做成四个黑白版本，模拟 Lightroom
# “黑白混合”面板里把蓝色滑块或红色滑块拉到 −100 / +100 的效果。
# 原图用 scenes/street-noon.jpg（Fons Heijnsbroek，CC0）：红色的遮阳篷、绿色的店面、蓝色的天空，三样都有。
#
# 做法（近似，够教学用）：黑白亮度 = wR·R + wG·G + wB·B。Lightroom 的默认混合大约是红 40%、绿 40%、蓝 20%；
#   某个滑块拉到 −100，这种颜色就不出力（权重记 0）；拉到 +100，权重翻倍。
# 运行：.venv/Scripts/python scripts/make-bw.py
# 输出：assets/figures/bw-*.jpg（4 张，长边 960、JPEG 85）
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets' / 'scenes' / 'street-noon.jpg'
OUT = ROOT / 'assets' / 'figures'

# (文件名, 说明, 红/绿/蓝三色的权重)
VERSIONS = [
    ('bw-blue-m100.jpg', '蓝色滑块 −100：天空不出力，变成深灰', (0.40, 0.40, 0.00)),
    ('bw-blue-p100.jpg', '蓝色滑块 +100：天空出双倍的力，几乎变白', (0.40, 0.40, 0.40)),
    ('bw-red-m100.jpg', '红色滑块 −100：红遮阳篷变黑', (0.00, 0.40, 0.20)),
    ('bw-red-p100.jpg', '红色滑块 +100：红遮阳篷变浅灰', (0.80, 0.40, 0.20)),
]


def main():
    img = np.asarray(Image.open(SRC).convert('RGB'), dtype=np.float32) / 255
    total = sum(VERSIONS[0][2])
    for name, _, (wr, wg, wb) in VERSIONS:
        # 权重按默认的总和归一，拉高一个颜色时别的相对变暗，和 Lightroom 里的观感一致
        gray = (wr * img[..., 0] + wg * img[..., 1] + wb * img[..., 2]) / total
        gray = np.clip(gray, 0, 1)
        out = np.repeat((gray * 255).round().astype(np.uint8)[..., None], 3, axis=2)
        OUT.mkdir(parents=True, exist_ok=True)
        path = OUT / name
        Image.fromarray(out).save(path, 'JPEG', quality=85, optimize=True)
        print(name, '%.0f KB' % (path.stat().st_size / 1024), '—', dict(zip(('红', '绿', '蓝'), (wr, wg, wb))))


if __name__ == '__main__':
    main()

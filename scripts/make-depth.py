# 第一批场景素材的预处理脚本（T07）。
# 做三件事：把下载的原图裁成 3:2、长边 960、JPEG 质量 85；用 Depth Anything V2 Small 生成深度图
# （8 位灰度 PNG，0 = 最远，255 = 最近）；给 street-noon 画一张带透明通道的运动主体小图。
#
# 运行环境：项目里的 .venv（CPU 版 torch + transformers + pillow）
#   .venv/Scripts/python scripts/make-depth.py
# 原图放在 .cache/scout/src1600/（临时目录，不进仓库）；模型下载到 .cache/huggingface。
# 输出：assets/scenes/<id>.jpg、assets/scenes/<id>.depth.png、assets/scenes/street-noon-sprite.png；
#       左右并排的预览图写到 .cache/scene-previews/<id>-preview.png，供目检。
import os
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / '.cache' / 'scout' / 'src1600'
OUT_DIR = ROOT / 'assets' / 'scenes'
PREVIEW_DIR = ROOT / '.cache' / 'scene-previews'

# src 是 .cache/scout/src1600 里的原图；crop 是原图像素坐标 (x0, y0, x1, y1)，比例 3:2。
SCENES = [
    {'id': 'street-noon', 'src': 'street-noon.jpg', 'crop': (80, 0, 1880, 1200)},
    {'id': 'white-facade', 'src': 'white-facade.jpg', 'crop': (0, 0, 1920, 1280)},
    {'id': 'backlit-subject', 'src': 'backlit-subject.jpg', 'crop': (0, 0, 1920, 1280)},
    {'id': 'night-street', 'src': 'night-street.jpg', 'crop': (0, 0, 1920, 1280)},
    {'id': 'window-still', 'src': 'window-still.jpg', 'crop': (4, 0, 1916, 1275)},
]

OUT_W, OUT_H = 960, 640
MODEL_ID = 'depth-anything/Depth-Anything-V2-Small-hf'


def prep_base(scene):
    img = Image.open(SRC_DIR / scene['src']).convert('RGB')
    cw, ch = img.size
    x0, y0, x1, y1 = scene['crop']
    assert 0 <= x0 < x1 <= cw and 0 <= y0 < y1 <= ch, (scene['id'], img.size, scene['crop'])
    cropped = img.crop((x0, y0, x1, y1))
    assert abs(cropped.width / cropped.height - 1.5) < 0.005, (scene['id'], cropped.size)
    out = cropped.resize((OUT_W, OUT_H), Image.LANCZOS)
    path = OUT_DIR / f"{scene['id']}.jpg"
    out.save(path, 'JPEG', quality=85, optimize=True)
    return out, path


def run_depth(pipe, scene, base_img):
    t0 = time.time()
    res = pipe(base_img)
    depth = res['depth']
    if depth.size != base_img.size:
        depth = depth.resize(base_img.size, Image.BILINEAR)
    arr = np.asarray(depth, dtype=np.float32)
    # Depth Anything 输出的值越大越近；管线一般已缩放到 0..255，若落在 0..1 就放大。
    if arr.max() <= 1.5:
        arr = arr * 255.0
    arr = np.clip(arr, 0, 255).round().astype(np.uint8)
    depth_img = Image.fromarray(arr, mode='L')
    depth_path = OUT_DIR / f"{scene['id']}.depth.png"
    depth_img.save(depth_path, optimize=True)

    # 左右并排的预览图：左原图、右深度（亮 = 近）。
    preview = Image.new('RGB', (OUT_W * 2, OUT_H))
    preview.paste(base_img, (0, 0))
    preview.paste(depth_img.convert('RGB'), (OUT_W, 0))
    preview_path = PREVIEW_DIR / f"{scene['id']}-preview.png"
    preview.save(preview_path)
    return depth_img, depth_path, preview_path, time.time() - t0


def draw_sprite(path):
    """画一个朝右走路的人（透明底）。底板 72×220，人物占底部 190 像素，
    这样引擎把它垂直居中时，脚落在画面高度约 84% 的街面上。"""
    S = 4
    W, H = 72, 220
    im = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    def P(x, y):
        # 人物局部坐标：脚底 y=190（相对底板），x 以 36 为中心
        return ((x) * S, (y + 30) * S)

    def poly(pts, fill):
        d.polygon([P(x, y) for x, y in pts], fill=fill)

    def ellipse(box, fill):
        x0, y0, x1, y1 = box
        d.ellipse((x0 * S, (y0 + 30) * S, x1 * S, (y1 + 30) * S), fill=fill)

    def line(pts, fill, width):
        d.line([P(x, y) for x, y in pts], fill=fill, width=width * S, joint='curve')

    # 颜色：深色裤子、浅蓝衬衫、肤色、深色头发、深色鞋；整体偏暗一点，接近街头的逆光行人。
    pants = (42, 48, 62, 255)
    shirt = (126, 158, 184, 255)
    skin = (196, 156, 128, 255)
    hair = (44, 38, 34, 255)
    shoe = (30, 30, 34, 255)
    bag = (110, 78, 52, 255)

    # 腿（迈步：左腿在前，右腿在后）
    line([(34, 112), (26, 152), (30, 184)], pants, 11)   # 后腿
    line([(37, 112), (45, 150), (40, 184)], pants, 11)   # 前腿
    poly([(24, 181), (34, 181), (34, 189), (22, 189)], shoe)
    poly([(35, 181), (46, 181), (48, 189), (35, 189)], shoe)

    # 躯干（衬衫，稍微前倾）
    poly([(25, 68), (45, 66), (50, 115), (28, 118)], shirt)

    # 手臂：后摆一点，前摆一点
    line([(48, 74), (56, 100), (52, 118)], shirt, 9)
    line([(28, 76), (19, 98), (22, 112)], shirt, 9)
    ellipse((47, 114, 57, 124), skin)   # 前手
    ellipse((17, 108, 27, 118), skin)   # 后手

    # 挎包
    line([(28, 70), (22, 108)], bag, 3)
    poly([(12, 104), (27, 108), (24, 128), (9, 124)], bag)

    # 脖子、头、头发
    poly([(33, 56), (41, 56), (42, 68), (32, 68)], skin)
    ellipse((29, 34, 47, 58), skin)     # 脸
    d.pieslice((27 * S, (30 + 30) * S, 48 * S, (52 + 30) * S), 180, 360, fill=hair)
    # 鼻子朝右，一点侧脸
    poly([(46, 44), (50, 47), (46, 50)], skin)

    im = im.resize((W, H), Image.LANCZOS)
    im.save(path, optimize=True)
    return im


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)

    from transformers import pipeline

    print('加载模型', MODEL_ID, flush=True)
    t0 = time.time()
    pipe = pipeline(task='depth-estimation', model=MODEL_ID)
    print('模型加载完成 %.1fs' % (time.time() - t0), flush=True)

    for scene in SCENES:
        base_img, base_path = prep_base(scene)
        depth_img, depth_path, preview_path, secs = run_depth(pipe, scene, base_img)
        kb = base_path.stat().st_size / 1024
        dkb = depth_path.stat().st_size / 1024
        print(f"{scene['id']}: 底图 {base_img.size} {kb:.0f} KB；深度图 {depth_img.size} {dkb:.0f} KB；推理 {secs:.1f}s", flush=True)
        assert kb <= 300, f"{scene['id']} 底图超过 300 KB: {kb:.0f}"

    sprite_path = OUT_DIR / 'street-noon-sprite.png'
    draw_sprite(sprite_path)
    print('运动主体 sprite:', sprite_path.relative_to(ROOT), Image.open(sprite_path).size, flush=True)
    print('预览图在', PREVIEW_DIR.relative_to(ROOT))


if __name__ == '__main__':
    main()

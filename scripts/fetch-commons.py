# 从 Wikimedia Commons 取配图：下载原图 → 核对许可（文件页上的许可必须是允许的那几种）→
# 裁成 3:2、长边 960、JPEG 85 → 登记进 assets/manifest.json，并打印 CREDITS.md 要加的行。
# 用法：.venv/Scripts/python scripts/fetch-commons.py            处理表里还没登记的
#       .venv/Scripts/python scripts/fetch-commons.py --force    已登记的也重新下载、裁一遍
# 要加新图：在下面的 FIGURES 里加一项（标题用 Commons 上的 File: 页名）。
# 许可不明的图脚本会拒绝并报错，不要绕过它——许可是主会话逐张打开来源页核实之后才写进这里的。
import http.client
import io
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / 'assets' / 'manifest.json'
CACHE = ROOT / '.cache' / 'commons-originals'
HOST = 'commons.wikimedia.org'
ALLOWED = {'CC0', 'CC0 1.0', 'Public domain', 'CC BY 2.0', 'CC BY 4.0', 'CC BY 3.0', 'CC BY-NC 2.0', 'CC BY-NC 4.0'}

# (输出文件, Commons 的 File: 页名, 中文标题, 裁切锚点：x, y 各取 0–1；用在哪)
FIGURES = [
    ('figures/layers-embankment.jpg',
     'File:Zhordania Embankment and the Church of St. Nicholas of Chugureti as seen from the Public Service Hall parking area. Tbilisi, Georgia. 2023.jpg',
     '前中后景：石岸、河面和对岸的教堂（第比利斯）', (0.5, 0.5),
     '第 2.2 课前中后景读片标注'),
    ('figures/hard-light-fork.jpg',
     'File:Gabel auf einem Essteller. Hell-Dunkel-Kontrast.jpg',
     '硬光：盘子上的叉子，影子边缘锐利', (0.5, 0.5),
     '第 3.3 课硬光软光对比（硬光）'),
    ('figures/street-shopfront.jpg',
     'File:People are walking & talking in front of a pub facade in the street Utrechtsestraat; free photo Amsterdam, Fons Heijnsbroek, 12-10-2021.jpg',
     '街头的店面：先看好了框，等行人走进来（阿姆斯特丹）', (0.5, 0.5),
     '第 5.1 课街头读片对比（先框后等）'),
    # 读片用的经典照片：保留原画幅、不裁切（锚点写 None），长边 960
    ('figures/reading-lange-migrant-mother.jpg',
     'File:Migrant Mother (LOC fsa.8b29516).jpg',
     '多萝西娅·兰格《移民母亲》（1936，美国国会图书馆藏）', None, '第 4.6 讲、5.5 课读片'),
    ('figures/reading-stieglitz-steerage.jpg',
     'File:The Steerage MET DP217541.jpg',
     '阿尔弗雷德·斯蒂格里茨《统舱》（1907，大都会艺术博物馆藏）', None, '第 2.2 课、第 3.10 讲读片'),
    ('figures/reading-strand-wall-street.jpg',
     'File:Paul Strand, Wall Street, New York City, 1915.jpg',
     '保罗·斯特兰德《华尔街》（1915）', None, '第 3.1 课、第 3.10 讲读片'),
    ('figures/reading-hine-mechanic.jpg',
     'File:Lewis Wickes Hine - Power House Mechanic - Google Art Project (black and white).jpg',
     '刘易斯·海因《发电厂技工》（1920）', None, '第 3.3 课、第 2.7 讲读片'),
    ('figures/reading-cameron-pomona.jpg',
     'File:Alice Liddell as Pomona by Julia Margaret Cameron - Original.jpg',
     '茱莉亚·玛格丽特·卡梅隆《波莫娜》（1872）', None, '第 3.3 课、5.6 课读片'),
    ('figures/reading-blossfeldt-fern.jpg',
     'File:Blossfeldt-karl-junge-blaetter-des-haarfarns-etwa-6fach-in-1935-das-deutsche-lichtbild-jahresschau-s038.jpg',
     '卡尔·布洛斯菲尔德《哈氏蕨的幼叶，放大约 6 倍》（1935 年《德国摄影年展》图版）', None, '第 2.4 课、5.4 课读片'),
    ('figures/reading-evans-new-orleans.jpg',
     'File:Walker Evans New Orleans street corner.jpg',
     '沃克·埃文斯《新奥尔良街角》（1935，FSA / 美国国会图书馆藏）', None, '第 4.6 讲、5.5 课读片'),
    ('figures/reading-abbott-blossom.jpg',
     'File:Blossom Restaurant; 103 Bowery by Berenice Abbott in 1935.jpg',
     '贝伦妮丝·阿博特《花餐厅，包厘街 103 号》（1935，《变换中的纽约》）', None, '第 2.1 课、5.2 课读片'),
]
LONG, RATIO, QUALITY = 960, 1.5, 85

opener = urllib.request.build_opener()
try:  # 本机有代理就走代理，没有就直连
    import socket
    socket.create_connection(('127.0.0.1', 7890), timeout=1).close()
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({'http': 'http://127.0.0.1:7890', 'https': 'http://127.0.0.1:7890'}))
except OSError:
    pass
opener.addheaders = [('User-Agent', 'photo-course-assets/1.0 (self-study course; local)')]


def get(url, tries=6):
    for attempt in range(tries):
        try:
            with opener.open(url, timeout=90) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == tries - 1:
                raise
        except (urllib.error.URLError, http.client.HTTPException, TimeoutError):
            if attempt == tries - 1:
                raise
        time.sleep(5 * (attempt + 1))


def file_info(title):
    params = {'action': 'query', 'format': 'json', 'formatversion': 2, 'titles': title,
              'prop': 'imageinfo', 'iiprop': 'url|size|extmetadata'}
    data = json.loads(get(f'https://{HOST}/w/api.php?' + urllib.parse.urlencode(params)))
    page = data['query']['pages'][0]
    if 'imageinfo' not in page:
        raise SystemExit(f'Commons 上找不到 {title}')
    info = page['imageinfo'][0]
    meta = info['extmetadata']
    text = lambda k: re.sub(r'<[^>]+>', '', meta.get(k, {}).get('value', '')).strip()
    return {
        'url': info['url'], 'width': info['width'], 'height': info['height'],
        'page': info['descriptionurl'], 'license': text('LicenseShortName'), 'license_url': meta.get('LicenseUrl', {}).get('value', ''),
        'author': text('Artist'), 'description': text('ImageDescription')[:200],
    }


def crop_to_ratio(im, anchor):
    w, h = im.size
    if w / h > RATIO:
        new_w = round(h * RATIO)
        x0 = round((w - new_w) * anchor[0])
        box = (x0, 0, x0 + new_w, h)
    else:
        new_h = round(w / RATIO)
        y0 = round((h - new_h) * anchor[1])
        box = (0, y0, w, y0 + new_h)
    return im.crop(box)


def main():
    force = '--force' in sys.argv
    manifest = json.loads(MANIFEST.read_text('utf-8'))
    registered = {e['file'] for e in manifest}
    rows = []
    for out, title, title_zh, anchor, usage in FIGURES:
        if out in registered and not force:
            print(f'已登记，跳过：{out}')
            continue
        info = file_info(title)
        if info['license'] not in ALLOWED:
            raise SystemExit(f'{title} 的许可是“{info["license"]}”，不在允许的范围里，不收。')
        CACHE.mkdir(parents=True, exist_ok=True)
        local = CACHE / re.sub(r'[^\w.]+', '_', title.removeprefix('File:'))
        if not local.exists():
            local.write_bytes(get(info['url']))
        im = Image.open(local).convert('RGB')
        if anchor:
            im = crop_to_ratio(im, anchor)
            im = im.resize((LONG, round(LONG / RATIO)), Image.LANCZOS)
        else:   # 保留原画幅：长边缩到 960
            scale = LONG / max(im.size)
            im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
        path = ROOT / 'assets' / out
        path.parent.mkdir(parents=True, exist_ok=True)
        im.save(path, 'JPEG', quality=QUALITY, optimize=True)
        kb = path.stat().st_size / 1024
        if kb > 300:
            raise SystemExit(f'{out} 有 {kb:.0f} KB，超过 300 KB')
        entry = {'file': out, 'kind': 'figure', 'title': title_zh, 'author': info['author'],
                 'source': info['page'], 'license': info['license'], 'accessed': str(date.today())}
        manifest = [e for e in manifest if e['file'] != out] + [entry]
        rows.append(f'| {out} | {info["author"]} | {info["page"]} | {info["license"]} | {title_zh.split("：")[0]}；{usage} |')
        print(f'{out}  {info["width"]}x{info["height"]} → {im.width}x{im.height}，{kb:.0f} KB，许可 {info["license"]}（{info["license_url"]}）')
        print(f'    作者：{info["author"]}')
        time.sleep(0.5)
    if rows:
        MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', 'utf-8')
        sys.stdout.reconfigure(encoding='utf-8')
        print('\nCREDITS.md 的主表里加这几行：')
        print('\n'.join(rows))


if __name__ == '__main__':
    main()

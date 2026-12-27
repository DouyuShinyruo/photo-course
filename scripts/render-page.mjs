// 把一张写好的网页画成 PNG（课程自绘的素材都用它：示意图、车灯图）。
// 用法：node scripts/render-page.mjs <网页.html> <输出.png> [--width=宽] [--height=高] [--selector=选择器] [--scale=倍数] [--bg=颜色]
//   --selector  只截这个元素（省略时截整个视口）
//   --scale     放大倍数（1 或 2），用来得到 2 倍清晰度的图
//   --bg        背景色，省略时是透明
// 网页里画完以后把 window.__ready 设成 true。
// 前提：npm install（装 puppeteer-core），电脑上有 Edge 或 Chrome。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchBrowser } from '../tools/browser.mjs';

const args = process.argv.slice(2);
const [input, output] = args.filter((a) => !a.startsWith('--'));
const opt = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
if (!input || !output) {
  console.error('用法：node scripts/render-page.mjs <网页.html> <输出.png> [--width=宽] [--height=高] [--selector=选择器] [--scale=倍数]');
  process.exit(2);
}

const html = path.resolve(input);
const png = path.resolve(output);
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewport({
    width: Number(opt('width', 960)),
    height: Number(opt('height', 640)),
    deviceScaleFactor: Number(opt('scale', 1)),
  });
  // 带一个时间戳参数：浏览器会缓存本地的网页和样式，改完重画时要读到新的
  await page.goto(pathToFileURL(html).href + '?t=' + Date.now());
  await page.waitForFunction(() => window.__ready === true, { timeout: 15000 });
  const selector = opt('selector', '');
  const target = selector ? await page.$(selector) : page;
  if (!target) throw new Error(`网页里找不到 ${selector}`);
  fs.mkdirSync(path.dirname(png), { recursive: true });
  await target.screenshot({ path: png, omitBackground: true });
  if (errors.length) throw new Error(`网页报错：${errors.join('；')}`);
  console.log(`已输出 ${path.relative(process.cwd(), png)}`);
} finally {
  await browser.close();
}

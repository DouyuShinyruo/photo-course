// 相机实验室的标定工具：给定场景，把一组相机设置逐个挂出来量指标，用来定任务条件和核对正解。
// 用法：
//   node tools/calibrate-lab.mjs --scene=night-street --base='{"mode":"P","iso":100,"isoAuto":false}' --ec=-8..0
//   node tools/calibrate-lab.mjs --scene=street-noon --base='{"mode":"S","iso":100}' --shutter=1/125,1/60
//   node tools/calibrate-lab.mjs --config='{"sceneId":"night-street","initial":{"mode":"M"},"missions":[…]}' --ec=-3
// --ec / --iso / --shutter / --aperture / --mode / --metering 写成 v1,v2,…（逐个）；--ec 也可以写 a..b（整数逐格）；
// --shutter 和 --aperture 的 a..b 按刻度表从 a 到 b 逐格（例如 1/125..1/15）。给了几项就做几项的组合。
// 每一行是一次设置量出来的结果：亮度（挡）、进光（挡）、噪点、抖动（像素）、拖影（像素）、溢出比例、区域亮度，
// 以及这一课 config 里写的每个任务是否通过（给了 missions 时）。前提同试玩脚本。
import { createServer, listen } from './serve.mjs';
import { launchBrowser } from './browser.mjs';

const argv = process.argv.slice(2);
const opt = (name) => {
  const hit = argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
};
const SHUTTERS = ['30', '15', '8', '4', '2', '1"', '0.5"', '1/2', '1/4', '1/8', '1/15', '1/30', '1/60', '1/125', '1/250', '1/500', '1/1000', '1/2000', '1/4000'];
const APERTURES = ['f/4', 'f/4.5', 'f/5', 'f/5.6', 'f/6.3', 'f/7.1', 'f/8', 'f/9', 'f/10', 'f/11', 'f/13', 'f/14', 'f/16', 'f/18', 'f/20', 'f/22'];

/** 把 "v1,v2" 或 "a..b" 解析成取值列表。 */
function valuesOf(text, scale = null) {
  if (!text) return null;
  const range = /^(.+?)\.\.(.+)$/.exec(text);
  if (!range) return text.split(',').map((v) => (Number.isNaN(Number(v)) || v === '' ? v : Number(v)));
  const ia = scale ? scale.indexOf(range[1]) : -1;
  const ib = scale ? scale.indexOf(range[2]) : -1;
  if (ia >= 0 && ib >= 0) return scale.slice(Math.min(ia, ib), Math.max(ia, ib) + 1);
  const a = Number(range[1]);
  const b = Number(range[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) throw new Error(`看不懂范围：${text}`);
  const step = Math.sign(b - a) || 1;
  const out = [];
  for (let v = a; step > 0 ? v <= b : v >= b; v += step) out.push(v);
  return out;
}

const base = JSON.parse(opt('base') || '{}');
const config = opt('config') ? JSON.parse(opt('config')) : { sceneId: opt('scene'), initial: base };
const grids = {
  mode: valuesOf(opt('mode')),
  apertureLabel: valuesOf(opt('aperture'), APERTURES),
  shutterLabel: valuesOf(opt('shutter'), SHUTTERS),
  iso: valuesOf(opt('iso')),
  ecSteps: valuesOf(opt('ec')),
  metering: valuesOf(opt('metering')),
};
let combos = [{}];
for (const [key, list] of Object.entries(grids)) {
  if (list) combos = combos.flatMap((c) => list.map((v) => ({ ...c, [key]: v })));
}

const server = await listen(createServer(), 0);
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/debug/widgets.html`);
  await page.waitForFunction(() => window.__ready === true);
  await page.evaluate(
    (cfg) => {
      window.__mountConfig('camera-lab', cfg, '0-1-eye', 'calibrate');
    },
    config,
  );
  // 场景的图是异步加载的：等第一帧画出来再开始量
  await page.waitForFunction(() => {
    const s = window.__widget && window.__widget.getState();
    return !!(s && s.frame);
  }, { timeout: 10000 });
  const head = await page.evaluate(() => {
    const s = window.__widget.getState();
    return { regionNames: Object.keys(s.stats?.regions || {}), missionIds: (s.missions || []).map((m) => m.id) };
  });
  const pad = (s, n) => String(s).padStart(n);
  const num = (v, d = 3) => (v == null || Number.isNaN(v) ? '—' : v.toFixed(d));
  console.log(
    [pad('模式', 4), pad('光圈', 6), pad('快门', 7), pad('ISO', 6), pad('实际补偿', 8), pad('亮度挡', 8), pad('进光挡', 8), pad('噪点', 7), pad('抖动px', 8), pad('拖影px', 8), pad('高光溢出', 8), pad('暗部溢出', 8), pad('主体模糊', 8), pad('背景模糊', 8), ...head.regionNames.map((k) => pad(k, 8)), ...head.missionIds].join(' '),
  );
  for (const combo of combos) {
    const row = await page.evaluate(async (set) => {
      window.__widget.setSettings(set);
      await window.__widget.flushRender?.();
      const s = window.__widget.getState();
      const regions = s.stats?.regions || {};
      return {
        ro: s.resolved,
        f: s.frame,
        st: s.stats,
        regions: Object.fromEntries(Object.entries(regions).map(([k, v]) => [k, typeof v === 'number' ? v : v?.meanLuma])),
        missions: (s.missions || []).map((m) => `${m.id}:${m.passed ? '✓' : '✗'}`).join(' '),
      };
    }, combo);
    const f = row.f || {};
    const st = row.st || {};
    console.log(
      [
        pad(row.ro?.mode ?? combo.mode ?? config.initial?.mode ?? '', 4),
        pad(row.ro?.apertureLabel ?? 'auto', 6),
        pad(row.ro?.shutterLabel ?? 'auto', 7),
        pad(row.ro?.isoLabel ?? 'auto', 6),
        pad(row.ro?.ecApplied != null ? (Math.round(row.ro.ecApplied * 100) / 100) + '挡' : '', 8),
        pad(num(f.brightnessStops, 2), 8),
        pad(num(f.lightStops, 2), 8),
        pad(num(f.noiseSigma), 7),
        pad(num(f.shakePx, 2), 8),
        pad(num(f.motionPx, 2), 8),
        pad(num(st.clippedHigh), 8),
        pad(num(st.clippedLow), 8),
        pad(num(f.blurPx?.subject, 2), 8),
        pad(num(f.blurPx?.background, 2), 8),
        ...head.regionNames.map((k) => pad(num(row.regions[k]), 8)),
        row.missions,
      ].join(' '),
    );
  }
} finally {
  await browser.close();
  server.close();
}

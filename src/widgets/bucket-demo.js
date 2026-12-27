// 水桶演示。【T12】【重做 R22，docs/STAGES-2-6.md 11.3】像素是水桶：光圈和快门决定进多少水（进光量 lightStops），
// ISO 决定水面显示多高（亮度 brightnessStops）。水漫过桶沿（亮度超过 +2.5 挡）是溢出，
// 落到桶底以下（亮度低于 -shadowStopsForIso(iso)）是见底；噪点越大，水面抖得越厉害。
// 噪点公式与画面引擎的中灰像素一致（frame.js 文件头）：
//   noiseSigma(2 ^ brightnessStops, photons(1, lightStops), iso)
//
// config: { initial: { apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100 }, goals? }（附录 B）
// 初始设定当作“正确曝光”：场景亮度 ev100 = evOfSetting(初始光圈, 初始快门) - log2(初始ISO / 100)，
// 之后固定不变，所以初始进光量和亮度都是 0。
// goals 是任务灯（goals.js），可省略；有就接上，每次状态变了调 refresh()（重做 R22 只加了这一条，行为不变）。
//
// getState() → { aperture, shutter, iso, lightStops, brightnessStops, noiseSigma }
//   aperture 是 f 数值，shutter 是秒，iso 是数值。进光量和亮度取整到 1/3 挡
//   （光圈和 ISO 用标称值，见 D-06；取整后调试场景才能做精确比较）；
//   noiseSigma 四舍五入到小数点后 4 位（足够显示两位百分数）。

import { el } from '../core/dom.js';
import {
  TONE,
  brightnessStops,
  evOfSetting,
  formatThird,
  lightStops,
  log2,
  nearestIndex,
  noiseSigma,
  photons,
  shadowStopsForIso,
  snapToThird,
} from '../sim/exposure.js';
import { indexOfLabel, values } from '../sim/profiles.js';
import { attachGoals } from './goals.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

// 只能在 mount 里注入（试玩脚本会在 Node 里 import 组件入口，那里没有 document）。
const CSS = `
.bucket-demo { display: flex; flex-wrap: wrap; gap: 20px 36px; align-items: flex-start; }
.bucket-demo-controls { display: grid; gap: 10px; min-width: 250px; }
.bucket-demo-control { display: flex; align-items: center; gap: 8px; }
.bucket-demo-ctl-name { width: 2.4em; font-weight: 600; }
.bucket-demo-btn { width: 36px; height: 36px; padding: 0; border-radius: 9px; border: 1.5px solid var(--line); background: var(--paper); color: var(--ink); font-size: 20px; font-weight: 600; line-height: 1; }
.bucket-demo-btn:disabled { opacity: 0.35; cursor: default; }
.bucket-demo-value { flex: 1; min-width: 4em; text-align: center; font-family: var(--mono); font-size: 19px; }
.bucket-demo-control[data-ctl="aperture"] .bucket-demo-btn { border-color: var(--c-aperture); color: var(--c-aperture); }
.bucket-demo-control[data-ctl="shutter"] .bucket-demo-btn { border-color: var(--c-shutter); color: var(--c-shutter); }
.bucket-demo-control[data-ctl="iso"] .bucket-demo-btn { border-color: var(--c-iso); color: var(--c-iso); }
.bucket-demo-hint { color: var(--muted); font-size: 13px; margin: 2px 0 0; }
.bucket-demo-reads { display: grid; gap: 2px; margin-top: 16px; min-width: 220px; }
.bucket-demo-read { display: flex; justify-content: space-between; gap: 16px; padding: 3px 2px; border-bottom: 1px dashed var(--line); }
.bucket-demo-read-name { color: var(--muted); }
.bucket-demo-read-val { font-family: var(--mono); }
.bucket-demo-stage { flex: 1 1 240px; max-width: 360px; }
.bucket-demo-well { position: relative; height: 250px; overflow: hidden; background: linear-gradient(#f4f7fa, #e2eaf1); clip-path: polygon(7% 0, 93% 0, 85% 100%, 15% 100%); }
.bucket-demo-water { position: absolute; left: 0; top: 31.25%; width: 100%; height: 100%; background: linear-gradient(#5db3e6, #2f6f8f); }
.bucket-demo-surface { position: absolute; left: 0; top: -22px; width: 100%; height: 22px; overflow: hidden; }
.bucket-demo-wave { position: absolute; left: 0; bottom: 0; width: 100%; height: 100%; animation: bucket-demo-drift 2.8s linear infinite; animation-play-state: paused; }
.bucket-demo-live .bucket-demo-wave { animation-play-state: running; }
.bucket-demo-hill { position: absolute; bottom: 0; width: 25.1%; height: var(--amp, 4px); background: #5db3e6; border-radius: 50% 50% 0 0 / 100% 100% 0 0; }
@keyframes bucket-demo-drift { to { transform: translateX(-25.1%); } }
.bucket-demo-mid { position: absolute; left: 0; right: 0; top: 31.25%; border-top: 2px dashed rgba(31, 35, 40, 0.3); }
.bucket-demo-mid-tag { position: absolute; right: 8px; top: 2px; font-size: 11px; color: rgba(31, 35, 40, 0.55); }
.bucket-demo-flag { margin: 10px 0 0; font-weight: 600; }
.bucket-demo-flag[data-kind="over"] { color: var(--c-meter); }
.bucket-demo-flag[data-kind="empty"] { color: var(--ink); }
.bucket-demo-caption { color: var(--muted); font-size: 13px; margin: 6px 0 0; }
`;

function mount(container, config, ctx) {
  widgetStyle('bucket-demo', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const body = ctx.profile.body;
  const lens = ctx.profile.lens;
  const init = config.initial || body.defaults;
  const lists = { aperture: lens.apertures, shutter: body.shutters, iso: body.isos };
  const idx = {
    aperture: indexOfLabel(lens.apertures, init.apertureLabel),
    shutter: indexOfLabel(body.shutters, init.shutterLabel),
    iso: nearestIndex(values(body.isos), init.iso),
  };
  // 快门刻度从快到慢，“加一挡”要往慢的方向走；光圈数值越大光越少，正好相反。
  const stepDir = { aperture: -1, shutter: 1, iso: 1 };
  // 初始设定就是正确曝光，由此推出场景亮度，之后固定（推导见文件头）。
  const ev100 = evOfSetting(lists.aperture[idx.aperture].v, lists.shutter[idx.shutter].v) - log2(lists.iso[idx.iso].v / 100);

  function turn(key, dir) {
    if (firstTurn) {
      firstTurn = false;
      root.classList.add('bucket-demo-live');
    }
    const list = lists[key];
    idx[key] = Math.min(list.length - 1, Math.max(0, idx[key] + dir * stepDir[key]));
    paint();
  }

  function control(key, name, cls, minusTip, plusTip) {
    const minus = el('button', { class: 'bucket-demo-btn', type: 'button', 'aria-label': minusTip, dataset: { role: `${key}-minus` } }, '−');
    const plus = el('button', { class: 'bucket-demo-btn', type: 'button', 'aria-label': plusTip, dataset: { role: `${key}-plus` } }, '+');
    const value = el('span', { class: `bucket-demo-value ${cls}`, dataset: { role: `${key}-value` } });
    on(minus, 'click', () => turn(key, -1));
    on(plus, 'click', () => turn(key, 1));
    return {
      minus,
      plus,
      value,
      row: el('div', { class: 'bucket-demo-control', dataset: { ctl: key } }, el('span', { class: `bucket-demo-ctl-name ${cls}` }, name), minus, value, plus),
    };
  }

  function readout(key, name) {
    const val = el('span', { class: 'bucket-demo-read-val', dataset: { role: `${key}-value` } }, '—');
    return {
      val,
      row: el('div', { class: 'bucket-demo-read', dataset: { role: key } }, el('span', { class: 'bucket-demo-read-name' }, name), val),
    };
  }

  const cAperture = control('aperture', '光圈', 'c-aperture', '光圈收小一格（进光更少）', '光圈开大一格（进光更多）');
  const cShutter = control('shutter', '快门', 'c-shutter', '快门调快一格（进光更少）', '快门放慢一格（进光更多）');
  const cIso = control('iso', 'ISO', 'c-iso', '感光度降一格（亮度变暗）', '感光度升一格（亮度变亮）');
  const rLight = readout('read-light', '进光量');
  const rBright = readout('read-brightness', '亮度');
  const rNoise = readout('read-noise', '噪点');

  // 水面：五个波峰在水线上方 22px 的窄条里向左漂，循环无缝（多一座是首尾衔接用的）。
  const wave = el(
    'div',
    { class: 'bucket-demo-wave' },
    el('div', { class: 'bucket-demo-hill', style: 'left: 0%' }),
    el('div', { class: 'bucket-demo-hill', style: 'left: 25%' }),
    el('div', { class: 'bucket-demo-hill', style: 'left: 50%' }),
    el('div', { class: 'bucket-demo-hill', style: 'left: 75%' }),
    el('div', { class: 'bucket-demo-hill', style: 'left: 100%' })
  );
  const surface = el('div', { class: 'bucket-demo-surface' }, wave);
  const water = el('div', { class: 'bucket-demo-water', dataset: { role: 'bucket-water' } }, surface);
  const midLine = el('div', { class: 'bucket-demo-mid' }, el('span', { class: 'bucket-demo-mid-tag' }, '0 挡'));
  const well = el('div', { class: 'bucket-demo-well' }, water, midLine);
  const floorValue = el('span', { dataset: { role: 'bucket-floor' } });
  const caption = el('p', { class: 'bucket-demo-caption' }, '桶沿 +2.5 挡（纯白）· 桶底 ', floorValue, '（纯黑，ISO 越高越浅）');
  const flag = el('p', { class: 'bucket-demo-flag', dataset: { role: 'bucket-flag' }, hidden: true });
  const root = el(
    'div',
    { class: 'bucket-demo', dataset: { widget: 'bucket-demo' } },
    el(
      'div',
      { class: 'bucket-demo-side' },
      el('div', { class: 'bucket-demo-controls' }, cAperture.row, cShutter.row, cIso.row, el('p', { class: 'bucket-demo-hint' }, '每按一下改 1/3 挡；到头会停住，不会绕回。')),
      el('div', { class: 'bucket-demo-reads' }, rLight.row, rBright.row, rNoise.row)
    ),
    el('div', { class: 'bucket-demo-stage' }, well, flag, caption)
  );
  container.replaceChildren(root);

  // paint() 算好的当前数值存下来，getState 直接读，保证界面和状态完全一致。
  let cur = null;
  let firstTurn = true; // 用户没操作前不放动画（组件契约第 3 条）
  let goals = null; // 第一次 paint() 时任务面板还没画，所以 refresh 前要判空

  function paint() {
    const aperture = lists.aperture[idx.aperture];
    const shutter = lists.shutter[idx.shutter];
    const iso = lists.iso[idx.iso].v;
    const light = lightStops(aperture.v, shutter.v, ev100);
    const bright = brightnessStops(aperture.v, shutter.v, iso, ev100);
    const sigma = noiseSigma(2 ** bright, photons(1, light), iso);
    cur = { aperture: aperture.v, shutter: shutter.v, iso, light, bright, sigma };

    cAperture.value.textContent = aperture.label;
    cShutter.value.textContent = shutter.label;
    cIso.value.textContent = String(iso);
    cAperture.minus.disabled = idx.aperture >= lists.aperture.length - 1;
    cAperture.plus.disabled = idx.aperture <= 0;
    cShutter.minus.disabled = idx.shutter <= 0;
    cShutter.plus.disabled = idx.shutter >= lists.shutter.length - 1;
    cIso.minus.disabled = idx.iso <= 0;
    cIso.plus.disabled = idx.iso >= lists.iso.length - 1;

    const lightSteps = Math.round(light * 3);
    const brightSteps = Math.round(bright * 3);
    rLight.val.textContent = `${formatThird(lightSteps)} 挡`;
    rBright.val.textContent = `${formatThird(brightSteps)} 挡`;
    rNoise.val.textContent = `${(sigma * 100).toFixed(1)}%`;

    // 桶：桶沿固定在 +2.5 挡，桶底在暗部黑点 -shadowStopsForIso(iso)，随 ISO 变浅。
    const floor = -shadowStopsForIso(iso);
    const range = TONE.whiteStops - floor;
    const fill = Math.min(1, Math.max(0, (bright - floor) / range));
    water.style.top = `${((1 - fill) * 100).toFixed(2)}%`;
    water.style.display = fill > 0 ? '' : 'none';
    midLine.style.top = `${((TONE.whiteStops / range) * 100).toFixed(2)}%`;
    floorValue.textContent = `−${(-floor).toFixed(1)} 挡`;

    // 波峰高跟着噪点走（视觉映射，不是账本数值）：噪点越大，水面起伏越厉害。
    const amp = Math.min(22, Math.max(2, sigma * 160));
    wave.style.setProperty('--amp', `${amp.toFixed(1)}px`);

    const bright3 = snapToThird(bright);
    const over = bright3 > TONE.whiteStops;
    const empty = bright3 < floor;
    flag.hidden = !over && !empty;
    flag.dataset.kind = over ? 'over' : 'empty';
    flag.textContent = over ? '溢出了！亮度超过 +2.5 挡，水漫过桶沿。' : '见底了！亮度低于桶底，桶里没有水。';
    if (goals) goals.refresh();
  }

  function getState() {
    return {
      aperture: cur.aperture,
      shutter: cur.shutter,
      iso: cur.iso,
      lightStops: snapToThird(cur.light),
      brightnessStops: snapToThird(cur.bright),
      noiseSigma: Math.round(cur.sigma * 10000) / 10000,
    };
  }

  paint();
  goals = attachGoals(root, config, ctx, getState);
  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState,
  };
}

register('bucket-demo', mount);

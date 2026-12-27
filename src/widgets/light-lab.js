// 用光实验室。【重做 R20，docs/STAGES-2-6.md 11.3】
//
// config: {
//   prompt: '拖罗盘环上的灯，或者拉右边的滑杆，看明暗和影子怎么变',
//   initial: { azimuth = 135, elevation = 30, size = 0.3, power = 1, warmth = 0, fill = 0 },
//   goals?: [...]                                   见 src/widgets/goals.js
// }
//   azimuth   0–360，方位角。0 顺光（灯在观者身后），90 右侧光，180 逆光，270 左侧光。挂载后折回 0 到 360（不含 360）。
//   elevation 0–90，高度角。0 平光，90 顶光。
//   size      0–1，光源的大小。只决定软硬（softness = clamp(size × 2, 0, 1)），也就是影子的边缘糊不糊；不影响物体受光的明暗。
//   power     0.4–1.6，强度。
//   warmth    −1–1，冷暖。0 中性，正的偏暖（大约 4500 K 的橙），负的偏冷（大约 8000 K 的蓝）。
//   fill      0–1，反光板。在主光的对面，越大暗部越亮、影子越浅。
//   旧版配置的键（lightX、lightY、hardness、intensity）读不到也不报错，一律用上面的缺省值。
// 行为：左边的画布是逐像素画的立体示意图（桌上的一个球、一个圆柱，四分之三视角），明暗按朗伯光照算，
//   影子的方向和灯相反、灯越低越长、边缘随软硬变糊，角上标“示意图”。右边是一个罗盘环（俯视：上方是被摄体，
//   环上的灯可以拖，也可以用方向键）、六个滑杆、一行读数（光位名和软硬）。
//   画面在下一个动画帧里画，一帧最多画一次；getState() 会先把没画的那一帧画完再回答。
// getState() → {
//   azimuth, elevation, size, power, warmth, fill,      六个滑杆的值
//   softness,                                          软硬，0 到 1
//   position,                                          'front' | 'right' | 'back' | 'left' | 'between'
//   subjectLuma, shadowLuma, backgroundLuma,            从画布像素上量的三个亮度，0 到 1，保留 3 位小数；定义见 render.js 的文件头
// }
// 钩子：light-view（画布）、light-ring（罗盘环）、light-knob（环上的灯）、
//   light-slider（六个滑杆，data-key 是上面六个键之一）、light-readout（读数）。

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';
import { attachGoals } from './goals.js';
import { hardnessOf, positionOf, softnessOf } from './light-lab/shading.js';
import { VIEW_H, VIEW_W, renderScene } from './light-lab/render.js';

const CONTROLS = [
  { key: 'azimuth', label: '方位', min: 0, max: 360, step: 1 },
  { key: 'elevation', label: '高度', min: 0, max: 90, step: 1 },
  { key: 'size', label: '大小', min: 0, max: 1, step: 0.01 },
  { key: 'power', label: '强度', min: 0.4, max: 1.6, step: 0.01 },
  { key: 'warmth', label: '冷暖', min: -1, max: 1, step: 0.01 },
  { key: 'fill', label: '反光板', min: 0, max: 1, step: 0.01 },
];
const BY_KEY = Object.fromEntries(CONTROLS.map((c) => [c.key, c]));
const DEFAULTS = { azimuth: 135, elevation: 30, size: 0.3, power: 1, warmth: 0, fill: 0 };
const POSITION_LABEL = { front: '顺光', right: '右侧光', back: '逆光', left: '左侧光', between: '过渡光位' };
const HARDNESS_LABEL = { hard: '硬光', mid: '中等', soft: '软光' };
const LUMA_KEYS = ['subjectLuma', 'shadowLuma', 'backgroundLuma'];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const round2 = (v) => Math.round(v * 100) / 100;
const round3 = (v) => Math.round(v * 1000) / 1000;

/** 读 config.initial 里的一个数：不是有限的数就用缺省值。旧版的键没人读，自然被忽略。 */
function initialValue(init, key) {
  const n = Number(init && init[key]);
  return Number.isFinite(n) ? n : DEFAULTS[key];
}

/** 把滑杆的值收进范围并取整：角度是整数度，方位角折回 0 到 360。 */
function tidy(key, value) {
  const c = BY_KEY[key];
  let v = clamp(value, c.min, c.max);
  if (key === 'azimuth') return ((Math.round(v) % 360) + 360) % 360;
  return c.step >= 1 ? Math.round(v) : round2(v);
}

function format(key, v) {
  if (key === 'azimuth' || key === 'elevation') return `${v}°`;
  if (key === 'size' || key === 'fill') return `${Math.round(v * 100)}%`;
  if (key === 'power') return `${v.toFixed(2)}×`;
  return v === 0 ? '中性' : `${v > 0 ? '暖 +' : '冷 −'}${Math.round(Math.abs(v) * 100)}%`;
}

/** 任务灯的条件里有没有用到画出来的亮度。用到了就得等画完再判，没用到可以当场判。 */
function usesLuma(goals) {
  return (Array.isArray(goals) ? goals : []).some((g) => g && Array.isArray(g.checks) && g.checks.some((c) => c && LUMA_KEYS.includes(c.key)));
}

const SLIDER_HINT = {
  azimuth: '方位角，0 顺光、90 右侧光、180 逆光、270 左侧光',
  elevation: '高度角，0 平光、90 顶光',
  size: '光源大小，越大越软',
  power: '强度',
  warmth: '冷暖，负的偏冷、正的偏暖',
  fill: '反光板，越大暗部越亮',
};
const RING_R = 38; // 环的半径，按 SVG 画布的百分比算（画布 100 × 100）

const RING_SVG = `
  <svg class="ll-ring-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <circle class="ll-ring-track" cx="50" cy="50" r="${RING_R}"></circle>
    <line class="ll-ring-ray" x1="50" y1="88" x2="50" y2="50"></line>
    <circle class="ll-ring-subject" cx="50" cy="50" r="5.5"></circle>
    <text class="ll-ring-label" x="50" y="27" text-anchor="middle">逆光</text>
    <text class="ll-ring-label" x="70" y="52.5" text-anchor="middle">右侧光</text>
    <text class="ll-ring-label" x="50" y="81" text-anchor="middle">顺光</text>
    <text class="ll-ring-label" x="30" y="52.5" text-anchor="middle">左侧光</text>
  </svg>`;

const CSS = `
  .light-lab { display: flex; flex-direction: column; gap: 10px; }
  .light-lab .ll-prompt { font-weight: 600; margin: 0; }
  .light-lab .ll-body { display: grid; grid-template-columns: minmax(0, 1fr) 248px; gap: 16px; align-items: start; }
  .light-lab .ll-stage { position: relative; max-width: 540px; }
  .light-lab .ll-view { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px; background: #8c8a88; }
  .light-lab .ll-tag { position: absolute; left: 8px; bottom: 8px; padding: 3px 8px; font-size: 12px; line-height: 1.2; color: var(--ink); background: rgba(255, 255, 255, 0.82); border: 1px solid var(--line); border-radius: 999px; pointer-events: none; }
  .light-lab .ll-panel { display: flex; flex-direction: column; gap: 12px; }
  .light-lab .ll-ring-wrap { display: flex; flex-direction: column; align-items: center; gap: 2px; }
  .light-lab .ll-ring-note { font-size: 12px; line-height: 1.3; color: var(--muted); }
  .light-lab .ll-ring { position: relative; width: 196px; height: 196px; border-radius: 50%; touch-action: none; user-select: none; -webkit-user-select: none; cursor: grab; outline: none; }
  .light-lab .ll-ring[data-dragging="true"] { cursor: grabbing; }
  .light-lab .ll-ring:focus-visible { box-shadow: 0 0 0 3px rgba(47, 111, 143, 0.35); }
  .light-lab .ll-ring-svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
  .light-lab .ll-ring-track { fill: #fbfaf7; stroke: var(--line); stroke-width: 1.5; }
  .light-lab .ll-ring-subject { fill: var(--ink); }
  .light-lab .ll-ring-ray { stroke: #d99a1e; stroke-width: 1.5; stroke-dasharray: 2.5 2.5; stroke-linecap: round; }
  .light-lab .ll-ring-label { font-size: 7px; fill: var(--muted); font-family: var(--font); }
  .light-lab .ll-knob { position: absolute; left: 50%; top: 50%; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #fff3c4, #f2b632 55%, #c98a10); border: 2px solid #7a5a08; box-shadow: 0 0 0 4px rgba(242, 182, 50, 0.25); pointer-events: none; }
  .light-lab .ll-sliders { display: flex; flex-direction: column; gap: 6px; }
  .light-lab .ll-row { display: grid; grid-template-columns: 44px minmax(0, 1fr) 64px; align-items: center; gap: 8px; font-size: 14px; }
  .light-lab .ll-name { color: var(--muted); }
  .light-lab .ll-slider { width: 100%; margin: 0; accent-color: var(--accent); }
  .light-lab .ll-value { font-family: var(--mono); font-size: 13px; text-align: right; white-space: nowrap; }
  .light-lab .ll-readout { margin: 0; font-size: 14px; font-weight: 600; }
  @media (max-width: 720px) {
    .light-lab .ll-body { grid-template-columns: minmax(0, 1fr); }
  }
  @media print {
    .light-lab .ll-body { grid-template-columns: minmax(0, 1fr) 248px; }
    .light-lab .ll-view, .light-lab .ll-knob, .light-lab .ll-ring-ray, .light-lab .ll-ring-track { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  }
`;

function mount(container, config, ctx) {
  widgetStyle('light-lab', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const init = (config && config.initial) || {};
  const state = {};
  for (const c of CONTROLS) state[c.key] = tidy(c.key, initialValue(init, c.key));
  // 上一次画出来的三个亮度。挂载时同步画一帧，所以 getState() 一开始就有值
  const lumas = { subjectLuma: 0, shadowLuma: 0, backgroundLuma: 0 };

  const root = el('div', { class: 'light-lab', dataset: { role: 'light-lab' } });
  if (config && config.prompt) root.append(el('p', { class: 'll-prompt', text: config.prompt }));

  // ── 左：画布 ──
  const canvas = el('canvas', {
    class: 'll-view',
    width: VIEW_W,
    height: VIEW_H,
    role: 'img',
    'aria-label': '静物受光示意图：桌上的一个球和一个圆柱',
    dataset: { role: 'light-view' },
  });
  const g = canvas.getContext && canvas.getContext('2d');
  const image = g ? g.createImageData(VIEW_W, VIEW_H) : null;
  const stage = el('div', { class: 'll-stage' }, canvas, el('span', { class: 'll-tag' }, '示意图'));

  // ── 右：罗盘环 ──
  const ring = el('div', {
    class: 'll-ring',
    tabindex: '0',
    role: 'slider',
    'aria-label': '光位方位角',
    'aria-valuemin': '0',
    'aria-valuemax': '360',
    'aria-orientation': 'horizontal',
    dataset: { role: 'light-ring' },
    html: RING_SVG,
  });
  const knob = el('span', { class: 'll-knob', dataset: { role: 'light-knob' } });
  ring.append(knob);
  const ray = ring.querySelector('.ll-ring-ray');

  // ── 右：六个滑杆 ──
  const sliders = {};
  const values = {};
  const rows = CONTROLS.map((c) => {
    const slider = el('input', {
      class: 'll-slider',
      type: 'range',
      min: String(c.min),
      max: String(c.max),
      step: String(c.step),
      'aria-label': SLIDER_HINT[c.key],
      dataset: { role: 'light-slider', key: c.key },
    });
    const value = el('span', { class: 'll-value', dataset: { role: `light-value-${c.key}` } });
    sliders[c.key] = slider;
    values[c.key] = value;
    on(slider, 'input', () => setControl(c.key, Number(slider.value)));
    return el('div', { class: 'll-row' }, el('span', { class: 'll-name', text: c.label }), slider, value);
  });
  const readout = el('p', { class: 'll-readout', dataset: { role: 'light-readout' }, 'aria-live': 'polite' });

  const compass = el('div', { class: 'll-ring-wrap' }, el('span', { class: 'll-ring-note', text: '被摄体' }), ring, el('span', { class: 'll-ring-note', text: '相机' }));
  const panel = el('div', { class: 'll-panel' }, compass, el('div', { class: 'll-sliders' }, rows), readout);
  root.append(el('div', { class: 'll-body' }, stage, panel));
  container.replaceChildren(root);

  // ── 画面：一帧最多画一次 ──
  let destroyed = false;
  let raf = 0;
  let pending = false;
  function paint() {
    if (!image) return;
    const out = renderScene(image.data, { azimuth: state.azimuth, elevation: state.elevation, power: state.power, warmth: state.warmth, fill: state.fill, softness: softnessOf(state.size) });
    lumas.subjectLuma = out.subjectLuma;
    lumas.shadowLuma = out.shadowLuma;
    lumas.backgroundLuma = out.backgroundLuma;
    g.putImageData(image, 0, 0);
  }
  /** 下一个动画帧画一次；期间再来多少次输入都并进这一帧。 */
  function schedule() {
    if (destroyed) return;
    pending = true;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function frame() {
    raf = 0;
    if (destroyed || !pending) return;
    pending = false;
    paint();
    refreshGoals();
  }
  /** 有没画的帧就现在画，任务灯也按新的亮度重判一遍。getState() 之前调用，保证读到的是最新的。 */
  function flush() {
    pending = false;
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    if (destroyed) return;
    paint();
    refreshGoals();
  }
  function refreshGoals() {
    if (goals) goals.refresh();
  }

  function readState() {
    return {
      azimuth: state.azimuth,
      elevation: state.elevation,
      size: state.size,
      power: state.power,
      warmth: state.warmth,
      fill: state.fill,
      softness: round3(softnessOf(state.size)),
      position: positionOf(state.azimuth),
      subjectLuma: lumas.subjectLuma,
      shadowLuma: lumas.shadowLuma,
      backgroundLuma: lumas.backgroundLuma,
    };
  }

  /** 界面上跟着值走的部分：滑杆的位置、旁边的数、环上的灯和连线、读数。 */
  function syncView() {
    for (const c of CONTROLS) {
      sliders[c.key].value = String(state[c.key]);
      values[c.key].textContent = format(c.key, state[c.key]);
    }
    // 环是俯视图：上方是被摄体（灯在那儿是逆光 180°），下方是相机（顺光 0°），右是右侧光 90°
    const a = (state.azimuth * Math.PI) / 180;
    const x = 50 + RING_R * Math.sin(a);
    const y = 50 + RING_R * Math.cos(a);
    knob.style.left = `${x}%`;
    knob.style.top = `${y}%`;
    knob.dataset.azimuth = String(state.azimuth);
    ray.setAttribute('x1', x.toFixed(2));
    ray.setAttribute('y1', y.toFixed(2));
    const pos = positionOf(state.azimuth);
    const posLabel = POSITION_LABEL[pos];
    ring.setAttribute('aria-valuenow', String(state.azimuth));
    ring.setAttribute('aria-valuetext', `${posLabel}，${state.azimuth}°`);
    const hardLabel = HARDNESS_LABEL[hardnessOf(softnessOf(state.size))];
    readout.textContent = `光位：${posLabel}　软硬：${hardLabel}`;
    readout.dataset.position = pos;
    readout.dataset.hardness = hardnessOf(softnessOf(state.size));
  }

  function setControl(key, value) {
    const v = tidy(key, Number(value));
    if (!Number.isFinite(v) || v === state[key]) return;
    state[key] = v;
    syncView();
    // 不看亮度的任务灯现在就能判；看亮度的等画完在 frame() 里判
    if (goals && !goalsNeedLuma) goals.refresh();
    schedule();
  }

  // ── 罗盘环：拖环上的灯，或者点环上的任何位置，灯就转到那儿 ──
  let dragging = false;
  function azimuthFromPointer(e) {
    const rect = ring.getBoundingClientRect();
    if (!rect.width) return null;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    if (dx * dx + dy * dy < (rect.width * 0.03) * (rect.width * 0.03)) return null; // 正当中没有方向，不动
    const deg = (Math.atan2(dx, dy) * 180) / Math.PI; // 上方是被摄体（逆光），下方是相机（顺光），右是右侧光
    return ((Math.round(deg) % 360) + 360) % 360;
  }
  on(ring, 'pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true;
    ring.dataset.dragging = 'true';
    if (ring.setPointerCapture) ring.setPointerCapture(e.pointerId);
    const az = azimuthFromPointer(e);
    if (az !== null) setControl('azimuth', az);
  });
  on(ring, 'pointermove', (e) => {
    if (!dragging) return;
    const az = azimuthFromPointer(e);
    if (az !== null) setControl('azimuth', az);
  });
  const endDrag = () => {
    dragging = false;
    delete ring.dataset.dragging;
  };
  on(ring, 'pointerup', endDrag);
  on(ring, 'pointercancel', endDrag);
  on(ring, 'lostpointercapture', endDrag);
  // 键盘：方向键一次 5°，翻页键一次 15°。绕过 0° 接着转
  on(ring, 'keydown', (e) => {
    const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -15, PageUp: 15 }[e.key];
    if (!step) return;
    e.preventDefault();
    setControl('azimuth', ((state.azimuth + step) % 360 + 360) % 360);
  });

  // ── 任务灯 ──
  const goalsNeedLuma = usesLuma(config && config.goals);
  paint(); // 同步画出第一帧，读数和任务灯一挂上就有东西可读
  syncView();
  const goals = attachGoals(root, config, ctx, readState);

  return {
    destroy() {
      // 排了队的那一帧不要了；回调里有 destroyed 的判断，双保险
      destroyed = true;
      pending = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      ac.abort();
      container.replaceChildren();
    },
    getState() {
      flush();
      return readState();
    },
  };
}

register('light-lab', mount);

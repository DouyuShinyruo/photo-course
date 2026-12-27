// 局部实验室。【重做 R21，docs/STAGES-2-6.md 11.3】
// 在一张照片上放一块蒙版，只提亮或压暗蒙版里的部分：局部调整 = 蒙版 × 幅度。
//
// config: {
//   prompt: '……',                    可省略，放在最上面的一句话
//   src: 'scenes/street-noon.jpg',    底图：相对 assets/ 的路径，或者 'local:<id>'（本页导入的照片）
//   alt: '……',                        底图的说明
//   masks: [ { id, label, kind: 'radial' | 'linear', side?: 'above' | 'below' } ],
//                                     至少一个。kind 是 'linear' 时，side 写分界线以上（'above'，默认）还是以下（'below'）受作用；
//                                     没给 masks 时只有一个默认的径向蒙版
//   regions: { subject: [x, y, w, h], sky: [x, y, w, h] },
//                                     可省略。归一化矩形（原点在左上角），读数用；没给的区域显示“—”
//   initial: { mask, x, y, rx, ry, feather, amount },
//                                     可省略：mask 默认第一个蒙版，x、y 默认 0.5，rx、ry 默认 0.25，feather 默认 0.5，amount 默认 0
//   goals: [...]                      任务灯（goals.js）
// }
// 行为：
//   图加载后缩到长边 320 像素以内，读出像素。蒙版或幅度一变，就给每个像素算权重，
//   三个通道同乘 2^(amount × weight)（只改明暗，不改颜色），封在 0 到 255，写回可见画布。
//   拖动和滑杆都先用 requestAnimationFrame 合帧，一个动画帧最多重画一次。
//   径向蒙版是椭圆：拖椭圆里面移动（x、y），拖右边的小手柄改半径（rx、ry 按 initial 的宽高比一起变），椭圆始终整只在图里。
//   线性蒙版是一条横线：拖线移动（y），拖线两端的点改羽化（feather）。
//   键盘：Tab 到椭圆（横线）上用方向键移动，到小手柄上用方向键改半径（羽化）；按住 Shift 一步迈大些。
//   只有一个蒙版时不显示切换按钮。“按住看原图”按住时显示原图，并藏起蒙版轮廓。
//   图加载不到（没有 src、加载出错、跨源的图读不出像素）显示占位框，滑杆、蒙版和读数照常。
// getState() → {
//   mask: 当前蒙版的 id, x, y, rx, ry, feather（0 到 1）, amount,    数字都保留 4 位小数
//   insideLuma, outsideLuma, subjectLuma, skyLuma,                    处理后像素的平均亮度，0 到 1；图没加载出来时是 null
// }
//   insideLuma 是权重不小于 0.5 的像素（算作蒙版里）的平均亮度，outsideLuma 是其余像素的；
//   subjectLuma、skyLuma 是 regions.subject、regions.sky 两块的平均亮度，regions 里没给的是 null。
//   线性蒙版只有 y 和 feather 起作用；x、rx、ry 留着，切回径向蒙版时还在原处。

import { el } from '../core/dom.js';
import { meanLuma } from '../sim/histogram.js';
import { attachGoals } from './goals.js';
import { srcFor } from './local-images.js';
import { linearWeight, radialWeight } from './local-lab/mask.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const LONG = 480; // 处理用的长边像素数：每帧都要逐像素算，图不能大（480 是显示宽度的八成左右，再大就看不出差别）
const MIN_R = 0.05; // 椭圆半径的下限
const MAX_R = 0.5; // 椭圆半径的上限：再大就放不进图里
const GRIP_PX = 14; // 小手柄的命中半径（像素）
const LINE_PX = 10; // 分界线的命中半宽（像素）
const KEY_STEP = 0.02; // 方向键一步挪多少
const KEY_FEATHER = 0.05; // 方向键一步改多少羽化
const GRIP_XS = [0.05, 0.95]; // 线性蒙版两端的小手柄画在哪

const CSS = `
  .local-lab { display: flex; flex-direction: column; gap: 10px; }
  .local-lab .loc-prompt { font-weight: 600; margin: 0; }
  .local-lab .loc-masks { display: flex; flex-wrap: wrap; gap: 6px; }
  .local-lab .loc-mask { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 4px 12px; font-size: 13px; cursor: pointer; }
  .local-lab .loc-mask[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); font-weight: 600; }

  .local-lab .loc-stage { position: relative; width: 100%; aspect-ratio: 3 / 2; touch-action: none; user-select: none; -webkit-user-select: none; --tint: 0.1; }
  .local-lab .loc-stage[data-dragging="true"] { --tint: 0.34; }
  .local-lab .loc-canvas { display: block; width: 100%; height: 100%; border-radius: 8px; background: #ece7dc; touch-action: none; }
  .local-lab .loc-placeholder { position: absolute; inset: 0; box-sizing: border-box; border: 2px dashed var(--line); border-radius: 8px; padding: 42px 20px; color: var(--muted); text-align: center;
    background: repeating-linear-gradient(45deg, #fbfaf7, #fbfaf7 12px, #f5f3ee 12px, #f5f3ee 24px); }

  /* 蒙版轮廓：画在画布上面一层，自己不接指针事件，按下和拖动都由 .loc-stage 统一处理 */
  .local-lab .loc-layer { position: absolute; inset: 0; }
  .local-lab .loc-layer > * { pointer-events: none; }
  .local-lab .loc-stage[data-holding="true"] .loc-layer { visibility: hidden; }
  .local-lab .loc-stage:not([data-kind="radial"]) .loc-only-radial { display: none; }
  .local-lab .loc-stage:not([data-kind="linear"]) .loc-only-linear { display: none; }
  .local-lab .loc-stage [data-handle]:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }

  .local-lab .loc-band { position: absolute; box-sizing: border-box; border-radius: 50%; border: 1px dashed rgba(255, 255, 255, 0.7); box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.2);
    background: radial-gradient(closest-side, rgba(255, 48, 48, var(--tint)) 0, rgba(255, 48, 48, var(--tint)) var(--core, 66.7%), rgba(255, 48, 48, 0) 100%); }
  .local-lab .loc-shape { position: absolute; box-sizing: border-box; border-radius: 50%; border: 2px dashed #fff; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.4), inset 0 0 0 1px rgba(0, 0, 0, 0.4); cursor: move; }
  .local-lab .loc-grip { position: absolute; width: 14px; height: 14px; margin: -7px 0 0 -7px; box-sizing: border-box; border-radius: 50%; background: #fff; border: 2px solid var(--ink); }

  .local-lab .loc-tint { position: absolute; left: 0; right: 0; }
  .local-lab .loc-edge { position: absolute; left: 0; right: 0; height: 0; border-top: 1px dashed rgba(255, 255, 255, 0.8); box-shadow: 0 1px 0 rgba(0, 0, 0, 0.25); }
  .local-lab .loc-line { position: absolute; left: 0; right: 0; height: 20px; margin-top: -10px; cursor: ns-resize; }
  .local-lab .loc-line::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; height: 2px; margin-top: -1px; background: #fff; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.4); }

  .local-lab .loc-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
  .local-lab .loc-slider-wrap { display: flex; align-items: center; gap: 8px; flex: 1 1 220px; min-width: 0; }
  .local-lab .loc-slider { flex: 1 1 auto; min-width: 0; }
  .local-lab .loc-value { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .local-lab .loc-hold { border: 1px solid var(--line); background: var(--paper); border-radius: 8px; padding: 5px 12px; font-size: 13px; cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; }
  .local-lab .loc-hold[data-held="true"] { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }

  .local-lab .loc-readout { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 4px 14px; margin: 0; font-size: 14px; }
  .local-lab .loc-stat { display: flex; justify-content: space-between; gap: 8px; padding: 3px 0; border-bottom: 1px dotted var(--line); }
  .local-lab .loc-stat dt { color: var(--muted); }
  .local-lab .loc-stat dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }

  @media print {
    .local-lab .loc-controls, .local-lab .loc-masks { display: none; }
    .local-lab .loc-stage { touch-action: auto; }
  }
`;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round4 = (v) => Math.round(v * 1e4) / 1e4;
const round2 = (v) => Math.round(v * 100) / 100;
const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const isRect = (r) => Array.isArray(r) && r.length === 4 && r.every((v) => typeof v === 'number' && Number.isFinite(v)) && r[2] > 0 && r[3] > 0;
/** 到椭圆中心的距离，以椭圆半径为单位：1 就在椭圆边上。 */
const elliptic = (px, py, cx, cy, rx, ry) => Math.hypot((px - cx) / rx, (py - cy) / ry);

const fmtAmount = (v) => `${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(2)} 挡`;
const fmtLuma = (v) => (v === null ? '—' : v.toFixed(3));

/** 读 config.masks：不合法的条目丢掉，一个都不剩时给一个默认的径向蒙版，组件照样能用。 */
function readMasks(config) {
  const list = (Array.isArray(config.masks) ? config.masks : []).filter((m) => m && typeof m.id === 'string' && m.id);
  if (!list.length) return [{ id: 'mask', label: '蒙版', kind: 'radial', side: 'above' }];
  return list.map((m) => ({
    id: m.id,
    label: typeof m.label === 'string' && m.label ? m.label : m.id,
    kind: m.kind === 'linear' ? 'linear' : 'radial',
    side: m.side === 'below' ? 'below' : 'above',
  }));
}

function mount(container, config, ctx) {
  widgetStyle('local-lab', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const cfg = config && typeof config === 'object' ? config : {};
  const masks = readMasks(cfg);
  const regions = cfg.regions && typeof cfg.regions === 'object' ? cfg.regions : {};
  const init = cfg.initial && typeof cfg.initial === 'object' ? cfg.initial : {};

  // ── 状态 ──
  let maskIndex = Math.max(0, masks.findIndex((m) => m.id === init.mask));
  let x = num(init.x, 0.5);
  let y = num(init.y, 0.5);
  let feather = clamp(num(init.feather, 0.5), 0, 1);
  let amount = clamp(round2(num(init.amount, 0)), -2, 2);
  let rx = MIN_R;
  let ry = MIN_R;
  const initRx = num(init.rx, 0.25) > 0 ? num(init.rx, 0.25) : 0.25;
  const initRy = num(init.ry, 0.25) > 0 ? num(init.ry, 0.25) : 0.25;
  const ratio = initRy / initRx;

  /** 改半径：rx、ry 一起变，保持 initial 给的宽高比；椭圆始终整只在图里，所以中心也跟着收。 */
  function setRadius(r) {
    rx = clamp(r, MIN_R, MAX_R);
    ry = rx * ratio;
    if (ry > MAX_R) {
      ry = MAX_R;
      rx = ry / ratio;
    } else if (ry < MIN_R) {
      ry = MIN_R;
      rx = ry / ratio;
    }
    x = clamp(x, rx, 1 - rx);
    y = clamp(y, ry, 1 - ry);
  }
  setRadius(initRx);

  // ── 界面 ──
  const root = el('div', { class: 'local-lab', dataset: { role: 'local-lab' } });
  if (typeof cfg.prompt === 'string' && cfg.prompt) root.append(el('p', { class: 'loc-prompt', text: cfg.prompt }));

  let maskBar = null;
  if (masks.length > 1) {
    // 只有一个蒙版时没有可切换的，不显示按钮
    maskBar = el('div', { class: 'loc-masks', role: 'group', 'aria-label': '蒙版' });
    masks.forEach((m, i) => {
      const b = el('button', { type: 'button', class: 'loc-mask', dataset: { role: 'local-mask', mask: m.id }, 'aria-pressed': 'false' }, m.label);
      on(b, 'click', () => {
        maskIndex = i;
        geoDirty = true;
        schedule();
      });
      maskBar.append(b);
    });
    root.append(maskBar);
  }

  const stage = el('div', { class: 'loc-stage', dataset: { role: 'local-stage' } });
  const layer = el('div', { class: 'loc-layer' });
  // 径向蒙版：外面一圈虚线是羽化带的外沿，里面一圈虚线是椭圆，右边的小手柄改半径
  const band = el('div', { class: 'loc-band loc-only-radial' });
  const shape = el('div', { class: 'loc-shape loc-only-radial', tabindex: 0, dataset: { handle: 'move' }, 'aria-label': '蒙版位置，方向键移动' });
  const sizeGrip = el('div', { class: 'loc-grip loc-only-radial', tabindex: 0, dataset: { handle: 'size' }, 'aria-label': '蒙版大小，方向键调整' });
  // 线性蒙版：实线是分界线，两条虚线是羽化带的两边，两端各两个小手柄改羽化
  const tint = el('div', { class: 'loc-tint loc-only-linear' });
  const edgeTop = el('div', { class: 'loc-edge loc-only-linear' });
  const edgeBottom = el('div', { class: 'loc-edge loc-only-linear' });
  const line = el('div', { class: 'loc-line loc-only-linear', tabindex: 0, dataset: { handle: 'move' }, 'aria-label': '分界线位置，上下方向键移动' });
  const featherGrips = [0, 1, 2, 3].map(() => el('div', { class: 'loc-grip loc-only-linear', tabindex: 0, dataset: { handle: 'feather' }, 'aria-label': '羽化，方向键调整' }));
  layer.append(band, shape, sizeGrip, tint, edgeTop, edgeBottom, line, ...featherGrips);
  stage.append(layer);

  const slider = el('input', {
    type: 'range',
    class: 'loc-slider',
    min: -2,
    max: 2,
    step: 0.05,
    value: amount,
    'aria-label': '幅度（挡）',
    dataset: { role: 'local-slider', key: 'amount' },
  });
  const valueLabel = el('span', { class: 'loc-value', 'aria-hidden': 'true' });
  const holdBtn = el('button', { type: 'button', class: 'loc-hold', dataset: { role: 'local-hold' } }, '按住看原图');
  root.append(stage, el('div', { class: 'loc-controls' }, el('label', { class: 'loc-slider-wrap' }, el('span', { text: '幅度' }), slider, valueLabel), holdBtn));

  const stat = (key, label) => {
    const dd = el('dd', { dataset: { key } }, '—');
    return { node: el('div', { class: 'loc-stat' }, el('dt', { text: label }), dd), dd };
  };
  const rInside = stat('inside', '蒙版里');
  const rOutside = stat('outside', '蒙版外');
  const rSubject = stat('subject', '主体');
  const rSky = stat('sky', '天空');
  root.append(el('dl', { class: 'loc-readout', dataset: { role: 'local-readout' } }, rInside.node, rOutside.node, rSubject.node, rSky.node));
  container.replaceChildren(root);

  // ── 图 ──
  const subjectRect = isRect(regions.subject) ? regions.subject : null;
  const skyRect = isRect(regions.sky) ? regions.sky : null;
  let dead = false;
  let raf = 0;
  let base = null; // 画布或占位框，垫在蒙版轮廓下面
  let source = null; // 原图的 ImageData（长边不超过 320 像素）
  let view = null; // 处理后的 ImageData，和 source 一样大
  let weights = null; // 每个像素的权重，0 到 1
  let g2d = null;
  let W = 0;
  let H = 0;
  let geoDirty = true;
  let holding = false;
  let drag = null;
  const luma = { inside: null, outside: null, subject: null, sky: null };
  let goalApi = null;

  function setBase(node) {
    if (base) base.remove();
    base = node;
    stage.insertBefore(node, layer);
  }

  function showPlaceholder() {
    source = view = weights = g2d = null;
    luma.inside = luma.outside = luma.subject = luma.sky = null;
    setBase(el('div', { class: 'loc-placeholder', dataset: { role: 'local-placeholder' } }, '图片暂缺：局部调整需要一张照片'));
    schedule();
  }

  function adopt(img) {
    if (!img.naturalWidth || !img.naturalHeight) return showPlaceholder();
    const k = Math.min(1, LONG / Math.max(img.naturalWidth, img.naturalHeight));
    W = Math.max(1, Math.round(img.naturalWidth * k));
    H = Math.max(1, Math.round(img.naturalHeight * k));
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const og = off.getContext('2d', { willReadFrequently: true });
    if (!og) return showPlaceholder();
    og.drawImage(img, 0, 0, W, H);
    let data;
    try {
      data = og.getImageData(0, 0, W, H);
    } catch {
      // 跨源又没放开 CORS 的图读不出像素：画得出也没法做局部调整，当缺图处理
      return showPlaceholder();
    }
    const canvas = el('canvas', {
      class: 'loc-canvas',
      width: W,
      height: H,
      'aria-label': typeof cfg.alt === 'string' && cfg.alt ? cfg.alt : '调整后的照片',
      dataset: { role: 'local-canvas' },
    });
    g2d = canvas.getContext('2d', { willReadFrequently: true });
    if (!g2d) return showPlaceholder();
    source = data;
    view = g2d.createImageData(W, H);
    weights = new Float32Array(W * H);
    // 画布的宽高比跟着图走，宽度撑满容器
    stage.style.aspectRatio = `${W} / ${H}`;
    setBase(canvas);
    geoDirty = true;
    schedule();
  }

  const url = srcFor(cfg.src, ctx);
  if (!url) showPlaceholder();
  else {
    const img = new Image();
    img.onload = () => {
      if (!dead) adopt(img);
    };
    img.onerror = () => {
      if (!dead) showPlaceholder();
    };
    img.src = url;
  }

  // ── 算 ──
  const current = () => masks[maskIndex];

  /** 每个像素的权重。像素中心落在哪，就用哪一点的权重。 */
  function computeWeights() {
    const m = current();
    if (m.kind === 'linear') {
      // 线性蒙版每一行的权重都一样
      for (let py = 0; py < H; py++) weights.fill(linearWeight((py + 0.5) / H, y, feather, m.side), py * W, (py + 1) * W);
      return;
    }
    let p = 0;
    for (let py = 0; py < H; py++) {
      const ny = (py + 0.5) / H;
      for (let px = 0; px < W; px++, p++) weights[p] = radialWeight((px + 0.5) / W, ny, x, y, rx, ry, feather);
    }
  }

  /** 按权重把幅度作用到每个像素上，顺便量出四个读数。 */
  function applyPixels() {
    // 2^(amount × 权重) 查表：权重先归到 256 级，每帧只算 256 次幂
    const lut = new Float32Array(256);
    for (let q = 0; q < 256; q++) lut[q] = Math.pow(2, amount * (q / 255));
    const src = source.data;
    const out = view.data;
    let inSum = 0;
    let inN = 0;
    let outSum = 0;
    let outN = 0;
    for (let p = 0, i = 0; p < weights.length; p++, i += 4) {
      const f = lut[(weights[p] * 255 + 0.5) | 0];
      // 写进 Uint8ClampedArray 时自动取整并封在 0 到 255
      out[i] = src[i] * f;
      out[i + 1] = src[i + 1] * f;
      out[i + 2] = src[i + 2] * f;
      out[i + 3] = src[i + 3];
      // 和 sim/histogram.js 同一个亮度公式（编码亮度，0 到 255）
      const l = Math.round(0.2126 * out[i] + 0.7152 * out[i + 1] + 0.0722 * out[i + 2]);
      if (weights[p] >= 0.5) {
        inSum += l;
        inN++;
      } else {
        outSum += l;
        outN++;
      }
    }
    luma.inside = inN ? inSum / inN / 255 : null;
    luma.outside = outN ? outSum / outN / 255 : null;
    luma.subject = subjectRect ? meanLuma(view.data, W, H, subjectRect) : null;
    luma.sky = skyRect ? meanLuma(view.data, W, H, skyRect) : null;
  }

  // ── 画 ──
  const place = (node, l, t, w, h) => {
    node.style.left = `${l * 100}%`;
    node.style.top = `${t * 100}%`;
    node.style.width = `${w * 100}%`;
    node.style.height = `${h * 100}%`;
  };
  const dot = (node, gx, gy) => {
    node.style.left = `${gx * 100}%`;
    node.style.top = `${gy * 100}%`;
  };

  /** 把蒙版轮廓摆到当前的位置上。位置都用相对画布的百分比，画布变大变小都对得上。 */
  function layoutOverlay() {
    const m = current();
    stage.dataset.kind = m.kind;
    if (m.kind === 'linear') {
      const half = feather / 2;
      // 色块从受作用的那一侧的图边铺到羽化带的外沿，里面是受作用的一侧
      const above = m.side === 'above';
      const h = above ? y + half : 1 - y + half;
      place(tint, 0, above ? 0 : y - half, 1, h);
      if (h > 0) {
        const a = above ? (y - half) / h : 0;
        const b = above ? 1 : feather / h;
        const full = 'rgba(255, 48, 48, var(--tint))';
        const none = 'rgba(255, 48, 48, 0)';
        tint.style.background = `linear-gradient(to bottom, ${above ? full : none} ${a * 100}%, ${above ? none : full} ${b * 100}%)`;
      } else tint.style.background = 'none';
      const showEdges = feather > 0.005;
      edgeTop.hidden = !showEdges;
      edgeBottom.hidden = !showEdges;
      edgeTop.style.top = `${(y - half) * 100}%`;
      edgeBottom.style.top = `${(y + half) * 100}%`;
      line.style.top = `${y * 100}%`;
      dot(featherGrips[0], GRIP_XS[0], y - half);
      dot(featherGrips[1], GRIP_XS[1], y - half);
      dot(featherGrips[2], GRIP_XS[0], y + half);
      dot(featherGrips[3], GRIP_XS[1], y + half);
      return;
    }
    const k = 1 + feather;
    place(band, x - rx * k, y - ry * k, rx * 2 * k, ry * 2 * k);
    band.style.setProperty('--core', `${(100 / k).toFixed(3)}%`);
    place(shape, x - rx, y - ry, rx * 2, ry * 2);
    dot(sizeGrip, x + rx, y);
  }

  function render() {
    if (source) {
      if (geoDirty) {
        computeWeights();
        geoDirty = false;
      }
      applyPixels();
      g2d.putImageData(holding ? source : view, 0, 0);
    }
    layoutOverlay();
    const text = fmtAmount(amount);
    valueLabel.textContent = text;
    slider.setAttribute('aria-valuetext', text);
    if (maskBar) [...maskBar.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === maskIndex)));
    rInside.dd.textContent = fmtLuma(luma.inside);
    rOutside.dd.textContent = fmtLuma(luma.outside);
    rSubject.dd.textContent = fmtLuma(luma.subject);
    rSky.dd.textContent = fmtLuma(luma.sky);
    if (goalApi) goalApi.refresh();
  }

  /** 合帧：这一帧里改了多少次都只在下一个动画帧画一次。 */
  function schedule() {
    if (raf || dead) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      render();
    });
  }
  /** 有画面等着画时现在就画，读状态的人拿到的一定是最新的。 */
  function flush() {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    render();
  }

  // ── 拖 ──
  /** 指针事件换成相对画布的归一化坐标，顺带带上画布的像素尺寸（命中范围按像素算）。 */
  function pointOf(e) {
    const r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, w: r.width, h: r.height };
  }

  /** 按下的地方抓的是哪个手柄。小手柄优先，因为它最小。 */
  function hitTest(p) {
    const m = current();
    const near = (gx, gy) => Math.hypot((p.x - gx) * p.w, (p.y - gy) * p.h) <= GRIP_PX;
    if (m.kind === 'linear') {
      const half = feather / 2;
      if (GRIP_XS.some((gx) => near(gx, y - half) || near(gx, y + half))) return 'feather';
      return Math.abs((p.y - y) * p.h) <= LINE_PX ? 'move' : null;
    }
    if (near(x + rx, y)) return 'size';
    // 椭圆里和羽化带里都算抓住椭圆
    return elliptic(p.x, p.y, x, y, rx, ry) <= 1 + feather ? 'move' : null;
  }

  on(stage, 'pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = pointOf(e);
    const handle = hitTest(p);
    if (!handle) return;
    drag = { handle, ox: p.x - x, oy: p.y - y, rx0: rx, ry0: ry };
    stage.dataset.dragging = 'true';
    // 抓住指针，拖出画布也照样收到移动和松开
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // 合成的事件没有真的指针，抓不住也不要紧：松开的事件在 window 上也听着
    }
    e.preventDefault();
  });
  on(stage, 'pointermove', (e) => {
    if (!drag) return;
    const p = pointOf(e);
    if (drag.handle === 'move') {
      if (current().kind === 'linear') y = clamp(p.y - drag.oy, 0, 1);
      else {
        x = clamp(p.x - drag.ox, rx, 1 - rx);
        y = clamp(p.y - drag.oy, ry, 1 - ry);
      }
    } else if (drag.handle === 'size') {
      // 指针到中心的距离（以按下时的半径为单位）就是缩放的比例
      setRadius(drag.rx0 * elliptic(p.x, p.y, x, y, drag.rx0, drag.ry0));
    } else {
      feather = clamp(2 * Math.abs(p.y - y), 0, 1);
    }
    geoDirty = true;
    schedule();
  });
  function endDrag() {
    if (!drag) return;
    drag = null;
    delete stage.dataset.dragging;
    schedule();
  }
  on(stage, 'pointerup', endDrag);
  on(stage, 'pointercancel', endDrag);
  on(stage, 'contextmenu', (e) => e.preventDefault());

  // ── 键盘 ──
  on(stage, 'keydown', (e) => {
    const target = e.target instanceof Element ? e.target.closest('[data-handle]') : null;
    if (!target) return;
    const k = e.key;
    const step = e.shiftKey ? KEY_STEP * 5 : KEY_STEP;
    let used = true;
    if (target.dataset.handle === 'size') {
      if (k === 'ArrowRight' || k === 'ArrowUp') setRadius(rx + step);
      else if (k === 'ArrowLeft' || k === 'ArrowDown') setRadius(rx - step);
      else used = false;
    } else if (target.dataset.handle === 'feather') {
      if (k === 'ArrowUp' || k === 'ArrowRight') feather = clamp(feather + KEY_FEATHER, 0, 1);
      else if (k === 'ArrowDown' || k === 'ArrowLeft') feather = clamp(feather - KEY_FEATHER, 0, 1);
      else used = false;
    } else if (current().kind === 'linear') {
      if (k === 'ArrowUp') y = clamp(y - step, 0, 1);
      else if (k === 'ArrowDown') y = clamp(y + step, 0, 1);
      else used = false;
    } else if (k === 'ArrowLeft') x = clamp(x - step, rx, 1 - rx);
    else if (k === 'ArrowRight') x = clamp(x + step, rx, 1 - rx);
    else if (k === 'ArrowUp') y = clamp(y - step, ry, 1 - ry);
    else if (k === 'ArrowDown') y = clamp(y + step, ry, 1 - ry);
    else used = false;
    if (!used) return;
    // 方向键默认会滚动页面，这里已经拿来挪蒙版了
    e.preventDefault();
    geoDirty = true;
    schedule();
  });

  // ── 幅度和按住看原图 ──
  on(slider, 'input', () => {
    amount = clamp(round2(Number(slider.value)), -2, 2);
    schedule();
  });

  function setHold(v) {
    if (holding === v) return;
    holding = v;
    holdBtn.dataset.held = String(v);
    stage.dataset.holding = String(v);
    schedule();
  }
  on(holdBtn, 'pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setHold(true);
    e.preventDefault();
  });
  on(holdBtn, 'contextmenu', (e) => e.preventDefault());
  // 松开可能发生在按钮外面，所以在 window 上听
  on(window, 'pointerup', () => setHold(false));
  on(window, 'pointercancel', () => setHold(false));
  on(holdBtn, 'keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    // 按住不动会连发 keydown，只在第一次按下时算
    if (!e.repeat) setHold(true);
    e.preventDefault();
  });
  on(holdBtn, 'keyup', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    setHold(false);
    e.preventDefault();
  });
  // 焦点离开按钮、窗口失去焦点：键已经松不到了，当作松开
  on(holdBtn, 'blur', () => setHold(false));
  on(window, 'blur', () => {
    setHold(false);
    endDrag();
  });

  function getState() {
    flush();
    const r = (v) => (v === null ? null : round4(v));
    return {
      mask: current().id,
      x: round4(x),
      y: round4(y),
      rx: round4(rx),
      ry: round4(ry),
      feather: round4(feather),
      amount,
      insideLuma: r(luma.inside),
      outsideLuma: r(luma.outside),
      subjectLuma: r(luma.subject),
      skyLuma: r(luma.sky),
    };
  }

  goalApi = attachGoals(root, cfg, ctx, getState);
  render();

  return {
    destroy() {
      dead = true;
      ac.abort();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      container.replaceChildren();
    },
    getState,
  };
}

register('local-lab', mount);

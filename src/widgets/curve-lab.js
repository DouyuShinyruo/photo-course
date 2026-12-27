// 曲线实验室。【重做 R22，docs/STAGES-2-6.md 11.3】
//
// config: {
//   prompt: '拖动曲线上的点，或者点预设看影调怎么变',
//   src: 'scenes/street-noon.jpg',      // 底图：相对 assets/ 的路径，或者 'local:<id>'（本页导入的照片）。地址经 srcFor 解析
//   alt: '正午街头',
//   presets: [ { id: 'linear', label: '线性', points: [[0,0],[0.25,0.25],[0.5,0.5],[0.75,0.75],[1,1]] }, ... ],
//   initialPreset: 'linear',
//   goals: [...]                         // 任务灯（goals.js），可省略
// }
// points 为 [x, y] 归一化（0–1），按 x 排序，曲线过这些点。
// 行为：左侧图片应用曲线 LUT，图片下面是处理后的亮度直方图（curve-histogram，64 段，luminanceHistogram）和
//   高光、暗部溢出比例（exposureStats）；右侧曲线画布可拖动控制点；预设按钮一键套用；重置回到初始预设。
//   每次重画（曲线、图片、直方图、统计、读数、任务灯）都在同一个动画帧里做完：拖动和键盘用 requestAnimationFrame 合帧，
//   一个动画帧最多重画一次。
//   键盘：编辑器聚焦以后，左右方向键选控制点，上下方向键挪动选中的点（按住 Shift 一步迈大些）。
//   图加载不到（没有 src、加载出错、读不出像素）显示占位框：直方图空着，读数显示“—”，其余功能照常。
// getState() → {
//   preset, points,                       // preset 为 'custom' 表示手动拖过或用键盘挪过
//   meanLuma: 处理后像素的平均亮度（0 到 1）,
//   clippedHigh, clippedLow: 处理后的像素里 R、G、B 都 ≥ 250 / 都 ≤ 5 的占比,
//   contrast: 处理后亮度（0 到 1）的标准差,
//   baseClippedHigh, baseClippedLow: 底图（不套曲线）的溢出占比。线性曲线的 LUT 是恒等的，
//                                    所以线性预设下 clippedHigh === baseClippedHigh、clippedLow === baseClippedLow（R-22-02）。
//   图没加载出来时这六个都是 null。
// }

import { el } from '../core/dom.js';
import { exposureStats, luminanceHistogram } from '../sim/histogram.js';
import { attachGoals } from './goals.js';
import { srcFor } from './local-images.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const IMG_W = 480;
const IMG_H = 320;
const ED_W = 260;
const ED_H = 260;
const PAD = 16;
const HIST_W = 320;
const HIST_H = 96;
const HIST_BINS = 64;
const KEY_STEP = 0.02; // 方向键一步挪多少
const ARROW_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

const CSS = `
  .curve-lab { display: flex; flex-direction: column; gap: 10px; }
  .curve-lab .cl-prompt { font-weight: 600; margin: 0; }
  .curve-lab .cl-main { display: flex; flex-wrap: wrap; gap: 14px; align-items: flex-start; }
  .curve-lab .cl-stage { flex: 1 1 280px; min-width: 0; max-width: 480px; }
  .curve-lab .cl-view { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px; background: #111; }
  .curve-lab .cl-editor { width: 260px; height: 260px; border: 1px solid var(--line); border-radius: 8px; background: #fff; touch-action: none; cursor: pointer; flex: 0 0 auto; }
  .curve-lab .cl-editor:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .curve-lab .cl-placeholder { border: 2px dashed var(--line); border-radius: 8px; padding: 42px 20px; color: var(--muted); text-align: center; flex: 1 1 300px; max-width: 480px;
    background: repeating-linear-gradient(45deg, #fbfaf7, #fbfaf7 12px, #f5f3ee 12px, #f5f3ee 24px); }
  .curve-lab .cl-hist-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin-top: 8px; }
  .curve-lab .cl-hist { display: block; flex: 1 1 200px; min-width: 0; max-width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); }
  .curve-lab .cl-clip { flex: 0 0 auto; display: flex; flex-direction: column; gap: 2px; font-size: 13px; color: var(--muted); white-space: nowrap; }
  .curve-lab .cl-clip [data-key] { font-family: var(--mono); font-weight: 600; color: var(--ink); }
  .curve-lab .cl-controls { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .curve-lab .cl-btn { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 4px 12px; font-size: 13px; }
  .curve-lab .cl-btn[data-current="true"] { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .curve-lab .cl-hint { font-size: 13px; color: var(--muted); margin: 0; }
  @media print {
    .curve-lab .cl-controls, .curve-lab .cl-hint { display: none; }
  }
`;

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
function round3(v) {
  return Math.round(v * 1000) / 1000;
}
function round4(v) {
  return Math.round(v * 10000) / 10000;
}
function clonePoints(points) {
  return points.map((p) => [Number(p[0]), Number(p[1])]).sort((a, b) => a[0] - b[0]);
}

/** 占比写成百分数：满了或空了不带小数，很小的留两位。 */
function pct(v) {
  const p = v * 100;
  return `${p >= 10 ? p.toFixed(0) : p >= 1 ? p.toFixed(1) : p.toFixed(2)}%`;
}

/** 亮度（0 到 1）的标准差。亮度的算法和 sim/histogram.js 一样。 */
function lumaStdDev(data) {
  const n = data.length / 4;
  let sum = 0;
  let sum2 = 0;
  for (let i = 0; i < data.length; i += 4) {
    const l = Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    sum += l;
    sum2 += l * l;
  }
  const mean = sum / n;
  return Math.sqrt(Math.max(0, sum2 / n - mean * mean));
}

/** 过控制点的平滑曲线（Catmull-Rom 斜率），生成 256 项 LUT。 */
function buildLut(points) {
  const pts = points.slice().sort((a, b) => a[0] - b[0]);
  const n = pts.length;
  const slopes = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0] || 1e-6;
    slopes.push((pts[i + 1][1] - pts[i][1]) / dx);
  }
  const m = new Array(n).fill(0);
  if (n >= 2) {
    m[0] = slopes[0];
    m[n - 1] = slopes[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = (slopes[i - 1] + slopes[i]) / 2;
  }
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    const x = v / 255;
    if (n === 0) {
      lut[v] = v;
      continue;
    }
    if (x <= pts[0][0]) {
      lut[v] = clamp(Math.round(pts[0][1] * 255), 0, 255);
      continue;
    }
    if (x >= pts[n - 1][0]) {
      lut[v] = clamp(Math.round(pts[n - 1][1] * 255), 0, 255);
      continue;
    }
    let i = 0;
    while (i < n - 2 && x > pts[i + 1][0]) i++;
    const x0 = pts[i][0];
    const x1 = pts[i + 1][0];
    const dx = x1 - x0 || 1e-6;
    const t = (x - x0) / dx;
    const y0 = pts[i][1];
    const y1 = pts[i + 1][1];
    const h00 = 2 * t * t * t - 3 * t * t + 1;
    const h10 = t * t * t - 2 * t * t + t;
    const h01 = -2 * t * t * t + 3 * t * t;
    const h11 = t * t * t - t * t;
    const y = h00 * y0 + h10 * dx * m[i] + h01 * y1 + h11 * dx * m[i + 1];
    lut[v] = clamp(Math.round(y * 255), 0, 255);
  }
  return lut;
}

function mount(container, config, ctx) {
  widgetStyle('curve-lab', CSS);
  const ac = new AbortController();
  const on = (node, type, fn, opts) => node.addEventListener(type, fn, { signal: ac.signal, ...opts });
  const presets = (Array.isArray(config.presets) ? config.presets : [])
    .filter((p) => p && typeof p.id === 'string' && Array.isArray(p.points))
    .map((p) => ({ ...p, points: clonePoints(p.points) }));
  const initial = presets.find((p) => p.id === config.initialPreset) || presets[0] || null;

  let points = initial ? clonePoints(initial.points) : [[0, 0], [0.5, 0.5], [1, 1]];
  let preset = initial ? initial.id : 'custom';
  let dragIndex = -1; // 正在拖的点
  let selected = -1; // 选中的点：键盘挪的就是它
  let raf = 0;
  let dead = false;
  let basePixels = null;
  let baseClipped = null; // { high, low }：底图的溢出占比
  let stats = null; // { mean, high, low, contrast }：处理后的
  let hist = null; // 处理后的亮度直方图，64 段
  let outImage = null; // 处理后的像素，重复用一块，拖动时不用每帧新申请
  let goalApi = null;

  const root = el('div', { class: 'curve-lab', dataset: { role: 'curve-lab' } });
  if (config.prompt) root.append(el('p', { class: 'cl-prompt', text: config.prompt }));
  const stage = el('div', { class: 'cl-stage' });
  const view = el('canvas', {
    class: 'cl-view',
    width: IMG_W,
    height: IMG_H,
    role: 'img',
    'aria-label': typeof config.alt === 'string' && config.alt ? config.alt : '调整后的照片',
    dataset: { role: 'curve-view' },
  });
  // 图（或者占位框）和它下面的直方图、溢出读数放在一起，缺图时直方图和读数照样在
  const media = el('div', {}, view);
  const histCanvas = el('canvas', { class: 'cl-hist', width: HIST_W, height: HIST_H, dataset: { role: 'curve-histogram' } });
  const clipHigh = el('span', { dataset: { key: 'clippedHigh' } });
  const clipLow = el('span', { dataset: { key: 'clippedLow' } });
  const readout = el(
    'div',
    { class: 'cl-clip', dataset: { role: 'curve-readout' } },
    el('span', {}, '高光溢出 ', clipHigh),
    el('span', {}, '暗部溢出 ', clipLow),
  );
  stage.append(media, el('div', { class: 'cl-hist-row' }, histCanvas, readout));
  const editor = el('canvas', {
    class: 'cl-editor',
    width: ED_W,
    height: ED_H,
    tabindex: 0,
    'aria-label': '曲线：左右方向键选控制点，上下方向键挪动',
    dataset: { role: 'curve-editor' },
  });
  const main = el('div', { class: 'cl-main' }, stage, editor);
  const controls = el('div', { class: 'cl-controls' });
  const presetBtns = presets.map((p) => {
    const b = el('button', { type: 'button', class: 'cl-btn', dataset: { role: 'curve-preset', preset: p.id } }, p.label || p.id);
    on(b, 'click', () => {
      points = clonePoints(p.points);
      preset = p.id;
      render();
    });
    return b;
  });
  const resetBtn = el('button', { type: 'button', class: 'cl-btn', dataset: { role: 'curve-reset' } }, '重置');
  on(resetBtn, 'click', () => {
    if (initial) {
      points = clonePoints(initial.points);
      preset = initial.id;
    } else {
      points = [[0, 0], [0.5, 0.5], [1, 1]];
      preset = 'custom';
    }
    render();
  });
  controls.append(...presetBtns, resetBtn);
  const hint = el('p', { class: 'cl-hint' }, '拖动曲线上的控制点：往上抬画面变亮，往下压变暗。键盘：左右方向键选点，上下方向键挪动。');
  root.append(main, controls, hint);
  container.replaceChildren(root);

  // 画曲线编辑器
  function drawEditor() {
    const g = editor.getContext('2d');
    g.clearRect(0, 0, ED_W, ED_H);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, ED_W, ED_H);
    const x0 = PAD;
    const y0 = PAD;
    const w = ED_W - PAD * 2;
    const h = ED_H - PAD * 2;
    g.strokeStyle = '#e6e2d9';
    g.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      g.beginPath();
      g.moveTo(x0 + (w * i) / 4, y0);
      g.lineTo(x0 + (w * i) / 4, y0 + h);
      g.stroke();
      g.beginPath();
      g.moveTo(x0, y0 + (h * i) / 4);
      g.lineTo(x0 + w, y0 + (h * i) / 4);
      g.stroke();
    }
    g.strokeStyle = '#c9c4b9';
    g.setLineDash([4, 4]);
    g.beginPath();
    g.moveTo(x0, y0 + h);
    g.lineTo(x0 + w, y0);
    g.stroke();
    g.setLineDash([]);
    // 曲线
    g.strokeStyle = '#2f6f8f';
    g.lineWidth = 2.5;
    g.beginPath();
    const lut = buildLut(points);
    for (let i = 0; i <= 200; i++) {
      const x = i / 200;
      // 用和 LUT 相同的插值逻辑（直接查 LUT 近似）
      const y = lut[Math.round(x * 255)] / 255;
      const px = x0 + x * w;
      const py = y0 + (1 - y) * h;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();
    // 控制点；选中的那个填实，键盘挪的时候看得出挪的是哪一个
    points.forEach(([x, y], i) => {
      const px = x0 + x * w;
      const py = y0 + (1 - y) * h;
      g.beginPath();
      g.arc(px, py, 6, 0, Math.PI * 2);
      g.fillStyle = i === selected ? '#2f6f8f' : '#fff';
      g.fill();
      g.strokeStyle = '#2f6f8f';
      g.lineWidth = 2.5;
      g.stroke();
    });
    // 轴标签
    g.fillStyle = '#66707a';
    g.font = '11px system-ui, sans-serif';
    g.fillText('暗', x0, ED_H - 3);
    g.fillText('亮', ED_W - 22, ED_H - 3);
    g.fillText('亮', 3, y0 + 10);
    g.fillText('暗', 3, y0 + h);
  }

  function drawHistogram() {
    const g = histCanvas.getContext('2d');
    const w = histCanvas.width;
    const h = histCanvas.height;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#e6e2d9';
    g.fillRect(0, h - 1, w, 1);
    if (hist) {
      const bw = w / hist.length;
      g.fillStyle = '#2f6f8f';
      for (let i = 0; i < hist.length; i++) {
        const bh = Math.round(hist[i] * (h - 6));
        g.fillRect(Math.floor(i * bw), h - 1 - bh, Math.max(1, Math.floor(bw) - 1), bh);
      }
    }
    // 高光溢出的门槛：三通道都到 250
    g.fillStyle = 'rgba(178, 58, 72, 0.7)';
    g.fillRect(Math.floor((w * 250) / 256), 0, 1, h);
  }

  /** 一次重画：曲线、图片、直方图、统计、读数、任务灯都在这一帧里更新。 */
  function render() {
    for (const b of presetBtns) {
      if (b.dataset.preset === preset) b.dataset.current = 'true';
      else delete b.dataset.current;
    }
    drawEditor();
    if (basePixels) {
      const g = view.getContext('2d');
      if (!outImage) outImage = g.createImageData(IMG_W, IMG_H);
      const lut = buildLut(points);
      const src = basePixels;
      const dst = outImage.data;
      for (let i = 0; i < dst.length; i += 4) {
        dst[i] = lut[src[i]];
        dst[i + 1] = lut[src[i + 1]];
        dst[i + 2] = lut[src[i + 2]];
        dst[i + 3] = 255;
      }
      g.putImageData(outImage, 0, 0);
      // 直方图和统计都从刚画上去的像素上算
      const s = exposureStats(dst, IMG_W, IMG_H);
      hist = luminanceHistogram(dst, IMG_W, IMG_H, HIST_BINS);
      stats = { mean: s.mean, high: s.clippedHigh, low: s.clippedLow, contrast: lumaStdDev(dst) };
    } else {
      hist = null;
      stats = null;
    }
    drawHistogram();
    clipHigh.textContent = stats ? pct(stats.high) : '—';
    clipLow.textContent = stats ? pct(stats.low) : '—';
    if (goalApi) goalApi.refresh();
  }

  /** 合帧：这一帧里拖了多少下都只在下一个动画帧画一次。 */
  function schedule() {
    if (raf || dead) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      render();
    });
  }
  /** 有画面等着画时现在就画，读状态的人拿到的统计一定是当前曲线的。 */
  function flush() {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    render();
  }

  function getState() {
    flush();
    return {
      preset,
      points: points.map((p) => [round3(p[0]), round3(p[1])]),
      meanLuma: stats ? round4(stats.mean) : null,
      clippedHigh: stats ? round4(stats.high) : null,
      clippedLow: stats ? round4(stats.low) : null,
      contrast: stats ? round4(stats.contrast) : null,
      baseClippedHigh: baseClipped ? round4(baseClipped.high) : null,
      baseClippedLow: baseClipped ? round4(baseClipped.low) : null,
    };
  }

  // 拖控制点
  function toCanvas(e) {
    const rect = editor.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * ED_W,
      y: ((e.clientY - rect.top) / rect.height) * ED_H,
    };
  }
  const plot = () => ({ x0: PAD, y0: PAD, w: ED_W - PAD * 2, h: ED_H - PAD * 2 });
  on(editor, 'pointerdown', (e) => {
    const p = toCanvas(e);
    const { x0, y0, w, h } = plot();
    let best = -1;
    let bestD = 16;
    points.forEach((pt, i) => {
      const px = x0 + pt[0] * w;
      const py = y0 + (1 - pt[1]) * h;
      const d = Math.hypot(px - p.x, py - p.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best >= 0) {
      dragIndex = best;
      if (selected !== best) {
        selected = best;
        schedule();
      }
      editor.setPointerCapture && editor.setPointerCapture(e.pointerId);
    }
  });
  on(editor, 'pointermove', (e) => {
    if (dragIndex < 0) return;
    const p = toCanvas(e);
    const { x0, y0, w, h } = plot();
    const nx = clamp((p.x - x0) / w, 0, 1);
    const ny = clamp(1 - (p.y - y0) / h, 0, 1);
    const i = dragIndex;
    if (i === 0) points[i] = [0, ny];
    else if (i === points.length - 1) points[i] = [1, ny];
    else {
      const lo = points[i - 1][0] + 0.02;
      const hi = points[i + 1][0] - 0.02;
      points[i] = [clamp(nx, lo, hi), ny];
    }
    preset = 'custom';
    schedule();
  });
  on(editor, 'pointerup', () => {
    dragIndex = -1;
  });
  on(editor, 'pointercancel', () => {
    dragIndex = -1;
  });
  // 键盘：左右选点，上下挪
  on(editor, 'keydown', (e) => {
    if (!ARROW_KEYS.has(e.key)) return;
    e.preventDefault();
    if (selected < 0) selected = Math.floor(points.length / 2);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      selected = clamp(selected + (e.key === 'ArrowRight' ? 1 : -1), 0, points.length - 1);
    } else {
      const step = (e.shiftKey ? KEY_STEP * 5 : KEY_STEP) * (e.key === 'ArrowUp' ? 1 : -1);
      points[selected] = [points[selected][0], clamp(round3(points[selected][1] + step), 0, 1)];
      preset = 'custom';
    }
    schedule();
  });

  function showPlaceholder() {
    media.replaceChildren(
      el('div', { class: 'cl-placeholder', dataset: { role: 'curve-placeholder' } }, '图片暂缺：曲线预览需要一张场景图'),
    );
  }

  // 加载底图：读到像素的同时把底图的溢出占比算好
  const src = srcFor(config.src, ctx);
  if (!src) {
    showPlaceholder();
  } else {
    const img = new Image();
    img.onload = () => {
      if (dead) return;
      try {
        const tmp = document.createElement('canvas');
        tmp.width = IMG_W;
        tmp.height = IMG_H;
        const tg = tmp.getContext('2d', { willReadFrequently: true });
        tg.drawImage(img, 0, 0, IMG_W, IMG_H);
        basePixels = tg.getImageData(0, 0, IMG_W, IMG_H).data;
        const base = exposureStats(basePixels, IMG_W, IMG_H);
        baseClipped = { high: base.clippedHigh, low: base.clippedLow };
      } catch {
        // 跨源的图读不出像素：和加载失败一样处理
        basePixels = null;
        baseClipped = null;
        showPlaceholder();
      }
      schedule();
    };
    img.onerror = () => {
      if (!dead) showPlaceholder();
    };
    img.src = src;
  }

  goalApi = attachGoals(root, config, ctx, getState);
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

register('curve-lab', mount);

// 曲线实验室。【阶段 4 · 4.2】
//
// config: {
//   prompt: '拖动曲线上的点，或者点预设看影调怎么变',
//   src: 'scenes/street-noon.jpg', alt: '正午街头',
//   presets: [ { id: 'linear', label: '线性', points: [[0,0],[0.25,0.25],[0.5,0.5],[0.75,0.75],[1,1]] }, ... ],
//   initialPreset: 'linear'
// }
// points 为 [x, y] 归一化（0–1），按 x 排序，曲线过这些点。
// 行为：左侧图片应用曲线 LUT；右侧曲线画布可拖动控制点；预设按钮一键套用；重置回到初始预设。
// getState() → { preset, points }（preset 为 'custom' 表示手动拖过）

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const IMG_W = 480;
const IMG_H = 320;
const ED_W = 260;
const ED_H = 260;
const PAD = 16;

const CSS = `
  .curve-lab { display: flex; flex-direction: column; gap: 10px; }
  .curve-lab .cl-prompt { font-weight: 600; margin: 0; }
  .curve-lab .cl-main { display: flex; flex-wrap: wrap; gap: 14px; align-items: flex-start; }
  .curve-lab .cl-stage { flex: 1 1 280px; min-width: 0; max-width: 480px; }
  .curve-lab .cl-view { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px; background: #111; }
  .curve-lab .cl-editor { width: 260px; height: 260px; border: 1px solid var(--line); border-radius: 8px; background: #fff; touch-action: none; cursor: pointer; flex: 0 0 auto; }
  .curve-lab .cl-placeholder { border: 2px dashed var(--line); border-radius: 8px; padding: 42px 20px; color: var(--muted); text-align: center; flex: 1 1 300px; max-width: 480px;
    background: repeating-linear-gradient(45deg, #fbfaf7, #fbfaf7 12px, #f5f3ee 12px, #f5f3ee 24px); }
  .curve-lab .cl-controls { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .curve-lab .cl-btn { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 4px 12px; font-size: 13px; }
  .curve-lab .cl-btn[data-current="true"] { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .curve-lab .cl-hint { font-size: 13px; color: var(--muted); margin: 0; }
`;

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
function round3(v) {
  return Math.round(v * 1000) / 1000;
}
function clonePoints(points) {
  return points.map((p) => [Number(p[0]), Number(p[1])]).sort((a, b) => a[0] - b[0]);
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
  let dragIndex = -1;
  let destroyed = false;
  let basePixels = null;

  const root = el('div', { class: 'curve-lab', dataset: { role: 'curve-lab' } });
  if (config.prompt) root.append(el('p', { class: 'cl-prompt', text: config.prompt }));
  const stage = el('div', { class: 'cl-stage' });
  const view = el('canvas', { class: 'cl-view', width: IMG_W, height: IMG_H, dataset: { role: 'curve-view' } });
  stage.append(view);
  const editor = el('canvas', { class: 'cl-editor', width: ED_W, height: ED_H, dataset: { role: 'curve-editor' } });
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
  const hint = el('p', { class: 'cl-hint' }, '拖动曲线上的控制点：往上抬画面变亮，往下压变暗。');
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
    // 控制点
    for (const [x, y] of points) {
      const px = x0 + x * w;
      const py = y0 + (1 - y) * h;
      g.beginPath();
      g.arc(px, py, 6, 0, Math.PI * 2);
      g.fillStyle = '#fff';
      g.fill();
      g.strokeStyle = '#2f6f8f';
      g.lineWidth = 2.5;
      g.stroke();
    }
    // 轴标签
    g.fillStyle = '#66707a';
    g.font = '11px system-ui, sans-serif';
    g.fillText('暗', x0, ED_H - 3);
    g.fillText('亮', ED_W - 22, ED_H - 3);
    g.fillText('亮', 3, y0 + 10);
    g.fillText('暗', 3, y0 + h);
  }

  function drawImage() {
    if (!basePixels) return;
    const g = view.getContext('2d');
    const out = g.createImageData(IMG_W, IMG_H);
    const lut = buildLut(points);
    const src = basePixels;
    const dst = out.data;
    for (let i = 0; i < dst.length; i += 4) {
      dst[i] = lut[src[i]];
      dst[i + 1] = lut[src[i + 1]];
      dst[i + 2] = lut[src[i + 2]];
      dst[i + 3] = 255;
    }
    g.putImageData(out, 0, 0);
  }

  function render() {
    for (const b of presetBtns) {
      if (b.dataset.preset === preset) b.dataset.current = 'true';
      else delete b.dataset.current;
    }
    drawEditor();
    drawImage();
  }

  // 拖动控制点
  function toCanvas(e) {
    const rect = editor.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * ED_W,
      y: ((e.clientY - rect.top) / rect.height) * ED_H,
    };
  }
  on(editor, 'pointerdown', (e) => {
    const p = toCanvas(e);
    const x0 = PAD;
    const y0 = PAD;
    const w = ED_W - PAD * 2;
    const h = ED_H - PAD * 2;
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
      editor.setPointerCapture && editor.setPointerCapture(e.pointerId);
    }
  });
  on(editor, 'pointermove', (e) => {
    if (dragIndex < 0) return;
    const p = toCanvas(e);
    const x0 = PAD;
    const y0 = PAD;
    const w = ED_W - PAD * 2;
    const h = ED_H - PAD * 2;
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
    render();
  });
  on(editor, 'pointerup', () => {
    dragIndex = -1;
  });
  on(editor, 'pointercancel', () => {
    dragIndex = -1;
  });

  function showPlaceholder() {
    stage.replaceChildren(el('div', { class: 'cl-placeholder', dataset: { role: 'curve-placeholder' } }, '图片暂缺：曲线预览需要一张场景图'));
  }

  // 加载底图
  const listed = !Array.isArray(ctx.manifest) || !ctx.manifest.length || ctx.manifest.some((e) => e && e.file === config.src);
  if (!listed || !config.src) {
    showPlaceholder();
  } else {
    const img = new Image();
    img.onload = () => {
      if (destroyed) return;
      const tmp = document.createElement('canvas');
      tmp.width = IMG_W;
      tmp.height = IMG_H;
      const tg = tmp.getContext('2d');
      tg.drawImage(img, 0, 0, IMG_W, IMG_H);
      basePixels = tg.getImageData(0, 0, IMG_W, IMG_H).data;
      drawImage();
    };
    img.onerror = () => {
      if (!destroyed) showPlaceholder();
    };
    img.src = ctx.assetUrl(config.src);
  }

  render();
  return {
    destroy() {
      destroyed = true;
      ac.abort();
      container.replaceChildren();
    },
    getState() {
      return { preset, points: points.map((p) => [round3(p[0]), round3(p[1])]) };
    },
  };
}

register('curve-lab', mount);

// 白平衡实验室。【阶段 3 · 3.4；重做 R22，docs/STAGES-2-6.md 11.3】
//
// config: {
//   prompt: '调一调白平衡设定，看画面偏暖还是偏冷',
//   src: 'scenes/night-street.jpg',    // 现场图，地址经 srcFor 解析（local-images.js）
//   alt: '夜晚街头的暖色灯光',
//   sceneKelvin: 3000,                 // 现场光的色温
//   initialWbKelvin: 5500,             // 初始白平衡设定（K）
//   presets: [ { id: 'tungsten', label: '白炽灯', kelvin: 3000 }, ... ]
//   goals: [...]                       // 任务灯（goals.js），可省略
// }
// 行为：滑轨 2500–10000 K（步长 100）或预设按钮改白平衡设定；画布按 “现场 RGB ÷ 设定 RGB” 的通道增益
//   模拟偏色，并保持整体亮度大致不变。图加载不到显示占位框，不报错，设定、偏色判定和任务灯照常工作。
//   滑轨的输入用 requestAnimationFrame 合帧，一个动画帧最多画一次；预设点一下画一次。每次重画后刷新任务面板。
//
// 方向约定（docs/STAGES-2-6.md D-40）：设定的 K 高于现场，画面偏暖；低于现场，画面偏冷。
//   理由：设定是在告诉相机“现场的光有多蓝”。K 越高，相机以为光越蓝，就补越多的暖色去抵消它以为的蓝。
//   设定比现场高，等于多补了暖色，照片就偏暖；设定比现场低，补的暖色不够，照片就偏冷。
//   画布的增益也是这个方向：现场 RGB ÷ 设定 RGB，设定偏高时红通道的增益比蓝通道大。
// cast 的判定：设定比现场高 300 K 以上（含 300 K）是 'warm'，低 300 K 以上（含 300 K）是 'cool'，相差不到 300 K 是 'neutral'。
//   比如晴天 5200 K 的现场设成闪光灯 5400 K（D-53），只差 200 K，算中性。
// getState() → { wbKelvin, sceneKelvin, preset, cast, absDiffK }
//   cast: 'warm' | 'neutral' | 'cool'
//   preset: 和当前 K 值相同的预设的 id，没有相同的时是 'manual'
//   absDiffK: 设定和现场色温之差的绝对值（K）

import { el } from '../core/dom.js';
import { attachGoals } from './goals.js';
import { srcFor } from './local-images.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const W = 480;
const H = 320;
const K_MIN = 2500;
const K_MAX = 10000;
// 偏色的界线：设定和现场相差不到这个数算中性（见文件头）
const CAST_K = 300;

const CSS = `
  .wb-lab { display: flex; flex-direction: column; gap: 10px; }
  .wb-lab .wb-prompt { font-weight: 600; margin: 0; }
  .wb-lab .wb-view { display: block; width: 100%; max-width: 480px; height: auto; border: 1px solid var(--line); border-radius: 8px; background: #111; }
  .wb-lab .wb-placeholder { border: 2px dashed var(--line); border-radius: 8px; padding: 52px 20px; color: var(--muted); text-align: center; max-width: 480px;
    background: repeating-linear-gradient(45deg, #fbfaf7, #fbfaf7 12px, #f5f3ee 12px, #f5f3ee 24px); }
  .wb-lab .wb-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; }
  .wb-lab .wb-value { font-family: var(--mono); font-weight: 700; font-size: 17px; min-width: 82px; }
  .wb-lab .wb-cast { font-size: 14px; font-weight: 600; }
  .wb-lab .wb-cast[data-cast="warm"] { color: var(--c-aperture); }
  .wb-lab .wb-cast[data-cast="cool"] { color: var(--c-shutter); }
  .wb-lab .wb-cast[data-cast="neutral"] { color: var(--c-ec); }
  .wb-lab .wb-range { width: 100%; flex: 0 0 auto; accent-color: var(--accent); }
  .wb-lab .wb-presets { display: flex; flex-wrap: wrap; gap: 5px; }
  .wb-lab .wb-btn { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 4px 12px; font-size: 13px; }
  .wb-lab .wb-btn[data-current="true"] { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .wb-lab .wb-note { margin: 0; color: var(--muted); font-size: 13px; }
`;

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/** 色温 K → 近似 sRGB（Tanner Helland 的经验公式）。 */
function kelvinToRgb(k) {
  const t = k / 100;
  let r;
  let g;
  let b;
  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * (t - 60) ** -0.1332047592;
    g = 288.1221695283 * (t - 60) ** -0.0755148492;
    b = 255;
  }
  return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)];
}

function mount(container, config, ctx) {
  widgetStyle('wb-lab', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const sceneKelvin = Number(config.sceneKelvin) || 5500;
  let wbKelvin = clamp(Math.round((Number(config.initialWbKelvin) || 5500) / 100) * 100, K_MIN, K_MAX);
  const presets = (Array.isArray(config.presets) ? config.presets : []).filter((p) => p && typeof p.id === 'string' && p.kelvin > 0);

  let goalApi = null;
  let raf = 0;
  let dead = false;

  const root = el('div', { class: 'wb-lab', dataset: { role: 'wb-lab' } });
  if (config.prompt) root.append(el('p', { class: 'wb-prompt', text: config.prompt }));
  const stage = el('div', { class: 'wb-stage' });
  const canvas = el('canvas', { class: 'wb-view', width: W, height: H, dataset: { role: 'wb-view' } });
  stage.append(canvas);
  const value = el('span', { class: 'wb-value', dataset: { role: 'wb-value' } });
  const cast = el('span', { class: 'wb-cast', dataset: { role: 'wb-cast' } });
  const range = el('input', { class: 'wb-range', type: 'range', min: String(K_MIN), max: String(K_MAX), step: '100', 'aria-label': '白平衡设定（K）', dataset: { role: 'wb-slider' } });
  const presetBox = el('div', { class: 'wb-presets' });
  const presetBtns = presets.map((p) => {
    const b = el('button', { type: 'button', class: 'wb-btn', dataset: { role: 'wb-preset', id: p.id } }, `${p.label} ${p.kelvin}K`);
    on(b, 'click', () => {
      wbKelvin = p.kelvin;
      render();
    });
    return b;
  });
  presetBox.append(...presetBtns);
  on(range, 'input', () => {
    wbKelvin = clamp(Math.round((Number(range.value) || 5500) / 100) * 100, K_MIN, K_MAX);
    schedule();
  });
  const note = el('p', { class: 'wb-note' }, `现场光约 ${sceneKelvin} K。白平衡设定比现场光高就偏暖，比现场光低就偏冷。`);
  root.append(stage, el('div', { class: 'wb-row' }, el('span', { class: 'wb-name' }, '白平衡'), value, cast), range, presetBox, note);
  container.replaceChildren(root);

  let srcImage = null;
  let basePixels = null;

  function currentPreset() {
    const p = presets.find((x) => x.kelvin === wbKelvin);
    return p ? p.id : 'manual';
  }
  /** 偏色三档。方向和界线的理由见文件头。 */
  function currentCast() {
    const delta = wbKelvin - sceneKelvin;
    if (delta >= CAST_K) return 'warm';
    if (delta <= -CAST_K) return 'cool';
    return 'neutral';
  }

  /** 把画布底图按增益着色。 */
  function draw() {
    if (!srcImage || !basePixels) return;
    const g = canvas.getContext('2d');
    const out = g.createImageData(W, H);
    const s = kelvinToRgb(sceneKelvin);
    const w = kelvinToRgb(wbKelvin);
    let gr = s[0] / Math.max(1, w[0]);
    let gg = s[1] / Math.max(1, w[1]);
    let gb = s[2] / Math.max(1, w[2]);
    // 保持整体亮度大致不变
    const luma = 0.2126 * gr + 0.7152 * gg + 0.0722 * gb || 1;
    gr /= luma;
    gg /= luma;
    gb /= luma;
    const dd = out.data;
    const dd2 = basePixels;
    for (let i = 0; i < dd.length; i += 4) {
      dd[i] = clamp(dd2[i] * gr, 0, 255);
      dd[i + 1] = clamp(dd2[i + 1] * gg, 0, 255);
      dd[i + 2] = clamp(dd2[i + 2] * gb, 0, 255);
      dd[i + 3] = 255;
    }
    g.putImageData(out, 0, 0);
  }

  function showPlaceholder() {
    stage.replaceChildren(el('div', { class: 'wb-placeholder', dataset: { role: 'wb-placeholder' } }, '图片暂缺：白平衡预览需要一张场景图'));
  }

  function render() {
    if (dead) return;
    // 预设点一下就画：排队等着的那一帧不用再画一次
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    value.textContent = `${wbKelvin} K`;
    const c = currentCast();
    cast.textContent = c === 'warm' ? '偏暖' : c === 'cool' ? '偏冷' : '接近中性';
    cast.dataset.cast = c;
    range.value = String(wbKelvin);
    for (const b of presetBtns) {
      if (b.dataset.id === currentPreset()) b.dataset.current = 'true';
      else delete b.dataset.current;
    }
    draw();
    if (goalApi) goalApi.refresh();
  }

  /** 合帧：这一帧里滑轨动了多少次都只在下一个动画帧画一次（画一遍要过 15 万个像素）。 */
  function schedule() {
    if (raf || dead) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      render();
    });
  }

  /** 有画面等着画时现在就画，读状态的人拿到的界面一定是最新的。 */
  function getState() {
    if (raf) render();
    return { wbKelvin, sceneKelvin, preset: currentPreset(), cast: currentCast(), absDiffK: Math.abs(wbKelvin - sceneKelvin) };
  }

  // 加载底图：地址都经 srcFor 解析（认得 'local:<id>'）。没有地址直接显示占位框；有地址就加载，失败再换占位框
  const url = srcFor(config.src, ctx);
  if (!url) {
    showPlaceholder();
  } else {
    const img = new Image();
    img.onload = () => {
      if (dead) return;
      const tmp = document.createElement('canvas');
      tmp.width = W;
      tmp.height = H;
      const tg = tmp.getContext('2d');
      tg.drawImage(img, 0, 0, W, H);
      basePixels = tg.getImageData(0, 0, W, H).data;
      srcImage = img;
      render();
    };
    img.onerror = () => {
      if (!dead) showPlaceholder();
    };
    img.src = url;
  }

  // 任务面板画在最下面。attachGoals 会按现在的状态先刷新一次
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

register('wb-lab', mount);

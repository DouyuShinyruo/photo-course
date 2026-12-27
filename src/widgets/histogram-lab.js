// 直方图实验室。【T14；重做 R22，docs/STAGES-2-6.md 11.3】
//
// config: {
//   sceneId: 'synth',                  // 'synth'（合成渐变场景）或 assets/scenes/ 里的真实场景 id，省略时是 'synth'
//   initialEcSteps: 0,                 // 曝光补偿，单位三分之一挡（−15 到 +15）
//   goals: [...]                       // 任务灯（goals.js），可省略
// }
//
// 行为：
//   画面（canvas）+ 亮度直方图（canvas）+ 高光警告闪烁开关 + 一条曝光滑轨（−5 到 +5 挡，1/3 挡一步）。
//   滑轨改的是曝光补偿：0 挡时按场景原始亮度曝光，+n 挡画面变亮、−n 挡画面变暗，三样一起更新。
//   滑轨的输入合帧：input 事件只记下有变化，下一个动画帧画一次（一个动画帧最多画一次）；加减按钮点一下画一次。
//   高光警告默认关着（不自动播放动画）；打开后，三通道都 ≥250 的像素以洋红色闪烁。闪烁只是换两张现成的图，不算一次重画。
//   场景加载失败时显示一行错误，其余照常。
//   每次重画后刷新任务面板（config.goals）。
// getState() → { sceneId, ecSteps, frame, stats, renders }
//     frame 是 render() 返回的 frame（lightStops / brightnessStops / noiseSigma / blurPx…），
//     stats 是 render() 返回的 stats（mean / p1 / p50 / p99 / clippedHigh / clippedLow），
//     renders 是画面重画了几次（场景加载后的第一次算 1；闪烁不算）。
//     还有排队没画的滑轨输入时，读状态会先把它画掉，所以 frame 和 stats 一定是当前曝光补偿的。

import { el } from '../core/dom.js';
import { drawToCanvas } from '../core/image-buffer.js';
import { formatThird } from '../sim/exposure.js';
import { createFrameEngine } from '../sim/frame.js';
import { attachGoals } from './goals.js';
import { loadScene } from './scene-loader.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const WIDTH = 480;
const HEIGHT = 320;
const EC_MIN = -15;
const EC_MAX = 15;
const BASE_APERTURE = 5.6;
const BASE_ISO = 100;

const CSS = `
  .histogram-lab { display: flex; flex-direction: column; gap: 12px; }
  .histogram-lab .hl-view { width: 100%; max-width: 480px; height: auto; border: 1px solid var(--line); border-radius: 8px; background: #111; display: block; }
  .histogram-lab .hl-hist { width: 100%; max-width: 480px; height: auto; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); display: block; }
  .histogram-lab .hl-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
  .histogram-lab .hl-ec-label { font-weight: 600; min-width: 120px; }
  .histogram-lab .hl-slider { flex: 1 1 220px; accent-color: var(--c-ec); }
  .histogram-lab .hl-btn { width: 34px; height: 34px; padding: 0; border: 1px solid var(--c-ec); border-radius: 8px; background: var(--paper); color: var(--c-ec); font-size: 18px; line-height: 1; }
  .histogram-lab .hl-switch { display: flex; align-items: center; gap: 6px; font-size: 15px; }
  .histogram-lab .hl-stats { color: var(--muted); font-size: 14px; margin: 0; }
  .histogram-lab .hl-error { color: var(--c-meter); margin: 0; }
  @media print {
    .histogram-lab .hl-controls { display: none; }
  }
`;

function clampEc(v) {
  return Math.min(EC_MAX, Math.max(EC_MIN, Math.round(Number(v) || 0)));
}

function mount(container, config, ctx) {
  widgetStyle('histogram-lab', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const sceneId = config.sceneId || 'synth';
  let ecSteps = clampEc(config.initialEcSteps || 0);
  let engine = null;
  let lastFrame = null;
  let lastStats = null;
  let lastView = null;
  let lastOverlay = null;
  let highlightOn = false;
  let blinkOn = false;
  let blinkTimer = null;
  let destroyed = false;
  let raf = 0;
  let renders = 0;
  let goalApi = null;

  const view = el('canvas', { class: 'hl-view', width: WIDTH, height: HEIGHT, dataset: { role: 'view' } });
  const hist = el('canvas', { class: 'hl-hist', width: WIDTH, height: 120, dataset: { role: 'hist' } });
  const ecLabel = el('span', { class: 'hl-ec-label c-ec', dataset: { role: 'ec-value' } });
  const slider = el('input', {
    class: 'hl-slider',
    type: 'range',
    min: String(EC_MIN),
    max: String(EC_MAX),
    step: '1',
    value: String(ecSteps),
    'aria-label': '曝光补偿（单位 1/3 挡）',
    dataset: { role: 'ec-slider' },
  });
  const minus = el('button', { class: 'hl-btn', type: 'button', 'aria-label': '减少 1/3 挡', dataset: { role: 'ec-minus' } }, '−');
  const plus = el('button', { class: 'hl-btn', type: 'button', 'aria-label': '增加 1/3 挡', dataset: { role: 'ec-plus' } }, '+');
  const toggle = el('input', { type: 'checkbox', dataset: { role: 'highlight-toggle' } });
  toggle.dataset.on = 'false';
  on(toggle, 'change', () => setHighlight(toggle.checked));
  const switchLabel = el('label', { class: 'hl-switch' }, toggle, '高光警告（闪烁）');
  const statsText = el('p', { class: 'hl-stats', dataset: { role: 'stats-text' } });
  const errorText = el('p', { class: 'hl-error', dataset: { role: 'error' }, hidden: true });
  const controls = el('div', { class: 'hl-controls' }, ecLabel, minus, slider, plus, switchLabel);
  const root = el('div', { class: 'histogram-lab', dataset: { role: 'histogram-lab' } }, view, controls, statsText, hist, errorText);
  container.replaceChildren(root);

  function updateLabel() {
    ecLabel.textContent = `曝光补偿 ${formatThird(ecSteps)} 挡`;
    slider.value = String(ecSteps);
  }

  function drawView() {
    if (!lastView) return;
    if (highlightOn && blinkOn && lastOverlay) drawToCanvas(view, lastOverlay);
    else drawToCanvas(view, lastView.data);
  }

  function drawHistogram() {
    const g = hist.getContext('2d');
    g.clearRect(0, 0, hist.width, hist.height);
    if (!lastView) return;
    const bins = lastView.hist;
    const bw = hist.width / bins.length;
    g.fillStyle = '#2f6f8f';
    for (let i = 0; i < bins.length; i++) {
      const h = bins[i] * (hist.height - 8);
      g.fillRect(i * bw, hist.height - h, Math.max(1, bw - 1), h);
    }
    g.fillStyle = 'rgba(178, 58, 72, 0.7)';
    g.fillRect(hist.width * (250 / 256), 0, 1, hist.height);
  }

  function renderFrame() {
    // 现在就画了：排队等着的那一帧不用再画，免得同一个曝光补偿画两遍
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (engine) {
      const baseShutter = (BASE_APERTURE * BASE_APERTURE) / 2 ** engineSceneEv100;
      const resolved = {
        aperture: BASE_APERTURE,
        shutter: baseShutter * 2 ** (ecSteps / 3),
        iso: BASE_ISO,
      };
      const out = engine.render({ resolved, support: 'steady', seed: 12345 });
      lastFrame = out.frame;
      lastStats = out.stats;
      lastView = out;
      // 预先做好高光警告的洋红色覆盖层，闪烁时只需切换两张图。
      const overlay = new Uint8ClampedArray(out.data.data);
      const mask = out.highlightMask;
      for (let i = 0; i < mask.length; i++) {
        if (mask[i]) {
          const p = i * 4;
          overlay[p] = 255;
          overlay[p + 1] = 0;
          overlay[p + 2] = 255;
        }
      }
      lastOverlay = { data: overlay, width: out.data.width, height: out.data.height };
      drawView();
      drawHistogram();
      statsText.textContent =
        `高光裁切 ${(out.stats.clippedHigh * 100).toFixed(1)}% · 暗部裁切 ${(out.stats.clippedLow * 100).toFixed(1)}% · 平均亮度 ${(out.stats.mean * 100).toFixed(0)}%`;
      renders += 1;
    }
    if (goalApi) goalApi.refresh();
  }

  /** 合帧：滑轨这一帧里动了多少次，都只在下一个动画帧画一次。 */
  function schedule() {
    if (raf || destroyed) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      renderFrame();
    });
  }
  /** 有画面等着画时现在就画，读状态的人拿到的一定是当前曝光补偿的画面。 */
  function flush() {
    if (!raf) return;
    renderFrame();
  }

  function setEc(next) {
    const n = clampEc(next);
    if (n === ecSteps) return;
    ecSteps = n;
    updateLabel();
    renderFrame();
  }

  function stopBlink() {
    if (blinkTimer !== null) {
      clearInterval(blinkTimer);
      blinkTimer = null;
    }
    blinkOn = false;
  }

  function setHighlight(onValue) {
    highlightOn = !!onValue;
    toggle.dataset.on = String(highlightOn);
    stopBlink();
    if (highlightOn && !destroyed) {
      // 用户打开开关后才开始闪，符合“没操作前不自动播放动画”。
      blinkOn = true;
      blinkTimer = setInterval(() => {
        blinkOn = !blinkOn;
        drawView();
      }, 450);
    }
    drawView();
  }

  // 滑轨：只记下有变化，画面留到下一个动画帧画；标签先更新，拖的时候跟手
  on(slider, 'input', () => {
    const next = clampEc(slider.value);
    if (next === ecSteps) return;
    ecSteps = next;
    updateLabel();
    schedule();
  });
  on(minus, 'click', () => setEc(ecSteps - 1));
  on(plus, 'click', () => setEc(ecSteps + 1));

  function getState() {
    flush();
    return {
      sceneId,
      ecSteps,
      frame: lastFrame,
      stats: lastStats,
      renders,
    };
  }

  let engineSceneEv100 = 0;
  updateLabel();
  goalApi = attachGoals(root, config, ctx, getState);

  loadScene(sceneId)
    .then(({ scene, assets }) => {
      if (destroyed) return;
      engineSceneEv100 = scene.ev100;
      engine = createFrameEngine(scene, assets, { width: WIDTH, height: HEIGHT });
      renderFrame();
    })
    .catch((err) => {
      if (destroyed) return;
      errorText.textContent = '场景加载失败：' + err.message;
      errorText.hidden = false;
    });

  return {
    destroy() {
      destroyed = true;
      stopBlink();
      ac.abort();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (engine) engine.dispose();
      container.replaceChildren();
    },
    getState,
  };
}

register('histogram-lab', mount);

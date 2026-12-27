// 抖动演示。【重做 R22，docs/STAGES-2-6.md 11.3、D-44】
//
// config: {
//   initial: { focalLength: 50, shutterLabel: '1/60', vrOn: true, steady: false, hand: 'normal' }   // 都可省略
//   hands: [{ id: 'steady', label: '手稳', vrStops: 4 }, { id: 'normal', label: '一般', vrStops: 3 }, { id: 'shaky', label: '手僵', vrStops: 2 }],
//            // 手稳程度，可省略。省略时的三档挡数相对机身的 vrStops 算：手稳等于它，一般少一挡，手僵少两挡。
//            // hand 省略或不在 hands 里时选 'normal'（没有这一档就选第一档）
//   goals: [...]                     // 任务灯（goals.js），可省略
// }
// 行为：选焦段（24/50/120 或滑杆）、选快门、选手稳程度、开关“机身减震”和“放在稳固处”，
//   用 lens.js 的 safeShutterSeconds / shakeMarginStops / verdictOf / shakeBlurPx 算安全快门、余量、结论和抖动像素，
//   并在测试图上实时模糊。
//   有效的减震挡数：减震开着时是这只手的 vrStops，关着时是 0。
//   结论三档（D-44）：余量 = 安全快门比实际快门慢多少挡。够一挡是 ok（稳），不到一挡是 edge（边缘），没有余量是 bad（会糊）。
//   放在稳固处：按内核的约定传 Infinity 挡，抖动 0、结论一定是 ok；余量无限大，Infinity 进不了 JSON，marginStops 记成 null。
//   滑杆的输入用 requestAnimationFrame 合帧，一个动画帧最多重画一次；按钮和开关点一下画一次。
// getState() → {
//   focalLength, shutterLabel, shutter（秒）, vrOn, steady, safeShutterS, safeShutterLabel, shakePx,
//   hand: 当前手的 id,
//   marginStops: 余量（挡，保留两位小数；放在稳固处时 null）,
//   verdict: 'ok' | 'edge' | 'bad',
// }

import { el } from '../core/dom.js';
import { nearestIndex } from '../sim/exposure.js';
import { safeShutterSeconds, shakeBlurPx, shakeMarginStops, verdictOf } from '../sim/lens.js';
import { indexOfLabel, values } from '../sim/profiles.js';
import { attachGoals } from './goals.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const FOCAL_PRESETS = [24, 50, 120];
const DEFAULT_HAND = 'normal';
const VERDICT_WORD = { ok: '稳', edge: '边缘', bad: '会糊' };
const W = 480;
const H = 240;

const CSS = `
  .shake-demo { display: flex; flex-direction: column; gap: 12px; }
  .shake-demo .sd-canvas { display: block; width: 100%; max-width: 480px; height: auto; border: 1px solid var(--line); border-radius: 8px; background: #f7f5f0; }
  .shake-demo .sd-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .shake-demo .sd-name { min-width: 64px; font-size: 14px; color: var(--muted); }
  .shake-demo .sd-value { min-width: 64px; text-align: center; font-family: var(--mono); font-weight: 600; font-size: 16px; }
  .shake-demo .sd-slider { flex: 1 1 160px; accent-color: var(--accent); }
  .shake-demo .sd-btn { width: 32px; height: 32px; padding: 0; border: 1px solid var(--line); border-radius: 7px; background: var(--paper); font-size: 17px; line-height: 1; }
  .shake-demo .sd-presets { display: flex; gap: 5px; }
  .shake-demo .sd-preset { border: 1px solid var(--line); border-radius: 999px; background: var(--paper); padding: 3px 10px; font-family: var(--mono); font-size: 13px; }
  .shake-demo .sd-preset[data-current="true"] { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 700; }
  .shake-demo .sd-hand { border: 1px solid var(--line); border-radius: 999px; background: var(--paper); padding: 3px 12px; font-size: 13px; }
  .shake-demo .sd-hand[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 700; }
  .shake-demo .sd-switch { display: flex; align-items: center; gap: 6px; font-size: 14px; }
  .shake-demo .sd-readout { display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: 15px; }
  .shake-demo .sd-verdict { font-weight: 700; }
  .shake-demo .sd-verdict[data-level="ok"] { color: var(--c-ec); }
  .shake-demo .sd-verdict[data-level="edge"] { color: var(--c-aperture); }
  .shake-demo .sd-verdict[data-level="bad"] { color: var(--c-meter); }
  @media print {
    .shake-demo .sd-slider, .shake-demo .sd-btn, .shake-demo .sd-presets { display: none; }
  }
`;

function round2(v) {
  return Math.round(v * 100) / 100;
}
function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/** 默认的三档手稳程度：挡数相对机身的减震挡数算。 */
function defaultHands(baseStops) {
  const base = Number.isFinite(baseStops) ? baseStops : 4;
  return [
    { id: 'steady', label: '手稳', vrStops: base },
    { id: 'normal', label: '一般', vrStops: base - 1 },
    { id: 'shaky', label: '手僵', vrStops: base - 2 },
  ];
}

/** config.hands 里像样的那些；一个都没有就用默认三档。 */
function readHands(config, baseStops) {
  const own = (Array.isArray(config.hands) ? config.hands : [])
    .filter((h) => h && typeof h.id === 'string' && h.id && Number.isFinite(Number(h.vrStops)))
    .map((h) => ({ id: h.id, label: typeof h.label === 'string' && h.label ? h.label : h.id, vrStops: Number(h.vrStops) }));
  return own.length ? own : defaultHands(baseStops);
}

const findHand = (hands, id) => hands.find((h) => h.id === id) || hands.find((h) => h.id === DEFAULT_HAND) || hands[0];

function mount(container, config, ctx) {
  widgetStyle('shake-demo', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const body = ctx.profile.body;
  const shutters = body.shutters;
  const shutterValues = values(shutters);
  const vrStops = body.vrStops;
  const hands = readHands(config, vrStops);
  const init = config.initial || {};

  let focalLength = clamp(Math.round(Number(init.focalLength) || 50), 24, 120);
  let shutterIdx = indexOfLabel(shutters, init.shutterLabel || '1/60');
  let vrOn = init.vrOn !== false;
  let steady = !!init.steady;
  let hand = findHand(hands, init.hand);
  let raf = 0;
  let dead = false;
  let goalApi = null;

  const root = el('div', { class: 'shake-demo', dataset: { role: 'shake-demo' } });
  const canvas = el('canvas', { class: 'sd-canvas', width: W, height: H, dataset: { role: 'shake-view' } });

  // 焦段
  const focalValue = el('span', { class: 'sd-value', dataset: { role: 'focal-value' } });
  const focalSlider = el('input', { class: 'sd-slider', type: 'range', min: '24', max: '120', step: '1', 'aria-label': '焦段（毫米）', dataset: { role: 'focal-slider' } });
  const focalPresets = el('div', { class: 'sd-presets' });
  const presetBtns = FOCAL_PRESETS.map((f) => {
    const b = el('button', { type: 'button', class: 'sd-preset', dataset: { role: 'focal-preset', focal: String(f) } }, `${f} mm`);
    on(b, 'click', () => {
      focalLength = f;
      render();
    });
    return b;
  });
  focalPresets.append(...presetBtns);
  const focalRow = el('div', { class: 'sd-row' }, el('span', { class: 'sd-name' }, '焦段'), focalValue, focalSlider, focalPresets);
  on(focalSlider, 'input', () => {
    focalLength = clamp(Math.round(Number(focalSlider.value)), 24, 120);
    schedule();
  });

  // 快门（快门刻度从快到慢，index 越大越慢）
  const shutterValue = el('span', { class: 'sd-value c-shutter', dataset: { role: 'shutter-value' } });
  const faster = el('button', { class: 'sd-btn', type: 'button', 'aria-label': '快门快一挡', dataset: { role: 'shutter-faster' } }, '−');
  const slower = el('button', { class: 'sd-btn', type: 'button', 'aria-label': '快门慢一挡', dataset: { role: 'shutter-slower' } }, '+');
  const shutterSlider = el('input', { class: 'sd-slider', type: 'range', min: '0', max: String(shutters.length - 1), step: '1', 'aria-label': '快门速度', dataset: { role: 'shutter-slider' } });
  const shutterRow = el('div', { class: 'sd-row' }, el('span', { class: 'sd-name' }, '快门'), faster, shutterValue, slower, shutterSlider);
  on(faster, 'click', () => { shutterIdx = clamp(shutterIdx - 1, 0, shutters.length - 1); render(); });
  on(slower, 'click', () => { shutterIdx = clamp(shutterIdx + 1, 0, shutters.length - 1); render(); });
  on(shutterSlider, 'input', () => {
    shutterIdx = clamp(Math.round(Number(shutterSlider.value)), 0, shutters.length - 1);
    schedule();
  });

  // 手稳程度
  const handBtns = hands.map((h) => {
    const b = el('button', { type: 'button', class: 'sd-hand', 'aria-pressed': 'false', dataset: { role: 'hand', hand: h.id } }, h.label);
    on(b, 'click', () => {
      hand = h;
      render();
    });
    return b;
  });
  const handRow = el(
    'div',
    { class: 'sd-row', role: 'group', 'aria-label': '手稳程度' },
    el('span', { class: 'sd-name' }, '手稳程度'),
    el('span', { class: 'sd-presets' }, ...handBtns),
  );

  // 减震 / 支撑
  const vrToggle = el('input', { type: 'checkbox', dataset: { role: 'vr-toggle' } });
  const steadyToggle = el('input', { type: 'checkbox', dataset: { role: 'steady-toggle' } });
  on(vrToggle, 'change', () => { vrOn = vrToggle.checked; render(); });
  on(steadyToggle, 'change', () => { steady = steadyToggle.checked; render(); });
  const switchRow = el(
    'div',
    { class: 'sd-row' },
    el('label', { class: 'sd-switch' }, vrToggle, `机身减震（约 ${vrStops} 挡）`),
    el('label', { class: 'sd-switch' }, steadyToggle, '放在稳固处'),
  );

  const safeText = el('span', { dataset: { role: 'safe-shutter-value' } });
  const shakeText = el('span', { dataset: { role: 'shake-value' } });
  const marginText = el('span', { dataset: { role: 'margin-value' } });
  const verdict = el('span', { class: 'sd-verdict', dataset: { role: 'verdict' } });
  const readout = el('div', { class: 'sd-readout' }, safeText, shakeText, marginText, verdict);
  root.append(canvas, focalRow, shutterRow, handRow, switchRow, readout);
  container.replaceChildren(root);

  // 测试图：网格、斜线、圆和文字。固定画在离屏画布上，再按抖动量模糊。
  const chart = document.createElement('canvas');
  chart.width = W;
  chart.height = H;
  (function drawChart() {
    const g = chart.getContext('2d');
    g.fillStyle = '#f7f5f0';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#7a8996';
    g.lineWidth = 1;
    for (let x = 10; x < W; x += 20) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
    }
    for (let y = 10; y < H; y += 20) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.fillStyle = '#1f2328';
    g.font = 'bold 40px system-ui, "Microsoft YaHei", sans-serif';
    g.fillText('清晰', 40, 86);
    g.fillText('测试', 40, 140);
    g.strokeStyle = '#b23a48';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(340, 82, 46, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = '#147f99';
    g.beginPath();
    g.arc(390, 160, 30, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(260, 200);
    g.lineTo(460, 200);
    g.stroke();
  })();

  function compute() {
    const shutter = shutters[shutterIdx].v;
    const vr = vrOn ? hand.vrStops : 0;
    const safe = safeShutterSeconds(focalLength, vr);
    const safeIdx = nearestIndex(shutterValues, safe);
    // 放在稳固处 = 减震无限多挡（lens.js 的约定），余量和抖动都交给内核算
    const hold = steady ? Infinity : vr;
    const margin = shakeMarginStops(shutter, focalLength, hold);
    return {
      focalLength,
      shutterLabel: shutters[shutterIdx].label,
      shutter,
      vrOn,
      steady,
      safeShutterS: Math.round(safe * 10000) / 10000,
      safeShutterLabel: shutters[safeIdx].label,
      shakePx: round2(shakeBlurPx(shutter, focalLength, hold)),
      hand: hand.id,
      marginStops: steady ? null : round2(margin),
      verdict: verdictOf(margin),
    };
  }

  function drawCanvas(px) {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.filter = px > 0.25 ? `blur(${px}px)` : 'none';
    g.drawImage(chart, 0, 0);
    g.filter = 'none';
  }

  function render() {
    const s = compute();
    focalValue.textContent = `${focalLength} mm`;
    focalSlider.value = String(focalLength);
    for (const b of presetBtns) {
      if (Number(b.dataset.focal) === focalLength) b.dataset.current = 'true';
      else delete b.dataset.current;
    }
    shutterValue.textContent = s.shutterLabel;
    shutterSlider.value = String(shutterIdx);
    vrToggle.checked = vrOn;
    vrToggle.dataset.on = String(vrOn);
    steadyToggle.checked = steady;
    steadyToggle.dataset.on = String(steady);
    for (const b of handBtns) b.setAttribute('aria-pressed', String(b.dataset.hand === s.hand));
    safeText.textContent = `安全快门约 ${s.safeShutterLabel}`;
    shakeText.textContent = `抖动 ${s.shakePx.toFixed(2)} px`;
    marginText.textContent = s.marginStops === null ? '余量 —' : `余量约 ${s.marginStops.toFixed(2)} 挡`;
    verdict.dataset.level = s.verdict;
    verdict.textContent = VERDICT_WORD[s.verdict] || s.verdict;
    drawCanvas(s.shakePx);
    if (goalApi) goalApi.refresh();
  }

  /** 合帧：这一帧里滑杆动了多少次都只在下一个动画帧画一次。 */
  function schedule() {
    if (raf || dead) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      render();
    });
  }
  /** 有画面等着画时现在就画，读状态的人拿到的界面一定是最新的。 */
  function flush() {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    render();
  }

  function getState() {
    flush();
    return compute();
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

register('shake-demo', mount);

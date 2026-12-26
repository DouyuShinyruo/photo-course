// 景深计算器。【阶段 2 · 2.2】
//
// config: {
//   initial: { focalLength: 50, aperture: 'f/4', focusDistanceM: 2 },   // 都可省略，缺的用默认 50、f/4、2 m
//   backgroundDistanceM: 20                                             // 背景模糊参考距离，默认 20 m
// }
//
// 行为：拖三个滑块（或点 -/+ / 焦段预设），实时用 src/sim/lens.js 的公式算清晰范围、超焦距和远处背景模糊。
//   farM / dofM 为 null 表示远界到无穷远（对焦距离不小于超焦距）。
// getState() → { focalLength, aperture, apertureLabel, focusDistanceM,
//                hyperfocalM, nearM, farM, dofM, backgroundBlurPx }

import { el } from '../core/dom.js';
import { hyperfocalM, dofRange, blurRadiusPx } from '../sim/lens.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const FOCAL_MIN = 24;
const FOCAL_MAX = 120;
const FOCUS_MIN = 0.35;
const FOCUS_MAX = 30;
const FOCAL_PRESETS = [24, 35, 50, 85, 120];

const CSS = `
  .dof-calculator { display: flex; flex-direction: column; gap: 12px; }
  .dof-calculator .dc-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .dof-calculator .dc-name { min-width: 64px; font-size: 14px; color: var(--muted); }
  .dof-calculator .dc-value { min-width: 68px; text-align: center; font-family: var(--mono); font-weight: 600; font-size: 16px; }
  .dof-calculator .dc-slider { flex: 1 1 160px; accent-color: var(--accent); }
  .dof-calculator .dc-btn { width: 32px; height: 32px; padding: 0; border: 1px solid var(--line); border-radius: 7px; background: var(--paper); font-size: 17px; line-height: 1; }
  .dof-calculator .dc-presets { display: flex; gap: 5px; flex-wrap: wrap; }
  .dof-calculator .dc-preset { border: 1px solid var(--line); border-radius: 999px; background: var(--paper); padding: 3px 10px; font-family: var(--mono); font-size: 13px; }
  .dof-calculator .dc-preset[data-current="true"] { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 700; }
  .dof-calculator .dc-out { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }
  .dof-calculator .dc-card { border: 1px solid var(--line); border-radius: 8px; padding: 8px 12px; background: var(--paper); }
  .dof-calculator .dc-card b { display: block; font-family: var(--mono); font-size: 19px; }
  .dof-calculator .dc-card span { font-size: 13px; color: var(--muted); }
  .dof-calculator .dc-note { margin: 0; font-size: 13px; color: var(--muted); }
`;

function round2(v) {
  return Math.round(v * 100) / 100;
}
function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
function fmtM(v) {
  if (v === null) return '∞';
  return `${v >= 10 ? v.toFixed(1) : v.toFixed(2)} m`;
}

function mount(container, config, ctx) {
  widgetStyle('dof-calculator', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const apertures = ctx.profile.lens.apertures;
  const bgDist = config.backgroundDistanceM > 0 ? config.backgroundDistanceM : 20;
  const init = config.initial || {};

  let focalLength = clamp(Math.round(Number(init.focalLength) || 50), FOCAL_MIN, FOCAL_MAX);
  let apertureIdx = apertures.findIndex((a) => a.label === (init.aperture || 'f/4'));
  if (apertureIdx < 0) throw new Error(`dof-calculator：镜头档案里没有光圈 ${init.aperture}`);
  let focusDistanceM = clamp(Number(init.focusDistanceM) || 2, FOCUS_MIN, FOCUS_MAX);
  focusDistanceM = Math.round(focusDistanceM * 20) / 20;

  const root = el('div', { class: 'dof-calculator', dataset: { role: 'dof-calculator' } });

  // 焦段
  const focalValue = el('span', { class: 'dc-value', dataset: { role: 'focal-value' } });
  const focalSlider = el('input', { class: 'dc-slider', type: 'range', min: String(FOCAL_MIN), max: String(FOCAL_MAX), step: '1', 'aria-label': '焦段（毫米）', dataset: { role: 'focal-slider' } });
  const focalMinus = el('button', { class: 'dc-btn', type: 'button', 'aria-label': '焦段减 5 毫米', dataset: { role: 'focal-minus' } }, '−');
  const focalPlus = el('button', { class: 'dc-btn', type: 'button', 'aria-label': '焦段加 5 毫米', dataset: { role: 'focal-plus' } }, '+');
  const focalPresets = el('div', { class: 'dc-presets' });
  const presetBtns = FOCAL_PRESETS.map((f) => {
    const b = el('button', { type: 'button', class: 'dc-preset', dataset: { role: 'focal-preset', focal: String(f) } }, `${f} mm`);
    on(b, 'click', () => {
      focalLength = f;
      render();
    });
    return b;
  });
  focalPresets.append(...presetBtns);
  const focalRow = el('div', { class: 'dc-row' }, el('span', { class: 'dc-name' }, '焦段'), focalMinus, focalValue, focalPlus, focalSlider, focalPresets);
  on(focalMinus, 'click', () => { focalLength = clamp(focalLength - 5, FOCAL_MIN, FOCAL_MAX); render(); });
  on(focalPlus, 'click', () => { focalLength = clamp(focalLength + 5, FOCAL_MIN, FOCAL_MAX); render(); });
  on(focalSlider, 'input', () => { focalLength = clamp(Math.round(Number(focalSlider.value)), FOCAL_MIN, FOCAL_MAX); render(); });

  // 光圈
  const apertureValue = el('span', { class: 'dc-value c-aperture', dataset: { role: 'aperture-value' } });
  const apertureSlider = el('input', { class: 'dc-slider', type: 'range', min: '0', max: String(apertures.length - 1), step: '1', 'aria-label': '光圈', dataset: { role: 'aperture-slider' } });
  const apertureMinus = el('button', { class: 'dc-btn', type: 'button', 'aria-label': '开大一格光圈', dataset: { role: 'aperture-minus' } }, '−');
  const aperturePlus = el('button', { class: 'dc-btn', type: 'button', 'aria-label': '收小一格光圈', dataset: { role: 'aperture-plus' } }, '+');
  const apertureRow = el('div', { class: 'dc-row' }, el('span', { class: 'dc-name' }, '光圈'), apertureMinus, apertureValue, aperturePlus, apertureSlider);
  on(apertureMinus, 'click', () => { apertureIdx = clamp(apertureIdx - 1, 0, apertures.length - 1); render(); });
  on(aperturePlus, 'click', () => { apertureIdx = clamp(apertureIdx + 1, 0, apertures.length - 1); render(); });
  on(apertureSlider, 'input', () => { apertureIdx = clamp(Math.round(Number(apertureSlider.value)), 0, apertures.length - 1); render(); });

  // 对焦距离
  const focusValue = el('span', { class: 'dc-value', dataset: { role: 'focus-value' } });
  const focusSlider = el('input', { class: 'dc-slider', type: 'range', min: String(FOCUS_MIN), max: String(FOCUS_MAX), step: '0.05', 'aria-label': '对焦距离（米）', dataset: { role: 'focus-slider' } });
  const focusMinus = el('button', { class: 'dc-btn', type: 'button', 'aria-label': '对焦距离近一点', dataset: { role: 'focus-minus' } }, '−');
  const focusPlus = el('button', { class: 'dc-btn', type: 'button', 'aria-label': '对焦距离远一点', dataset: { role: 'focus-plus' } }, '+');
  const focusRow = el('div', { class: 'dc-row' }, el('span', { class: 'dc-name' }, '对焦距离'), focusMinus, focusValue, focusPlus, focusSlider);
  on(focusMinus, 'click', () => { focusDistanceM = Math.round(clamp(focusDistanceM - 0.1, FOCUS_MIN, FOCUS_MAX) * 100) / 100; render(); });
  on(focusPlus, 'click', () => { focusDistanceM = Math.round(clamp(focusDistanceM + 0.1, FOCUS_MIN, FOCUS_MAX) * 100) / 100; render(); });
  on(focusSlider, 'input', () => { focusDistanceM = Math.round(clamp(Number(focusSlider.value), FOCUS_MIN, FOCUS_MAX) * 100) / 100; render(); });

  // 输出卡片
  const outNear = el('b', { dataset: { role: 'near-value' } });
  const outFar = el('b', { dataset: { role: 'far-value' } });
  const outHyper = el('b', { dataset: { role: 'hyperfocal-value' } });
  const outDof = el('b', { dataset: { role: 'dof-value' } });
  const outBlur = el('b', { dataset: { role: 'blur-value' } });
  const card = (label, node) => el('div', { class: 'dc-card' }, node, el('span', {}, label));
  const outBox = el(
    'div',
    { class: 'dc-out' },
    card('清晰范围：近界', outNear),
    card('清晰范围：远界', outFar),
    card('景深总长', outDof),
    card('超焦距', outHyper),
    card(`远处背景（${bgDist} m）模糊半径`, outBlur),
  );
  const note = el('p', { class: 'dc-note' }, '对焦距离不小于超焦距时，远界到无穷远。景深按全画幅、弥散圆 0.03 mm 算。');
  root.append(focalRow, apertureRow, focusRow, outBox, note);
  container.replaceChildren(root);

  function compute() {
    const aperture = apertures[apertureIdx].v;
    const h = hyperfocalM(focalLength, aperture);
    const range = dofRange(focalLength, aperture, focusDistanceM);
    const far = Number.isFinite(range.farM) ? round2(range.farM) : null;
    return {
      focalLength,
      aperture,
      apertureLabel: apertures[apertureIdx].label,
      focusDistanceM: round2(focusDistanceM),
      hyperfocalM: round2(h),
      nearM: round2(range.nearM),
      farM: far,
      dofM: far === null ? null : round2(range.farM - range.nearM),
      backgroundBlurPx: round2(blurRadiusPx(focalLength, aperture, focusDistanceM, bgDist, 480)),
    };
  }

  function render() {
    const s = compute();
    focalValue.textContent = `${s.focalLength} mm`;
    focalSlider.value = String(focalLength);
    for (const b of presetBtns) {
      if (Number(b.dataset.focal) === focalLength) b.dataset.current = 'true';
      else delete b.dataset.current;
    }
    apertureValue.textContent = s.apertureLabel;
    apertureSlider.value = String(apertureIdx);
    focusValue.textContent = `${s.focusDistanceM.toFixed(2)} m`;
    focusSlider.value = String(focusDistanceM);
    outNear.textContent = fmtM(s.nearM);
    outFar.textContent = fmtM(s.farM);
    outHyper.textContent = fmtM(s.hyperfocalM);
    outDof.textContent = s.dofM === null ? '∞' : fmtM(s.dofM);
    outBlur.textContent = `${s.backgroundBlurPx.toFixed(1)} px`;
  }

  render();
  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState: compute,
  };
}

register('dof-calculator', mount);

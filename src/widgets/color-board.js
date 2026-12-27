// 色彩板。【阶段 3 · 3.5】【重做 R22，docs/STAGES-2-6.md 11.3】
//
// config: {
//   prompt: '选一个基色和一种配色方案',
//   initialHue: 20,
//   initialScheme: 'mono',
//   schemes: [ { id: 'mono', label: '单色', offsets: [0], note: '…' }, { id: 'analogous', label: '邻近', offsets: [-30, 0, 30], note: '…' }, ... ],
//   goals: [...]                      任务灯（goals.js），可省略；有就接上，状态变了调 refresh()
// }
// 行为：色轮上点选/拖动选基色（0–360°），或点度数预设按钮；点配色方案按钮看配出的色块和说明。
//   拖色轮时指针事件来得很密：一个动画帧最多重画一次，松手时按最后的位置补画一次。
// getState() → { baseHue, scheme, hues }
//   baseHue 基色的色相（0–359 的整数）；scheme 当前选中的配色方案 id（一个方案都没配时是 null）；
//   hues 配出的色相，度数数组，已取模到 0–359

import { el } from '../core/dom.js';
import { attachGoals } from './goals.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const WHEEL = 240;
const HUE_PRESETS = [0, 30, 60, 120, 180, 240, 300];

const CSS = `
  .color-board { display: flex; flex-direction: column; gap: 10px; }
  .color-board .cb-prompt { font-weight: 600; margin: 0; }
  .color-board .cb-main { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; }
  .color-board .cb-wheel { width: 240px; height: 240px; border-radius: 50%; border: 1px solid var(--line); cursor: crosshair; touch-action: none; flex: 0 0 auto; }
  .color-board .cb-side { flex: 1 1 220px; min-width: 200px; display: flex; flex-direction: column; gap: 8px; }
  .color-board .cb-schemes { display: flex; flex-wrap: wrap; gap: 5px; }
  .color-board .cb-btn { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 4px 12px; font-size: 13px; }
  .color-board .cb-btn[data-current="true"] { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .color-board .cb-hues { display: flex; flex-wrap: wrap; gap: 5px; }
  .color-board .cb-hue-btn { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 3px 9px; font-family: var(--mono); font-size: 12px; }
  .color-board .cb-hue-btn[data-current="true"] { border-color: var(--ink); font-weight: 700; }
  .color-board .cb-swatches { display: flex; gap: 8px; flex-wrap: wrap; }
  .color-board .cb-swatch { width: 64px; height: 64px; border-radius: 8px; border: 1px solid rgba(0, 0, 0, 0.12); display: flex; align-items: flex-end; justify-content: center; font-family: var(--mono); font-size: 11px; padding-bottom: 3px; color: rgba(0, 0, 0, 0.65); }
  .color-board .cb-note { margin: 0; font-size: 14px; color: var(--ink); }
  .color-board .cb-empty { color: var(--muted); margin: 0; }
`;

function clampHue(h) {
  return ((Math.round(h) % 360) + 360) % 360;
}
function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
function hex(rgb) {
  return '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
}

function mount(container, config, ctx) {
  widgetStyle('color-board', CSS);
  const ac = new AbortController();
  const on = (node, type, fn, opts) => node.addEventListener(type, fn, { signal: ac.signal, ...opts });
  const schemes = (Array.isArray(config.schemes) ? config.schemes : []).filter((s) => s && typeof s.id === 'string' && Array.isArray(s.offsets));
  // 写错的 initialHue（不是数字）退回 20：getState 里的 baseHue 必须是 0–359 的数字，不能带出 NaN
  const wantedHue = config.initialHue === undefined ? 20 : Number(config.initialHue);
  let baseHue = clampHue(Number.isFinite(wantedHue) ? wantedHue : 20);
  let schemeId = schemes.some((s) => s.id === config.initialScheme) ? config.initialScheme : schemes[0] && schemes[0].id;
  let goals = null; // 第一次 render() 时任务面板还没画，所以 refresh 前要判空

  const root = el('div', { class: 'color-board', dataset: { role: 'color-board' } });
  if (config.prompt) root.append(el('p', { class: 'cb-prompt', text: config.prompt }));
  const wheel = el('canvas', { class: 'cb-wheel', width: WHEEL, height: WHEEL, dataset: { role: 'color-wheel' } });
  const schemeBtns = schemes.map((s) => {
    const b = el('button', { type: 'button', class: 'cb-btn', dataset: { role: 'scheme-btn', scheme: s.id } }, s.label || s.id);
    on(b, 'click', () => {
      schemeId = s.id;
      render();
    });
    return b;
  });
  const hueBtns = HUE_PRESETS.map((h) => {
    const b = el('button', { type: 'button', class: 'cb-hue-btn', dataset: { role: 'hue-preset', hue: String(h) } }, `${h}°`);
    on(b, 'click', () => {
      baseHue = h;
      render();
    });
    return b;
  });
  const swatches = el('div', { class: 'cb-swatches', dataset: { role: 'swatches' } });
  const note = el('p', { class: 'cb-note', dataset: { role: 'color-note' } });
  const side = el(
    'div',
    { class: 'cb-side' },
    el('div', { class: 'cb-schemes' }, schemeBtns),
    el('div', { class: 'cb-hues' }, hueBtns),
    swatches,
    note,
  );
  const main = el('div', { class: 'cb-main' }, wheel, side);
  root.append(main);
  container.replaceChildren(root);

  let wheelColors = null;
  function drawWheel() {
    const g = wheel.getContext('2d');
    const cx = WHEEL / 2;
    const cy = WHEEL / 2;
    const r = WHEEL / 2 - 2;
    for (let a = 0; a < 360; a += 2) {
      const a0 = ((a - 0.5) * Math.PI) / 180;
      const a1 = ((a + 2) * Math.PI) / 180;
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, r, a0, a1);
      g.closePath();
      const [rr, gg, bb] = hslToRgb(a, 0.75, 0.5);
      g.fillStyle = `rgb(${rr},${gg},${bb})`;
      g.fill();
    }
    // 中心留白成环，方便看色相
    g.beginPath();
    g.arc(cx, cy, r * 0.38, 0, Math.PI * 2);
    g.fillStyle = '#fff';
    g.fill();
    // 当前基色标记（0° 在右侧，逆时针增加）
    const rad = (baseHue * Math.PI) / 180;
    const mx = cx + Math.cos(rad) * r * 0.69;
    const my = cy - Math.sin(rad) * r * 0.69;
    g.beginPath();
    g.arc(mx, my, 9, 0, Math.PI * 2);
    g.fillStyle = '#fff';
    g.fill();
    g.strokeStyle = '#1f2328';
    g.lineWidth = 2.5;
    g.stroke();
    wheelColors = null;
  }

  function currentScheme() {
    return schemes.find((s) => s.id === schemeId) || { id: schemeId, offsets: [0], note: '' };
  }
  function currentHues() {
    return currentScheme().offsets.map((o) => clampHue(baseHue + o));
  }

  function pickFromPointer(e) {
    const rect = wheel.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WHEEL - WHEEL / 2;
    const y = ((e.clientY - rect.top) / rect.height) * WHEEL - WHEEL / 2;
    if (Math.hypot(x, y) < 4) return;
    baseHue = clampHue((Math.atan2(-y, x) * 180) / Math.PI);
    render();
  }
  let dragging = false;
  // 排了队的重画：一个动画帧最多重画一次
  let frame = 0;
  let queued = null;
  function queuePick(e) {
    queued = { clientX: e.clientX, clientY: e.clientY };
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        const at = queued;
        queued = null;
        if (at) pickFromPointer(at);
      });
    }
  }
  /** 松手时把最后的位置立刻画出来，不留到下一帧：状态和看到的一致。 */
  function flushPick(e) {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    queued = null;
    pickFromPointer(e);
  }
  on(wheel, 'pointerdown', (e) => {
    dragging = true;
    wheel.setPointerCapture && wheel.setPointerCapture(e.pointerId);
    // 按下这一下立刻画：点一下就选中，手感不能等一帧
    pickFromPointer(e);
  });
  on(wheel, 'pointermove', (e) => {
    if (dragging) queuePick(e);
  });
  on(wheel, 'pointerup', (e) => {
    dragging = false;
    flushPick(e);
  });
  on(wheel, 'pointercancel', (e) => {
    dragging = false;
    flushPick(e);
  });

  function render() {
    if (!schemes.length) {
      note.textContent = '';
      swatches.replaceChildren(el('p', { class: 'cb-empty', text: '还没有配置配色方案。' }));
      drawWheel();
      if (goals) goals.refresh();
      return;
    }
    for (const b of schemeBtns) {
      if (b.dataset.scheme === schemeId) b.dataset.current = 'true';
      else delete b.dataset.current;
    }
    for (const b of hueBtns) {
      if (Number(b.dataset.hue) === baseHue) b.dataset.current = 'true';
      else delete b.dataset.current;
    }
    const hues = currentHues();
    const sw = hues.map((h) => {
      const [r, g, b] = hslToRgb(h, 0.7, 0.52);
      const c = hex([r, g, b]);
      const box = el('div', { class: 'cb-swatch', dataset: { role: 'swatch', hue: String(h) }, style: `background:${c}` }, `${h}°`);
      box.title = c;
      return box;
    });
    swatches.replaceChildren(...sw);
    note.textContent = currentScheme().note || '';
    drawWheel();
    if (goals) goals.refresh();
  }

  function getState() {
    return { baseHue, scheme: schemeId ?? null, hues: currentHues() };
  }

  render();
  goals = attachGoals(root, config, ctx, getState);
  return {
    destroy() {
      ac.abort();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      container.replaceChildren();
    },
    getState,
  };
}

register('color-board', mount);

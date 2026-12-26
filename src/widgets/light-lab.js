// 用光实验室。【阶段 3 · 3.1】
//
// config: {
//   prompt: '拖动光源，看看主体的明暗和影子怎么变',
//   initial: { lightX: 0.5, lightY: 0.9, hardness: 0.5, intensity: 1, warmth: 0 }
// }
// lightX / lightY 是画布归一化坐标（0–1）；hardness 0–1（软–硬），intensity 0.4–1.6，warmth -1–1（冷–暖）。
// 5 个光位预设：front 正面光、45 45°侧光、90 90°侧光、135 侧逆光、back 逆光。
// getState() → { lightX, lightY, hardness, intensity, warmth, position }

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const W = 520;
const H = 300;
const PRESETS = {
  front: { x: 0.5, y: 0.9, label: '正面光' },
  45: { x: 0.22, y: 0.36, label: '45°侧光' },
  90: { x: 0.08, y: 0.55, label: '90°侧光' },
  135: { x: 0.18, y: 0.12, label: '侧逆光' },
  back: { x: 0.5, y: 0.06, label: '逆光' },
};
const PRESET_ORDER = ['front', '45', '90', '135', 'back'];

const CSS = `
  .light-lab { display: flex; flex-direction: column; gap: 10px; }
  .light-lab .ll-prompt { font-weight: 600; margin: 0; }
  .light-lab .ll-view { display: block; width: 100%; max-width: 520px; height: auto; border: 1px solid var(--line); border-radius: 8px; background: #ece7dc; touch-action: none; cursor: crosshair; }
  .light-lab .ll-presets { display: flex; flex-wrap: wrap; gap: 6px; }
  .light-lab .ll-btn { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 4px 12px; font-size: 14px; }
  .light-lab .ll-btn[data-current="true"] { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .light-lab .ll-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .light-lab .ll-name { min-width: 56px; font-size: 14px; color: var(--muted); }
  .light-lab .ll-slider { flex: 1 1 160px; accent-color: var(--accent); }
  .light-lab .ll-step { width: 28px; height: 28px; padding: 0; border: 1px solid var(--line); border-radius: 6px; background: var(--paper); font-size: 16px; line-height: 1; }
  .light-lab .ll-value { min-width: 54px; text-align: right; font-family: var(--mono); font-size: 13px; }
  .light-lab .ll-position { font-size: 14px; color: var(--muted); }
`;

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
function round2(v) {
  return Math.round(v * 100) / 100;
}

function mount(container, config, ctx) {
  widgetStyle('light-lab', CSS);
  const ac = new AbortController();
  const on = (node, type, fn, opts) => node.addEventListener(type, fn, { signal: ac.signal, ...opts });
  const init = config.initial || {};
  let lightX = clamp(Number(init.lightX) || 0.5, 0, 1);
  let lightY = clamp(Number(init.lightY) || 0.9, 0, 1);
  let hardness = clamp(init.hardness === undefined ? 0.5 : Number(init.hardness), 0, 1);
  let intensity = clamp(init.intensity === undefined ? 1 : Number(init.intensity), 0.4, 1.6);
  let warmth = clamp(init.warmth === undefined ? 0 : Number(init.warmth), -1, 1);

  const root = el('div', { class: 'light-lab', dataset: { role: 'light-lab' } });
  if (config.prompt) root.append(el('p', { class: 'll-prompt', text: config.prompt }));
  const canvas = el('canvas', { class: 'll-view', width: W, height: H, dataset: { role: 'light-view' } });
  const presets = el('div', { class: 'll-presets' });
  const presetBtns = {};
  for (const key of PRESET_ORDER) {
    const b = el('button', { type: 'button', class: 'll-btn', dataset: { role: 'light-preset', preset: key } }, PRESETS[key].label);
    on(b, 'click', () => {
      lightX = PRESETS[key].x;
      lightY = PRESETS[key].y;
      render();
    });
    presetBtns[key] = b;
    presets.append(b);
  }
  const positionText = el('span', { class: 'll-position', dataset: { role: 'light-position' } });
  const sliderRow = (name, key, min, max, step, plus, minus) => {
    const slider = el('input', { class: 'll-slider', type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': name, dataset: { role: `${key}-slider` } });
    const value = el('span', { class: 'll-value', dataset: { role: `${key}-value` } });
    const btnMinus = el('button', { class: 'll-step', type: 'button', 'aria-label': `${name}减小`, dataset: { role: `${key}-minus` } }, '−');
    const btnPlus = el('button', { class: 'll-step', type: 'button', 'aria-label': `${name}增大`, dataset: { role: `${key}-plus` } }, '+');
    on(slider, 'input', () => {
      setVal(key, Number(slider.value));
    });
    on(btnMinus, 'click', () => setVal(key, getVal(key) - plus));
    on(btnPlus, 'click', () => setVal(key, getVal(key) + plus));
    return { row: el('div', { class: 'll-row' }, el('span', { class: 'll-name' }, name), btnMinus, slider, btnPlus, value), slider, value };
  };
  const hardnessCtl = sliderRow('软硬', 'hardness', 0, 1, 0.05, 0.1);
  const intensityCtl = sliderRow('强度', 'intensity', 0.4, 1.6, 0.05, 0.1);
  const warmthCtl = sliderRow('冷暖', 'warmth', -1, 1, 0.1, 0.2, 0.2);
  const readout = el('div', { class: 'll-row' }, positionText);
  root.append(canvas, presets, hardnessCtl.row, intensityCtl.row, warmthCtl.row, readout);
  container.replaceChildren(root);

  function getVal(key) {
    return key === 'hardness' ? hardness : key === 'intensity' ? intensity : warmth;
  }
  function setVal(key, v) {
    if (key === 'hardness') hardness = round2(clamp(v, 0, 1));
    else if (key === 'intensity') intensity = round2(clamp(v, 0.4, 1.6));
    else warmth = round2(clamp(v, -1, 1));
    render();
  }

  function currentPosition() {
    for (const key of PRESET_ORDER) {
      const p = PRESETS[key];
      if (Math.abs(p.x - lightX) < 0.03 && Math.abs(p.y - lightY) < 0.03) return key;
    }
    return 'custom';
  }

  function mix(c1, c2, t) {
    return c1.map((v, i) => Math.round(v + (c2[i] - v) * t));
  }

  function draw() {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, W, H);
    // 背景墙与桌面
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#ddd5c6');
    bg.addColorStop(1, '#b8ae9d');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#9c8c74';
    g.fillRect(0, H * 0.72, W, H * 0.28);

    const lx = lightX * W;
    const ly = lightY * H;
    const sx = W * 0.5;
    const sy = H * 0.58;
    let dx = lx - sx;
    let dy = ly - sy;
    const dist = Math.hypot(dx, dy) || 1;
    dx /= dist;
    dy /= dist;
    const behind = dy < -0.3;

    const warm = (warmth + 1) / 2;
    const lightColor = mix([180, 210, 255], [255, 222, 175], warm);
    const lightCss = `rgb(${lightColor[0]},${lightColor[1]},${lightColor[2]})`;

    // 投影（方向与光源相反，硬光清晰、软光模糊）
    const shadowAlpha = 0.12 + 0.3 * hardness;
    const blur = (1 - hardness) * 26 + 2;
    g.save();
    g.filter = `blur(${blur}px)`;
    g.fillStyle = `rgba(30,24,18,${shadowAlpha})`;
    const off = behind ? 0 : 1;
    g.beginPath();
    g.ellipse(sx - dx * 90, H * 0.78 + off * 20, 85 + Math.abs(dx) * 30, 24 + Math.abs(dx) * 12, 0, 0, Math.PI * 2);
    g.fill();
    if (behind) {
      g.beginPath();
      g.ellipse(sx + 20, H * 0.79, 110, 24, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // 静物：球体
    const cx = sx;
    const cy = sy;
    const r = 70;
    const hlX = cx + dx * r * 0.55;
    const hlY = cy + dy * r * 0.55;
    const baseLight = clamp(intensity, 0.4, 1.6);
    const lit = mix([baseLight * 120, baseLight * 105, baseLight * 85], lightColor, 0.45);
    const litCss = `rgb(${clamp(lit[0], 0, 255)},${clamp(lit[1], 0, 255)},${clamp(lit[2], 0, 255)})`;
    const grad = g.createRadialGradient(hlX, hlY, r * 0.08, cx - dx * r * 0.2, cy - dy * r * 0.2, r * 1.25);
    grad.addColorStop(0, litCss);
    grad.addColorStop(0.55, `rgb(${clamp(baseLight * 92, 0, 255)},${clamp(baseLight * 78, 0, 255)},${clamp(baseLight * 60, 0, 255)})`);
    grad.addColorStop(1, behind ? 'rgb(40,34,28)' : 'rgb(52,42,34)');
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = grad;
    g.fill();

    // 逆光时加一圈轮廓光
    if (behind || (dy < -0.15 && Math.abs(dx) < 0.55)) {
      g.beginPath();
      g.arc(cx, cy, r - 2, 0, Math.PI * 2);
      g.strokeStyle = lightCss;
      g.globalAlpha = clamp(0.55 * intensity, 0.2, 0.9) * (0.5 + hardness * 0.5);
      g.lineWidth = 4;
      g.stroke();
      g.globalAlpha = 1;
    }

    // 静物：小方块
    const bx = cx + 115;
    const by = cy + 35;
    const bs = 46;
    const top = behind
      ? 'rgb(70,62,54)'
      : `rgb(${clamp(baseLight * 110, 0, 255)},${clamp(baseLight * 96, 0, 255)},${clamp(baseLight * 78, 0, 255)})`;
    g.fillStyle = top;
    g.fillRect(bx, by, bs, bs);
    g.fillStyle = `rgb(${clamp(baseLight * 70, 0, 255)},${clamp(baseLight * 58, 0, 255)},${clamp(baseLight * 46, 0, 255)})`;
    g.fillRect(bx + bs, by + 8, 14, bs);
    g.fillStyle = `rgba(255,255,255,${clamp(0.15 * intensity, 0.05, 0.4)})`;
    g.fillRect(bx + 4, by + 4, bs - 8, 6);

    // 光源标记
    g.save();
    g.shadowColor = lightCss;
    g.shadowBlur = 24;
    g.fillStyle = lightCss;
    g.beginPath();
    g.arc(lx, ly, 13, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(31,35,40,0.55)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(lx, ly, 13, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx + dx * 42, ly + dy * 42);
    g.stroke();
  }

  function render() {
    hardnessCtl.slider.value = String(hardness);
    hardnessCtl.value.textContent = `${Math.round(hardness * 100)}%`;
    intensityCtl.slider.value = String(intensity);
    intensityCtl.value.textContent = `${intensity.toFixed(2)}×`;
    warmthCtl.slider.value = String(warmth);
    warmthCtl.value.textContent = warmth === 0 ? '中性' : warmth > 0 ? `暖 +${Math.round(warmth * 100)}%` : `冷 ${Math.round(warmth * 100)}%`;
    const pos = currentPosition();
    positionText.textContent = `光位：${pos === 'custom' ? '自定义' : PRESETS[pos].label}　拖动光源或点上面的光位按钮`;
    for (const [key, b] of Object.entries(presetBtns)) {
      if (key === pos) b.dataset.current = 'true';
      else delete b.dataset.current;
    }
    draw();
  }

  // 在画布上拖动光源
  let dragging = false;
  function setFromPointer(e) {
    const rect = canvas.getBoundingClientRect();
    lightX = round2(clamp((e.clientX - rect.left) / rect.width, 0.02, 0.98));
    lightY = round2(clamp((e.clientY - rect.top) / rect.height, 0.02, 0.98));
    render();
  }
  on(canvas, 'pointerdown', (e) => {
    dragging = true;
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    setFromPointer(e);
  });
  on(canvas, 'pointermove', (e) => {
    if (dragging) setFromPointer(e);
  });
  on(canvas, 'pointerup', () => {
    dragging = false;
  });
  on(canvas, 'pointercancel', () => {
    dragging = false;
  });

  render();
  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState() {
      return { lightX: round2(lightX), lightY: round2(lightY), hardness, intensity, warmth, position: currentPosition() };
    },
  };
}

register('light-lab', mount);

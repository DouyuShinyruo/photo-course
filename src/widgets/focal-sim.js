// 焦段模拟器。【阶段 2 · 2.1】
//
// config: {
//   prompt: '同一位置，换不同焦段拍同样大小的画面',
//   series: [ { focal: 24, src: 'figures/focal-24.jpg', alt: '伦敦眼，24mm' }, ... ],  // 同一机位的真实多焦段组照
//   initial: 24   // 初始焦段（取最接近的一张），可省略
// }
//
// 行为：点焦段按钮或拖滑轨，切换同一机位的不同焦段照片；图加载不到时显示占位框，不报错。
// getState() → { focal, index, total }（空系列时 { focal: null, index: -1, total: 0 }）

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const CSS = `
  .focal-sim { display: flex; flex-direction: column; gap: 10px; }
  .focal-sim .fs-prompt { font-weight: 600; margin: 0; }
  .focal-sim .fs-stage { position: relative; max-width: 800px; min-height: 120px; }
  .focal-sim .fs-image { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px; background: #111; }
  .focal-sim .fs-placeholder { border: 2px dashed var(--line); border-radius: 8px; padding: 42px 20px; color: var(--muted); text-align: center;
    background: repeating-linear-gradient(45deg, #fbfaf7, #fbfaf7 12px, #f5f3ee 12px, #f5f3ee 24px); }
  .focal-sim .fs-empty { color: var(--muted); margin: 0; }
  .focal-sim .fs-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
  .focal-sim .fs-current { font-family: var(--mono); font-weight: 700; font-size: 18px; min-width: 72px; }
  .focal-sim .fs-slider { flex: 1 1 180px; accent-color: var(--accent); }
  .focal-sim .fs-presets { display: flex; flex-wrap: wrap; gap: 6px; }
  .focal-sim .fs-preset { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 4px 12px; font-family: var(--mono); font-size: 14px; }
  .focal-sim .fs-preset[data-current="true"] { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 700; }
`;

function mount(container, config, ctx) {
  widgetStyle('focal-sim', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });

  const series = (Array.isArray(config.series) ? config.series : [])
    .filter((s) => s && typeof s.focal === 'number' && typeof s.src === 'string')
    .slice()
    .sort((a, b) => a.focal - b.focal);
  let index = 0;
  if (series.length && config.initial != null) {
    let best = Infinity;
    series.forEach((s, i) => {
      const d = Math.abs(s.focal - config.initial);
      if (d < best) {
        best = d;
        index = i;
      }
    });
  }

  const root = el('div', { class: 'focal-sim', dataset: { role: 'focal-sim' } });
  if (config.prompt) root.append(el('p', { class: 'fs-prompt', text: config.prompt }));
  const stage = el('div', { class: 'fs-stage', dataset: { role: 'focal-stage' } });
  const current = el('span', { class: 'fs-current', dataset: { role: 'current-focal' } });
  const slider = el('input', {
    class: 'fs-slider',
    type: 'range',
    min: '0',
    max: String(Math.max(0, series.length - 1)),
    step: '1',
    value: String(index),
    'aria-label': '焦段',
    dataset: { role: 'focal-slider' },
  });
  const presets = el('div', { class: 'fs-presets', dataset: { role: 'focal-presets' } });
  const presetButtons = [];
  series.forEach((s, i) => {
    const b = el('button', { type: 'button', class: 'fs-preset', dataset: { role: 'focal-preset', focal: String(s.focal) } }, `${s.focal} mm`);
    on(b, 'click', () => {
      index = i;
      render();
    });
    presetButtons.push(b);
    presets.append(b);
  });
  on(slider, 'input', () => {
    if (!series.length) return;
    index = Math.min(series.length - 1, Math.max(0, Number(slider.value) || 0));
    render();
  });
  const controls = el('div', { class: 'fs-controls' }, el('span', { class: 'fs-current', text: '焦段' }), current, slider);
  root.append(stage, controls, presets);
  container.replaceChildren(root);

  /** 清单非空时按清单判断图存不存在；调试台清单为空，靠 img 的 error 兜底。 */
  function inManifest(src) {
    if (!Array.isArray(ctx.manifest) || !ctx.manifest.length) return true;
    return ctx.manifest.some((e) => e && e.file === src);
  }

  function showPlaceholder() {
    const s = series[index];
    stage.replaceChildren(el('div', { class: 'fs-placeholder', dataset: { role: 'focal-placeholder' } }, `图片暂缺：${s ? s.alt || `${s.focal} mm` : ''}`));
  }

  function render() {
    if (!series.length) {
      current.textContent = '—';
      stage.replaceChildren(el('p', { class: 'fs-empty', text: '没有可用的焦段图片。' }));
      presets.hidden = true;
      slider.disabled = true;
      return;
    }
    const s = series[index];
    current.textContent = `${s.focal} mm`;
    slider.value = String(index);
    presetButtons.forEach((b, i) => {
      if (i === index) b.dataset.current = 'true';
      else delete b.dataset.current;
    });
    if (!inManifest(s.src)) {
      showPlaceholder();
      return;
    }
    const img = el('img', { class: 'fs-image', alt: s.alt || `${s.focal} mm` });
    img.addEventListener('load', () => {
      if (img.parentNode === stage) img.dataset.loaded = 'true';
    }, { once: true });
    img.addEventListener('error', () => {
      if (img.parentNode === stage) showPlaceholder();
    }, { once: true });
    stage.replaceChildren(img);
    img.src = ctx.assetUrl(s.src);
  }

  render();
  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState() {
      return {
        focal: series.length ? series[index].focal : null,
        index: series.length ? index : -1,
        total: series.length,
      };
    },
  };
}

register('focal-sim', mount);

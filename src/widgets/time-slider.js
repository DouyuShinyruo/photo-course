// 时刻滑块。【阶段 3 · 3.2】
//
// config: {
//   prompt: '拖动时刻，看看光的方向、颜色和硬度怎么变',
//   stops: [ { id, label, time, src, alt, note } ],
//   initial: 'noon' | 下标（可省略，默认第一个）
// }
// 行为：滑轨或时刻按钮切换真实照片，显示时刻名、时间和一段光线说明；图加载不到显示占位框。
// getState() → { index, id, label, total }

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const CSS = `
  .time-slider { display: flex; flex-direction: column; gap: 10px; }
  .time-slider .ts-prompt { font-weight: 600; margin: 0; }
  .time-slider .ts-stage { position: relative; max-width: 800px; min-height: 120px; }
  .time-slider .ts-image { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px; background: #111; }
  .time-slider .ts-placeholder { border: 2px dashed var(--line); border-radius: 8px; padding: 42px 20px; color: var(--muted); text-align: center;
    background: repeating-linear-gradient(45deg, #fbfaf7, #fbfaf7 12px, #f5f3ee 12px, #f5f3ee 24px); }
  .time-slider .ts-empty { color: var(--muted); margin: 0; }
  .time-slider .ts-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 14px; }
  .time-slider .ts-label { font-weight: 700; font-size: 18px; }
  .time-slider .ts-time { font-family: var(--mono); color: var(--muted); }
  .time-slider .ts-note { margin: 0; color: var(--ink); font-size: 15px; }
  .time-slider .ts-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .time-slider .ts-range { flex: 1 1 180px; accent-color: var(--accent); }
  .time-slider .ts-presets { display: flex; flex-wrap: wrap; gap: 5px; }
  .time-slider .ts-btn { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 4px 12px; font-size: 13px; }
  .time-slider .ts-btn[data-current="true"] { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
`;

function mount(container, config, ctx) {
  widgetStyle('time-slider', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const stops = (Array.isArray(config.stops) ? config.stops : []).filter((s) => s && typeof s.id === 'string' && typeof s.src === 'string');
  let index = 0;
  if (stops.length && config.initial !== undefined) {
    const byId = stops.findIndex((s) => s.id === config.initial);
    if (byId >= 0) index = byId;
    else if (Number.isInteger(config.initial)) index = Math.min(stops.length - 1, Math.max(0, config.initial));
  }

  const root = el('div', { class: 'time-slider', dataset: { role: 'time-slider' } });
  if (config.prompt) root.append(el('p', { class: 'ts-prompt', text: config.prompt }));
  const stage = el('div', { class: 'ts-stage' });
  const label = el('span', { class: 'ts-label', dataset: { role: 'time-label' } });
  const time = el('span', { class: 'ts-time', dataset: { role: 'time-time' } });
  const note = el('p', { class: 'ts-note', dataset: { role: 'time-note' } });
  const range = el('input', { class: 'ts-range', type: 'range', min: '0', max: String(Math.max(0, stops.length - 1)), step: '1', 'aria-label': '时刻', dataset: { role: 'time-slider' } });
  const presets = el('div', { class: 'ts-presets' });
  const presetBtns = stops.map((s, i) => {
    const b = el('button', { type: 'button', class: 'ts-btn', dataset: { role: 'time-preset', id: s.id } }, s.label || s.id);
    on(b, 'click', () => {
      index = i;
      render();
    });
    return b;
  });
  presets.append(...presetBtns);
  on(range, 'input', () => {
    if (!stops.length) return;
    index = Math.min(stops.length - 1, Math.max(0, Number(range.value) || 0));
    render();
  });
  root.append(stage, el('div', { class: 'ts-head' }, label, time), note, el('div', { class: 'ts-controls' }, range, presets));
  container.replaceChildren(root);

  function inManifest(src) {
    if (!Array.isArray(ctx.manifest) || !ctx.manifest.length) return true;
    return ctx.manifest.some((e) => e && e.file === src);
  }
  function placeholder() {
    const s = stops[index];
    stage.replaceChildren(el('div', { class: 'ts-placeholder', dataset: { role: 'time-placeholder' } }, `图片暂缺：${s ? s.alt || s.label || '' : ''}`));
  }

  function render() {
    if (!stops.length) {
      label.textContent = '—';
      time.textContent = '';
      note.textContent = '';
      range.disabled = true;
      presets.hidden = true;
      stage.replaceChildren(el('p', { class: 'ts-empty', text: '没有可用的时刻图片。' }));
      return;
    }
    const s = stops[index];
    label.textContent = s.label || s.id;
    time.textContent = s.time || '';
    note.textContent = s.note || '';
    range.value = String(index);
    presetBtns.forEach((b, i) => {
      if (i === index) b.dataset.current = 'true';
      else delete b.dataset.current;
    });
    if (!inManifest(s.src)) {
      placeholder();
      return;
    }
    const img = el('img', { class: 'ts-image', alt: s.alt || s.label || '', dataset: { role: 'time-image' } });
    img.addEventListener('error', () => {
      if (img.parentNode === stage) placeholder();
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
      return stops.length
        ? { index, id: stops[index].id, label: stops[index].label || stops[index].id, total: stops.length }
        : { index: -1, id: null, label: null, total: 0 };
    },
  };
}

register('time-slider', mount);

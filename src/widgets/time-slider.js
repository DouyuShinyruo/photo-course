// 时刻滑块。【阶段 3 · 3.2；重做 R22，docs/STAGES-2-6.md 11.3】
//
// config: {
//   prompt: '拖动时刻，看看光的方向、颜色和硬度怎么变',
//   stops: [
//     {
//       id, label, time, src, alt, note,
//       ev100: 15,                                                                  // 可省略：这一格的亮度，只用来显示
//       settings: { apertureLabel: 'f/8', shutterLabel: '1/250', isoLabel: '100' }, // 可省略：建议的拍摄参数，只用来显示，不参与任何计算
//     },
//   ],
//   initial: 'noon' | 下标（可省略，默认第一个）
//   goals: [...]   // 任务灯（goals.js），可省略
// }
// 行为：滑轨或时刻按钮切换真实照片，显示时刻名、时间和一段光线说明。图下面一行小字显示这一格的亮度和拍摄参数
//   （比如 “EV 15 · f/8 · 1/250 · ISO 100”；settings 按它自己的顺序显示，isoLabel 前面加 ISO），没给就不显示。
//   图加载不到显示占位框，不报错，时刻、参数和任务灯照常工作。
//   滑轨的输入用 requestAnimationFrame 合帧，一个动画帧最多换一次图；按钮点一下换一次。
//   每次切换后刷新任务面板（config.goals）。
// getState() → { index, id, label, total }   id 是当前格子的 id；空系列时 { index: -1, id: null, label: null, total: 0 }

import { el } from '../core/dom.js';
import { attachGoals } from './goals.js';
import { srcFor } from './local-images.js';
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
  .time-slider .ts-meta { margin: 0; font-family: var(--mono); font-size: 13px; color: var(--muted); }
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

/** 把一格的亮度和拍摄参数拼成一行小字，比如 “EV 15 · f/8 · 1/250 · ISO 100”。只用来显示，不参与任何计算。 */
function metaText(stop) {
  const parts = [];
  if (typeof stop.ev100 === 'number' && Number.isFinite(stop.ev100)) parts.push(`EV ${stop.ev100}`);
  const settings = stop.settings;
  if (settings && typeof settings === 'object') {
    for (const [key, value] of Object.entries(settings)) {
      if (value == null || value === '') continue;
      parts.push(key === 'isoLabel' ? `ISO ${value}` : String(value));
    }
  }
  return parts.join(' · ');
}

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

  let goalApi = null;
  let raf = 0;
  let dead = false;

  const root = el('div', { class: 'time-slider', dataset: { role: 'time-slider' } });
  if (config.prompt) root.append(el('p', { class: 'ts-prompt', text: config.prompt }));
  const stage = el('div', { class: 'ts-stage' });
  const meta = el('p', { class: 'ts-meta', dataset: { role: 'time-meta' } });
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
    schedule();
  });
  root.append(stage, meta, el('div', { class: 'ts-head' }, label, time), note, el('div', { class: 'ts-controls' }, range, presets));
  container.replaceChildren(root);

  function placeholder(s) {
    stage.replaceChildren(el('div', { class: 'ts-placeholder', dataset: { role: 'time-placeholder' } }, `图片暂缺：${s.alt || s.label || ''}`));
  }

  function render() {
    if (dead) return;
    // 按钮点一下就换图：排队等着的那一帧不用再换一次
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (!stops.length) {
      label.textContent = '—';
      time.textContent = '';
      note.textContent = '';
      meta.textContent = '';
      meta.hidden = true;
      range.disabled = true;
      presets.hidden = true;
      stage.replaceChildren(el('p', { class: 'ts-empty', text: '没有可用的时刻图片。' }));
      if (goalApi) goalApi.refresh();
      return;
    }
    const s = stops[index];
    label.textContent = s.label || s.id;
    time.textContent = s.time || '';
    note.textContent = s.note || '';
    meta.textContent = metaText(s);
    meta.hidden = meta.textContent === '';
    range.value = String(index);
    presetBtns.forEach((b, i) => {
      if (i === index) b.dataset.current = 'true';
      else delete b.dataset.current;
    });
    // 地址都经 srcFor 解析（认得 'local:<id>'）。没有地址直接显示占位框；有地址就交给 img，加载失败再换占位框
    const url = srcFor(s.src, ctx);
    if (!url) {
      placeholder(s);
    } else {
      const img = el('img', { class: 'ts-image', alt: s.alt || s.label || '', dataset: { role: 'time-image' } });
      img.addEventListener('error', () => {
        if (img.parentNode === stage) placeholder(s);
      }, { once: true, signal: ac.signal });
      stage.replaceChildren(img);
      img.src = url;
    }
    if (goalApi) goalApi.refresh();
  }

  /** 合帧：这一帧里滑轨动了多少次都只在下一个动画帧换一次图。 */
  function schedule() {
    if (raf || dead) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      render();
    });
  }

  /** 有图等着换时现在就换，读状态的人拿到的界面一定是最新的。 */
  function getState() {
    if (raf) render();
    return stops.length
      ? { index, id: stops[index].id, label: stops[index].label || stops[index].id, total: stops.length }
      : { index: -1, id: null, label: null, total: 0 };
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

register('time-slider', mount);

// 流程步骤。【阶段 4 · 4.1】
//
// config: { steps: [ { id, title, text } ], initial: 0 }
// 行为：步骤按钮 / 上一步 / 下一步切换，显示当前步骤详情与已访问数量。
// getState() → { index, id, total, visited }   visited 是看过的步骤数

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const CSS = `
  .workflow-steps { display: flex; flex-direction: column; gap: 10px; }
  .workflow-steps .ws-tabs { display: flex; flex-wrap: wrap; gap: 5px; }
  .workflow-steps .ws-tab { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 4px 12px; font-size: 13px; }
  .workflow-steps .ws-tab[data-current="true"] { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .workflow-steps .ws-card { border: 1px solid var(--line); border-radius: 8px; padding: 12px 16px; background: var(--paper); }
  .workflow-steps .ws-title { margin: 0 0 4px; font-weight: 700; font-size: 17px; }
  .workflow-steps .ws-text { margin: 0; }
  .workflow-steps .ws-foot { display: flex; align-items: center; gap: 10px; }
  .workflow-steps .ws-btn { border: 1px solid var(--line); background: var(--paper); border-radius: 8px; padding: 5px 12px; font-size: 14px; }
  .workflow-steps .ws-btn:disabled { opacity: 0.4; cursor: default; }
  .workflow-steps .ws-progress { font-size: 13px; color: var(--muted); margin-left: auto; }
  .workflow-steps .ws-empty { color: var(--muted); margin: 0; }
`;

function mount(container, config, ctx) {
  widgetStyle('workflow-steps', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const steps = (Array.isArray(config.steps) ? config.steps : []).filter((s) => s && typeof s.id === 'string');
  let index = 0;
  if (steps.length && config.initial !== undefined) {
    const byId = steps.findIndex((s) => s.id === config.initial);
    if (byId >= 0) index = byId;
    else if (Number.isInteger(config.initial)) index = Math.min(steps.length - 1, Math.max(0, config.initial));
  }
  const visited = new Set(steps.length ? [index] : []);

  const root = el('div', { class: 'workflow-steps', dataset: { role: 'workflow-steps' } });
  const tabs = el('div', { class: 'ws-tabs' });
  const stepBtns = steps.map((s, i) => {
    const b = el('button', { type: 'button', class: 'ws-tab', dataset: { role: 'step-btn', index: String(i) } }, `${i + 1}. ${s.title || s.id}`);
    on(b, 'click', () => {
      index = i;
      visited.add(i);
      render();
    });
    return b;
  });
  tabs.append(...stepBtns);
  const title = el('p', { class: 'ws-title', dataset: { role: 'step-title' } });
  const text = el('p', { class: 'ws-text', dataset: { role: 'step-text' } });
  const card = el('div', { class: 'ws-card' }, title, text);
  const prev = el('button', { type: 'button', class: 'ws-btn', dataset: { role: 'step-prev' } }, '← 上一步');
  const next = el('button', { type: 'button', class: 'ws-btn', dataset: { role: 'step-next' } }, '下一步 →');
  const progress = el('span', { class: 'ws-progress', dataset: { role: 'step-progress' } });
  const foot = el('div', { class: 'ws-foot' }, prev, next, progress);
  on(prev, 'click', () => {
    if (index > 0) {
      index -= 1;
      visited.add(index);
      render();
    }
  });
  on(next, 'click', () => {
    if (index < steps.length - 1) {
      index += 1;
      visited.add(index);
      render();
    }
  });
  root.append(tabs, card, foot);
  container.replaceChildren(root);

  function render() {
    if (!steps.length) {
      tabs.hidden = true;
      title.textContent = '';
      text.textContent = '';
      card.replaceChildren(el('p', { class: 'ws-empty', text: '还没有配置步骤。' }));
      prev.disabled = true;
      next.disabled = true;
      progress.textContent = '';
      return;
    }
    const s = steps[index];
    stepBtns.forEach((b, i) => {
      if (i === index) b.dataset.current = 'true';
      else delete b.dataset.current;
    });
    title.textContent = s.title || s.id;
    text.textContent = s.text || '';
    prev.disabled = index === 0;
    next.disabled = index === steps.length - 1;
    progress.textContent = `第 ${index + 1} / ${steps.length} 步 · 已看 ${visited.size} 步`;
  }

  render();
  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState() {
      return steps.length
        ? { index, id: steps[index].id, total: steps.length, visited: visited.size }
        : { index: -1, id: null, total: 0, visited: 0 };
    },
  };
}

register('workflow-steps', mount);

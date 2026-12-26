// 排序器。【阶段 6 · 6.3】
//
// config: { prompt, items: [ { id, src, alt } ], initialOrder: [id...] }
// 行为：按当前顺序显示缩略图卡片，每张可向左/向右移动一位；到头按钮变灰不动。
// getState() → { order: [id...] }

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const CSS = `
  .sequence-sorter { display: flex; flex-direction: column; gap: 10px; }
  .sequence-sorter .ss-prompt { font-weight: 600; margin: 0; }
  .sequence-sorter .ss-list { display: flex; flex-wrap: wrap; gap: 10px; padding: 4px 2px 8px; }
  .sequence-sorter .ss-item { flex: 0 0 148px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); overflow: hidden; display: flex; flex-direction: column; }
  .sequence-sorter .ss-thumb { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; display: block; background: #ddd; }
  .sequence-sorter .ss-meta { display: flex; align-items: center; gap: 4px; padding: 5px 6px; }
  .sequence-sorter .ss-num { font-family: var(--mono); font-weight: 700; font-size: 13px; min-width: 18px; }
  .sequence-sorter .ss-alt { flex: 1; font-size: 12px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sequence-sorter .ss-btn { width: 24px; height: 24px; padding: 0; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); font-size: 13px; line-height: 1; }
  .sequence-sorter .ss-btn:disabled { opacity: 0.3; cursor: default; }
  .sequence-sorter .ss-empty { color: var(--muted); margin: 0; }
`;

function mount(container, config, ctx) {
  widgetStyle('sequence-sorter', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const items = (Array.isArray(config.items) ? config.items : []).filter((it) => it && typeof it.id === 'string' && typeof it.src === 'string');
  const byId = new Map(items.map((it) => [it.id, it]));
  let order = items.map((it) => it.id);
  if (Array.isArray(config.initialOrder)) {
    const wanted = config.initialOrder.filter((id) => byId.has(id));
    const rest = order.filter((id) => !wanted.includes(id));
    if (wanted.length === items.length) order = wanted;
    else order = wanted.concat(rest);
  }

  const root = el('div', { class: 'sequence-sorter', dataset: { role: 'sequence-sorter' } });
  if (config.prompt) root.append(el('p', { class: 'ss-prompt', text: config.prompt }));
  const list = el('div', { class: 'ss-list', dataset: { role: 'seq-order' } });
  root.append(list);
  container.replaceChildren(root);

  function move(id, dir) {
    const i = order.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    render();
  }

  on(list, 'click', (e) => {
    const btn = e.target.closest('button[data-role]');
    if (!btn) return;
    const id = btn.dataset.id;
    if (btn.dataset.role === 'seq-left') move(id, -1);
    else if (btn.dataset.role === 'seq-right') move(id, 1);
  });

  function render() {
    if (!order.length) {
      list.replaceChildren(el('p', { class: 'ss-empty', text: '还没有可排序的照片。' }));
      return;
    }
    const cards = order.map((id, i) => {
      const it = byId.get(id);
      const left = el('button', { type: 'button', class: 'ss-btn', dataset: { role: 'seq-left', id }, 'aria-label': '向左移一位' }, '←');
      const right = el('button', { type: 'button', class: 'ss-btn', dataset: { role: 'seq-right', id }, 'aria-label': '向右移一位' }, '→');
      left.disabled = i === 0;
      right.disabled = i === order.length - 1;
      const img = el('img', { class: 'ss-thumb', alt: it.alt || id });
      img.src = ctx.assetUrl(it.src);
      return el(
        'div',
        { class: 'ss-item', dataset: { role: 'seq-item', id } },
        img,
        el('div', { class: 'ss-meta' }, el('span', { class: 'ss-num', text: String(i + 1) }), el('span', { class: 'ss-alt', text: it.alt || id }), left, right),
      );
    });
    list.replaceChildren(...cards);
  }

  render();
  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState() {
      return { order: order.slice() };
    },
  };
}

register('sequence-sorter', mount);

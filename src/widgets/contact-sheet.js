// 联系表。【阶段 6 · 6.2】
//
// config: { title, images: [ { id, src, alt } ], columns: 4 }
// 行为：缩略图网格，每张可以切换保留/舍弃（初始全部保留）；点“生成联系表”把保留的照片排成带编号的单张表
// （画在 canvas 上）。改选择后已生成的表作废，需要重新生成；一张都不保留时提示不能生成。
// getState() → { kept: [id...], total, generated }

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const CELL_W = 160;
const CELL_H = 107;
const LABEL_H = 24;
const GAP = 10;
const PAD = 16;

const CSS = `
  .contact-sheet { display: flex; flex-direction: column; gap: 10px; }
  .contact-sheet .cs-title { margin: 0; font-size: 17px; }
  .contact-sheet .cs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
  .contact-sheet .cs-card { border: 1px solid var(--line); border-radius: 8px; overflow: hidden; background: var(--paper); display: flex; flex-direction: column; }
  .contact-sheet .cs-card[data-kept="false"] { opacity: 0.55; }
  .contact-sheet .cs-thumb { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; display: block; background: #ddd; }
  .contact-sheet .cs-meta { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 5px 8px; font-size: 12px; }
  .contact-sheet .cs-alt { color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .contact-sheet .cs-toggle { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 2px 9px; font-size: 12px; white-space: nowrap; }
  .contact-sheet .cs-toggle[data-kept="true"] { background: #e6f4ec; border-color: var(--c-ec); color: #17573a; font-weight: 600; }
  .contact-sheet .cs-toggle[data-kept="false"] { color: var(--muted); }
  .contact-sheet .cs-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
  .contact-sheet .cs-btn { border: 1px solid var(--accent); background: var(--accent); color: #fff; border-radius: 8px; padding: 6px 14px; font-size: 14px; }
  .contact-sheet .cs-status { font-size: 14px; color: var(--muted); }
  .contact-sheet .cs-canvas { display: block; max-width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px; background: #fff; }
  .contact-sheet .cs-empty { color: var(--muted); margin: 0; }
`;

function mount(container, config, ctx) {
  widgetStyle('contact-sheet', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const images = (Array.isArray(config.images) ? config.images : []).filter((im) => im && typeof im.id === 'string' && typeof im.src === 'string');
  const columns = Math.max(1, Math.min(6, Number(config.columns) || 4));
  const kept = new Set(images.map((im) => im.id));
  let generated = false;
  const loaded = new Map();

  const root = el('div', { class: 'contact-sheet', dataset: { role: 'contact-sheet' } });
  if (config.title) root.append(el('h3', { class: 'cs-title', text: config.title }));
  const grid = el('div', { class: 'cs-grid' });
  const status = el('span', { class: 'cs-status', dataset: { role: 'cs-status' } });
  const genBtn = el('button', { type: 'button', class: 'cs-btn', dataset: { role: 'cs-generate' } }, '生成联系表');
  const bar = el('div', { class: 'cs-bar' }, genBtn, status);
  const canvasBox = el('div', { class: 'cs-sheet' });
  root.append(grid, bar, canvasBox);
  container.replaceChildren(root);

  for (const im of images) {
    const img = el('img', { class: 'cs-thumb', alt: im.alt || im.id, loading: 'lazy' });
    img.src = ctx.assetUrl(im.src);
    loaded.set(im.id, img);
    const toggle = el('button', { type: 'button', class: 'cs-toggle', dataset: { role: 'cs-toggle', id: im.id } }, '已保留');
    const card = el(
      'div',
      { class: 'cs-card', dataset: { role: 'cs-item', id: im.id } },
      img,
      el('div', { class: 'cs-meta' }, el('span', { class: 'cs-alt', text: im.alt || im.id }), toggle),
    );
    grid.append(card);
  }
  if (!images.length) grid.append(el('p', { class: 'cs-empty', text: '还没有可用的照片。' }));

  on(grid, 'click', (e) => {
    const btn = e.target.closest('[data-role="cs-toggle"]');
    if (!btn) return;
    const id = btn.dataset.id;
    if (kept.has(id)) kept.delete(id);
    else kept.add(id);
    generated = false;
    canvasBox.replaceChildren();
    render();
  });

  function keptIds() {
    return images.filter((im) => kept.has(im.id)).map((im) => im.id);
  }

  function drawSheet() {
    const ids = keptIds();
    if (!ids.length) return false;
    const rows = Math.ceil(ids.length / columns);
    const W = PAD * 2 + columns * CELL_W + (columns - 1) * GAP;
    const H = PAD * 2 + rows * (CELL_H + LABEL_H) + (rows - 1) * GAP;
    const canvas = el('canvas', { class: 'cs-canvas', width: W, height: H, dataset: { role: 'cs-canvas' } });
    const g = canvas.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    g.textBaseline = 'middle';
    ids.forEach((id, i) => {
      const col = i % columns;
      const row = Math.floor(i / columns);
      const x = PAD + col * (CELL_W + GAP);
      const y = PAD + row * (CELL_H + LABEL_H + GAP);
      g.fillStyle = '#ece9e1';
      g.fillRect(x, y, CELL_W, CELL_H);
      const img = loaded.get(id);
      if (img && img.complete && img.naturalWidth > 0) {
        g.drawImage(img, x, y, CELL_W, CELL_H);
      } else {
        g.fillStyle = '#66707a';
        g.font = '12px system-ui, sans-serif';
        g.fillText('加载中…', x + CELL_W / 2 - 22, y + CELL_H / 2);
      }
      g.strokeStyle = '#d9d5cc';
      g.lineWidth = 1;
      g.strokeRect(x + 0.5, y + 0.5, CELL_W - 1, CELL_H - 1);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.fillRect(x + 2, y + 2, 22, 15);
      g.fillStyle = '#1f2328';
      g.font = 'bold 12px ui-monospace, Consolas, monospace';
      g.fillText(String(i + 1).padStart(2, '0'), x + 5, y + 11);
      g.fillStyle = '#1f2328';
      g.font = '12px system-ui, sans-serif';
      const im = images.find((x2) => x2.id === id);
      const label = (im && im.alt) || id;
      g.fillText(label.length > 16 ? label.slice(0, 15) + '…' : label, x, y + CELL_H + 12);
    });
    canvasBox.replaceChildren(canvas);
    return true;
  }

  on(genBtn, 'click', () => {
    if (!keptIds().length) {
      generated = false;
      canvasBox.replaceChildren();
      render('至少保留一张照片才能生成联系表。');
      return;
    }
    generated = drawSheet();
    render();
  });

  function render(message) {
    for (const card of grid.querySelectorAll('[data-role="cs-item"]')) {
      const id = card.dataset.id;
      const isKept = kept.has(id);
      card.dataset.kept = String(isKept);
      const btn = card.querySelector('[data-role="cs-toggle"]');
      if (btn) {
        btn.dataset.kept = String(isKept);
        btn.textContent = isKept ? '已保留' : '已舍弃';
      }
    }
    status.textContent = message || `已保留 ${keptIds().length} / ${images.length} 张`;
  }

  render();
  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState() {
      return { kept: keptIds(), total: images.length, generated };
    },
  };
}

register('contact-sheet', mount);

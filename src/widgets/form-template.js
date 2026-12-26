// 表单模板。【阶段 6 · 6.1 提案 / 6.4 陈述】
//
// config: {
//   title: '选题与提案', prompt: '…',
//   fields: [ { id, label, placeholder, multiline, rows } ],
//   example: { id: '示例文字', ... },
//   minChars: 40, maxChars: 260 // 可选，按非空白字符数
// }
// 行为：输入/文本域实时统计字数与已填项；“填入示例”“清空”按钮；满足字数与全部填写时提示“可以了”。
// 内容只保存在当前页面（不写 localStorage，避免改动进度存储形状）。
// getState() → { values, filled, total, chars, ok }

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const CSS = `
  .form-template { display: flex; flex-direction: column; gap: 10px; }
  .form-template .ft-title { margin: 0; font-size: 18px; }
  .form-template .ft-prompt { margin: 0; color: var(--muted); font-size: 14px; }
  .form-template .ft-field { display: flex; flex-direction: column; gap: 3px; }
  .form-template .ft-label { font-size: 14px; font-weight: 600; }
  .form-template .ft-input { width: 100%; font: inherit; font-size: 15px; padding: 7px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); color: var(--ink); }
  .form-template textarea.ft-input { resize: vertical; min-height: 68px; }
  .form-template .ft-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
  .form-template .ft-count { font-family: var(--mono); font-size: 13px; color: var(--muted); }
  .form-template .ft-status { font-size: 14px; font-weight: 600; }
  .form-template .ft-status[data-ok="true"] { color: var(--c-ec); }
  .form-template .ft-status[data-ok="false"] { color: var(--c-meter); }
  .form-template .ft-btn { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 4px 12px; font-size: 13px; }
`;

function mount(container, config, ctx) {
  widgetStyle('form-template', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const fields = (Array.isArray(config.fields) ? config.fields : []).filter((f) => f && typeof f.id === 'string');
  const minChars = Math.max(0, Number(config.minChars) || 0);
  const maxChars = Math.max(0, Number(config.maxChars) || 0);
  const values = {};
  for (const f of fields) values[f.id] = '';

  const root = el('div', { class: 'form-template', dataset: { role: 'form-template' } });
  if (config.title) root.append(el('h3', { class: 'ft-title', text: config.title }));
  if (config.prompt) root.append(el('p', { class: 'ft-prompt', text: config.prompt }));

  const inputs = {};
  for (const f of fields) {
    const tag = f.multiline ? 'textarea' : 'input';
    const attrs = {
      class: 'ft-input',
      dataset: { role: 'form-field', field: f.id },
      placeholder: f.placeholder || '',
      'aria-label': f.label || f.id,
    };
    if (f.multiline && f.rows) attrs.rows = String(f.rows);
    else if (!f.multiline) attrs.type = 'text';
    const input = el(tag, attrs);
    on(input, 'input', () => {
      values[f.id] = input.value;
      updateStats();
    });
    inputs[f.id] = input;
    root.append(el('label', { class: 'ft-field' }, el('span', { class: 'ft-label', text: f.label || f.id }), input));
  }

  const count = el('span', { class: 'ft-count', dataset: { role: 'form-count' } });
  const status = el('span', { class: 'ft-status', dataset: { role: 'form-status' } });
  const exampleBtn = el('button', { type: 'button', class: 'ft-btn', dataset: { role: 'form-example' } }, '填入示例');
  const clearBtn = el('button', { type: 'button', class: 'ft-btn', dataset: { role: 'form-clear' } }, '清空');
  const bar = el('div', { class: 'ft-bar' }, exampleBtn, clearBtn, count, status);
  root.append(bar);
  container.replaceChildren(root);

  on(exampleBtn, 'click', () => {
    const ex = config.example || {};
    for (const f of fields) {
      values[f.id] = typeof ex[f.id] === 'string' ? ex[f.id] : '';
      inputs[f.id].value = values[f.id];
    }
    updateStats();
  });
  on(clearBtn, 'click', () => {
    for (const f of fields) {
      values[f.id] = '';
      inputs[f.id].value = '';
    }
    updateStats();
  });

  function compute() {
    const vals = {};
    let filled = 0;
    let text = '';
    for (const f of fields) {
      const v = String(values[f.id] || '');
      vals[f.id] = v;
      if (v.trim() !== '') filled += 1;
      text += v;
    }
    const chars = Array.from(text.replace(/\s+/g, '')).length;
    const ok = fields.length > 0 && filled === fields.length && chars >= minChars && (!maxChars || chars <= maxChars);
    return { values: vals, filled, total: fields.length, chars, ok };
  }

  function updateStats() {
    const s = compute();
    const range = maxChars ? `${minChars}–${maxChars}` : `${minChars}+`;
    count.textContent = `字数 ${s.chars}（要求 ${range}）· 已填 ${s.filled} / ${s.total} 项`;
    status.dataset.ok = String(s.ok);
    if (!fields.length) status.textContent = '还没有配置要填的项。';
    else if (s.chars > maxChars && maxChars) status.textContent = `字太多了，删到 ${maxChars} 字以内。`;
    else if (s.filled < s.total) status.textContent = `还差 ${s.total - s.filled} 项没填。`;
    else if (s.chars < minChars) status.textContent = `再写一点（还差 ${minChars - s.chars} 字）。`;
    else status.textContent = '可以了。';
  }

  updateStats();
  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState: compute,
  };
}

register('form-template', mount);

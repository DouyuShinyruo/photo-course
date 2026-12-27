// 表单模板。【重做 R18，docs/STAGES-2-6.md 11.3】阶段 6 · 6.1 提案 / 6.4 陈述
//
// config: {
//   title: '选题与提案', prompt: '…',
//   fields: [ { id, label, placeholder, multiline, rows } ],
//   example: { id: '示例文字', ... },
//   minChars: 40, maxChars: 260,          // 可选，按非空白字符数
//   draftKey: '6-1-proposal/proposal',    // 可选，草稿键；省略时是 `${ctx.lesson.id}/${ctx.widgetId}`
//   related: { key, title, labels? },     // 可选，表单上方的一块只读摘要（见下）
//   goals: [...],                         // 任务灯（goals.js）
// }
// 行为：
//   输入/文本域实时统计字数与已填项；“填入示例”“清空”按钮；满足字数与全部填写时提示“可以了”。
//   草稿：停笔 300 毫秒写一次；输入框离开焦点（change）时立刻写；“填入示例”“清空”点了立刻写；
//     组件卸载时把还没写的写下去（切到别的课再回来，最后一个字也在）。挂载时回填，回填后刷新字数和“可以了”。
//     值的形状固定是 { values: { 栏目 id: 文字 } }：别的课按同一个键读它（6.4 的 related 摘要、6.4 的小册子），不要改。
//   “复制文字”：各栏拼成“栏名：内容”，一栏一行，空栏写“（还没写）”。先 navigator.clipboard.writeText，
//     不行再用临时 textarea + document.execCommand('copy')，都不行就把文字摆出来让人手动全选复制，状态记成没复制成。
//   related：显示另一份草稿（键 related.key）每一栏“栏名：内容”的前 40 个字。栏名从 related.labels（{ 栏目 id: 栏名 }）取，
//     没给就取本表单里同 id 那一栏的名字，再没有就只显示内容。那份草稿还没有、或每一栏都是空的：显示“（还没写）”。只能看，不能改。
// getState() → { values, filled, total, chars, ok, saved, copied }
//   saved   当前内容都已经写进草稿了是 true（刚挂载、还没动过时也是 true：没有要存的改动）；
//           还有改动在等 300 毫秒、或者刚才没写进去（浏览器不让存）是 false
//   copied  点过“复制文字”并且复制成功了是 true；之后再改动文字回到 false。不存草稿，所以换一课回来是 false
// 钩子（data-role）：
//   form-field（data-field）、form-example、form-clear、form-copy、form-count、form-status、
//   form-save（存草稿的状态）、form-copy-status（复制的结果）、form-related（只读摘要）、
//   form-copy-text（复制不成时才出现的手动复制框）

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';
import { attachGoals } from './goals.js';
import { loadDraft, saveDraft } from './persist.js';

const SAVE_DELAY = 300;
const SUMMARY_CHARS = 40;
const EMPTY_TEXT = '（还没写）';

const CSS = `
  .form-template { display: flex; flex-direction: column; gap: 10px; }
  .form-template .ft-title { margin: 0; font-size: 18px; }
  .form-template .ft-prompt { margin: 0; color: var(--muted); font-size: 14px; }
  .form-template .ft-related { border: 1px solid var(--line); border-left: 4px solid var(--accent); border-radius: 0 var(--radius) var(--radius) 0; background: #f6f8fa; padding: 10px 14px; font-size: 14px; line-height: 1.6; }
  .form-template .ft-related-title { margin: 0 0 4px; font-weight: 600; color: var(--accent); }
  .form-template .ft-related-list { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; color: var(--muted); }
  .form-template .ft-related-label { color: var(--ink); font-weight: 600; }
  .form-template .ft-related-empty { margin: 0; color: var(--muted); }
  .form-template .ft-field { display: flex; flex-direction: column; gap: 3px; }
  .form-template .ft-label { font-size: 14px; font-weight: 600; }
  .form-template .ft-input { width: 100%; font: inherit; font-size: 15px; padding: 7px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); color: var(--ink); box-sizing: border-box; }
  .form-template textarea.ft-input { resize: vertical; min-height: 68px; }
  .form-template .ft-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
  .form-template .ft-count { font-family: var(--mono); font-size: 13px; color: var(--muted); }
  .form-template .ft-status { font-size: 14px; font-weight: 600; }
  .form-template .ft-status[data-ok="true"] { color: var(--c-ec); }
  .form-template .ft-status[data-ok="false"] { color: var(--c-meter); }
  .form-template .ft-btn { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 4px 12px; font-size: 13px; color: var(--ink); cursor: pointer; }
  .form-template .ft-btn:hover { border-color: var(--accent); color: var(--accent); }
  .form-template .ft-save { font-size: 13px; color: var(--muted); }
  .form-template .ft-save[data-state="saved"] { color: var(--c-ec); }
  .form-template .ft-save[data-state="error"] { color: var(--c-meter); }
  .form-template .ft-copy-status { font-size: 14px; font-weight: 600; color: var(--c-ec); }
  .form-template .ft-copy-status[data-ok="false"] { color: var(--c-meter); }
  .form-template .ft-copy-text { width: 100%; font: inherit; font-size: 14px; line-height: 1.6; padding: 8px 10px; border: 1px solid var(--c-meter); border-radius: 8px; background: var(--paper); color: var(--ink); min-height: 96px; box-sizing: border-box; }
  /* 老办法复制用的临时文本框：挪到屏幕外，不参与排版 */
  .form-template .ft-copy-tmp { position: fixed; left: -9999px; top: 0; opacity: 0; }
  @media print {
    .form-template { break-inside: avoid; }
    .form-template .ft-btn, .form-template .ft-save, .form-template .ft-copy-status { display: none; }
  }
`;

/** 去掉所有空白以后的字数。“可以了”和小册子里的陈述字数用的是同一个算法。 */
const countChars = (text) => Array.from(String(text || '').replace(/\s+/g, '')).length;

/** 草稿里的 values。草稿不是 { values: { … } } 这个形状时返回 null。 */
function draftValues(draft) {
  const v = draft && typeof draft === 'object' && !Array.isArray(draft) ? draft.values : null;
  return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
}

/** 文字的前 n 个字，多了在后面加省略号。 */
function head(text, n) {
  const chars = Array.from(text);
  return chars.length > n ? chars.slice(0, n).join('') + '…' : text;
}

function mount(container, config, ctx) {
  widgetStyle('form-template', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const fields = (Array.isArray(config.fields) ? config.fields : []).filter((f) => f && typeof f.id === 'string');
  const minChars = Math.max(0, Number(config.minChars) || 0);
  const maxChars = Math.max(0, Number(config.maxChars) || 0);
  // 草稿按“哪一课的哪一段”存；课文可以另指一个键，让别的课也读得到（6.1 写的提案给 6.4 用）
  const lessonId = ctx && ctx.lesson && ctx.lesson.id;
  const draftKey =
    typeof config.draftKey === 'string' && config.draftKey
      ? config.draftKey
      : lessonId
        ? `${lessonId}/${ctx.widgetId || 'form-template'}`
        : null;

  const values = {};
  for (const f of fields) values[f.id] = '';
  // 回填：草稿里有这一栏就用草稿的，没有的留空
  const stored = draftValues(draftKey ? loadDraft(draftKey) : null);
  if (stored) {
    for (const f of fields) if (typeof stored[f.id] === 'string') values[f.id] = stored[f.id];
  }

  let dirty = false; // 有改动还没写进草稿
  let saved = true;
  let saveFailed = false;
  let copyOutcome = null; // null 还没点过复制；true 复制成了；false 两条路都没复制成
  let saveTimer = null;
  let goals = null;

  const root = el('div', { class: 'form-template', dataset: { role: 'form-template' } });
  if (config.title) root.append(el('h3', { class: 'ft-title', text: config.title }));
  if (config.prompt) root.append(el('p', { class: 'ft-prompt', text: config.prompt }));
  if (config.related) root.append(buildRelated(config.related));

  function buildRelated(rel) {
    const box = el('section', { class: 'ft-related', dataset: { role: 'form-related' } });
    if (typeof rel.title === 'string' && rel.title) {
      box.setAttribute('aria-label', rel.title);
      box.append(el('p', { class: 'ft-related-title', text: rel.title }));
    }
    const theirs = draftValues(typeof rel.key === 'string' && rel.key ? loadDraft(rel.key) : null) || {};
    const labels = rel.labels && typeof rel.labels === 'object' && !Array.isArray(rel.labels) ? rel.labels : {};
    const rows = Object.entries(theirs).map(([id, raw]) => {
      const text = typeof raw === 'string' ? raw.trim() : '';
      const label = typeof labels[id] === 'string' && labels[id] ? labels[id] : (fields.find((f) => f.id === id) || {}).label || '';
      return { text, node: el('li', {}, label ? el('span', { class: 'ft-related-label', text: `${label}：` }) : null, text ? head(text, SUMMARY_CHARS) : EMPTY_TEXT) };
    });
    // 那份草稿还没有、或者每一栏都是空的：只说一句“还没写”，不列空的栏目
    if (!rows.some((r) => r.text)) {
      box.append(el('p', { class: 'ft-related-empty', text: EMPTY_TEXT }));
    } else {
      box.append(el('ul', { class: 'ft-related-list' }, rows.map((r) => r.node)));
    }
    return box;
  }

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
    input.value = values[f.id];
    on(input, 'input', () => {
      if (values[f.id] === input.value) return;
      values[f.id] = input.value;
      copyOutcome = null;
      scheduleSave();
      updateStats();
    });
    // 离开输入框就不用再等 300 毫秒了
    on(input, 'change', () => flushSave(true));
    inputs[f.id] = input;
    root.append(el('label', { class: 'ft-field' }, el('span', { class: 'ft-label', text: f.label || f.id }), input));
  }

  const count = el('span', { class: 'ft-count', dataset: { role: 'form-count' } });
  const status = el('span', { class: 'ft-status', dataset: { role: 'form-status' }, 'aria-live': 'polite' });
  const saveState = el('span', { class: 'ft-save', dataset: { role: 'form-save' } });
  const copyStatus = el('span', { class: 'ft-copy-status', dataset: { role: 'form-copy-status' }, 'aria-live': 'polite' });
  const exampleBtn = el('button', { type: 'button', class: 'ft-btn', dataset: { role: 'form-example' } }, '填入示例');
  const clearBtn = el('button', { type: 'button', class: 'ft-btn', dataset: { role: 'form-clear' } }, '清空');
  const copyBtn = el('button', { type: 'button', class: 'ft-btn', dataset: { role: 'form-copy' } }, '复制文字');
  const bar = el('div', { class: 'ft-bar' }, exampleBtn, clearBtn, copyBtn, count, status, saveState, copyStatus);
  // 两条路都复制不成时才摆出来，让人自己全选复制
  const copyBox = el('textarea', { class: 'ft-copy-text', dataset: { role: 'form-copy-text' }, readonly: true, hidden: true, 'aria-label': '要复制的文字' });
  root.append(bar, copyBox);
  container.replaceChildren(root);

  const snapshot = () => ({ values: Object.fromEntries(fields.map((f) => [f.id, String(values[f.id] || '')])) });

  function scheduleSave() {
    dirty = true;
    saved = false;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => flushSave(true), SAVE_DELAY);
  }

  /** 立刻写一次草稿。 */
  function write() {
    clearTimeout(saveTimer);
    saveTimer = null;
    const ok = draftKey ? saveDraft(draftKey, snapshot()) : false;
    dirty = false;
    saved = ok;
    saveFailed = !ok;
  }

  /** 把等着写的改动写下去。render 为 false 时只写草稿、不碰界面（卸载的时候用）。 */
  function flushSave(render) {
    if (!dirty) return;
    write();
    if (render) updateStats();
  }

  function setAll(next) {
    for (const f of fields) {
      values[f.id] = next[f.id];
      inputs[f.id].value = next[f.id];
    }
    copyOutcome = null;
    write();
    updateStats();
  }

  on(exampleBtn, 'click', () => {
    const ex = config.example || {};
    setAll(Object.fromEntries(fields.map((f) => [f.id, typeof ex[f.id] === 'string' ? ex[f.id] : ''])));
  });
  on(clearBtn, 'click', () => setAll(Object.fromEntries(fields.map((f) => [f.id, '']))));

  function copyText() {
    return fields.map((f) => `${f.label || f.id}：${String(values[f.id] || '').trim() || EMPTY_TEXT}`).join('\n');
  }

  /** 两条路都试过。哪条都不行返回 false，不抛错。 */
  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // 浏览器不让用 Clipboard API：换下面的老办法
    }
    try {
      const tmp = el('textarea', { class: 'ft-copy-tmp', readonly: true, tabindex: '-1', 'aria-hidden': 'true' });
      tmp.value = text;
      root.append(tmp);
      tmp.select();
      const ok = document.execCommand('copy');
      tmp.remove();
      if (ok) return true;
    } catch {
      // 老办法也不行：交给调用的人去提示
    }
    return false;
  }

  on(copyBtn, 'click', async () => {
    const text = copyText();
    const ok = await copyToClipboard(text);
    // 复制是异步的：等它的时候组件可能已经卸了，卸了就不再碰界面
    if (ac.signal.aborted) return;
    copyOutcome = ok;
    copyBox.value = ok ? '' : text;
    copyBox.hidden = ok;
    if (!ok) {
      copyBox.focus();
      copyBox.select();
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
    const chars = countChars(text);
    const ok = fields.length > 0 && filled === fields.length && chars >= minChars && (!maxChars || chars <= maxChars);
    return { values: vals, filled, total: fields.length, chars, ok, saved, copied: copyOutcome === true };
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
    // 存草稿的提示：什么都没写时不提示；等着写、写进去了、写不进去各一种
    const hasText = fields.some((f) => String(values[f.id] || '').trim() !== '');
    if (!saved && !saveFailed) {
      saveState.dataset.state = 'pending';
      saveState.textContent = '正在存草稿…';
    } else if (saveFailed) {
      saveState.dataset.state = 'error';
      saveState.textContent = '草稿存不下来，请复制文字自己保存。';
    } else {
      saveState.dataset.state = 'saved';
      saveState.textContent = hasText ? '已存草稿。' : '';
    }
    copyStatus.textContent = copyOutcome === true ? '已复制。' : copyOutcome === false ? '请手动全选复制。' : '';
    copyStatus.dataset.ok = String(copyOutcome === true);
    if (goals) goals.refresh();
  }

  function getState() {
    return compute();
  }

  goals = attachGoals(root, config, ctx, getState);
  updateStats();

  return {
    destroy() {
      // 停笔不到 300 毫秒的字也要留住：先写草稿，再停定时器。这一步不碰界面
      flushSave(false);
      clearTimeout(saveTimer);
      ac.abort();
      container.replaceChildren();
    },
    getState,
  };
}

register('form-template', mount);

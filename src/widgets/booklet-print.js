// 小册子。【重做 R18，docs/STAGES-2-6.md 11.3】阶段 6 · 6.4 陈述与输出
// 把封面、精选的照片和陈述排成一本小册子，可以打印成 PDF。
//
// config: {
//   title: '醒来之前',                 封面上的标题
//   statementKey: '6-4-statement-export/statement',   陈述草稿的键（form-template 写的 { values }）：陈述页放它第一栏的全文
//   proposalKey: '6-1-proposal/proposal',             提案草稿的键：封面放它第一栏的前 30 个字
//   min: 8, max: 12,                   照片页数的范围
//   goals: [...],                      任务灯（goals.js）
// }
// 行为：
//   “导入照片”可以多选，导入后按文件名排序，一页一张；再导一次是接着往后加；“清空”把照片都拿掉。
//   页面顺序固定：封面 → 照片页 → 陈述页，没有照片时就是封面和陈述两页。
//   草稿在挂载时读；导入、清空、打印时再读一次（同一课里的陈述表单可能刚改过）。
//   “打印 / 存成 PDF”调 window.print()。打印样式在下面 @media print 里：页面上只看得见小册子，A4 横向，一页一张纸。
//   照片页用的是条目的缩略图（thumb，长边 360 像素）：打印质量不是这一课的重点，这里只管版面和顺序。
//   照片只在页面的内存里（local-images.js），刷新页面就没了；小册子不把照片名单存成草稿。
// getState() → { pages, statementChars, hasTitle, ready }
//   pages          照片页数
//   statementChars 陈述的非空白字符数
//   hasTitle       封面上有提案的文字
//   ready          min ≤ pages ≤ max，且 150 ≤ statementChars ≤ 250
// 钩子（data-role）：
//   booklet-import、booklet-clear、booklet-print、booklet-status、
//   booklet-page（data-kind="cover | photo | statement"；照片页带 data-name=文件名）

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';
import { attachGoals } from './goals.js';
import { loadDraft } from './persist.js';
import { pickImages, srcFor } from './local-images.js';

const STATEMENT_MIN = 150;
const STATEMENT_MAX = 250;
const COVER_CHARS = 30;
const DEFAULT_MIN = 8;
const DEFAULT_MAX = 12;
const EMPTY_TEXT = '（还没写）';
// 相机给的文件名多半带序号：按数字排，IMG_2 排在 IMG_10 前面
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** 去掉所有空白以后的字数，和表单里“可以了”的算法一样。 */
const countChars = (text) => Array.from(String(text || '').replace(/\s+/g, '')).length;

/** 草稿第一栏的文字。草稿不是 { values: { … } } 这个形状时是空串。 */
function firstField(draft) {
  const values = draft && typeof draft === 'object' && !Array.isArray(draft) && draft.values;
  if (!values || typeof values !== 'object' || Array.isArray(values)) return '';
  const first = Object.keys(values)[0];
  const text = first === undefined ? '' : values[first];
  return typeof text === 'string' ? text.trim() : '';
}

/** 文字的前 n 个字，多了在后面加省略号。 */
function head(text, n) {
  const chars = Array.from(text);
  return chars.length > n ? chars.slice(0, n).join('') + '…' : text;
}

const CSS = `
  .booklet-print { display: flex; flex-direction: column; gap: 12px; }
  .booklet-print .bp-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
  .booklet-print .bp-btn { font: inherit; font-size: 14px; line-height: 1.4; min-height: 36px; padding: 5px 14px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); color: var(--ink); cursor: pointer; }
  .booklet-print .bp-btn:hover { border-color: var(--accent); color: var(--accent); }
  .booklet-print .bp-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .booklet-print .bp-btn:disabled { opacity: 0.6; cursor: default; }
  .booklet-print .bp-btn[data-role="booklet-import"] { border-color: var(--accent); background: var(--accent); color: var(--accent-ink); }
  .booklet-print .bp-btn[data-role="booklet-import"]:hover { color: var(--accent-ink); opacity: 0.9; }
  .booklet-print .bp-status { margin: 0; font-size: 14px; line-height: 1.6; color: var(--muted); font-variant-numeric: tabular-nums; }
  .booklet-print .bp-status[data-ready="true"] { color: var(--c-ec); font-weight: 600; }
  .booklet-print .bp-book { display: grid; gap: 16px; }
  .booklet-print .bp-page { position: relative; width: 100%; aspect-ratio: 297 / 210; box-sizing: border-box; border: 1px solid var(--line); border-radius: 6px; background: #fff; overflow: hidden; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08); break-inside: avoid; }
  .booklet-print .bp-page-num { position: absolute; left: 10px; top: 6px; font-family: var(--mono); font-size: 12px; color: var(--muted); }
  .booklet-print .bp-cover { display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 8px; padding: 8%; text-align: center; }
  .booklet-print .bp-cover-title { margin: 0; font-size: clamp(20px, 4.5vw, 34px); line-height: 1.3; }
  .booklet-print .bp-cover-sub { margin: 0; font-size: 14px; line-height: 1.6; color: var(--muted); max-width: 60ch; }
  .booklet-print .bp-cover-year { margin: 0; font-size: 14px; color: var(--muted); }
  .booklet-print .bp-photo-img { display: block; width: 100%; height: 100%; object-fit: contain; padding: 5%; box-sizing: border-box; }
  .booklet-print .bp-placeholder { position: absolute; inset: 5%; border: 2px dashed var(--line); border-radius: 6px; display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 14px; }
  .booklet-print .bp-statement { display: flex; align-items: center; justify-content: center; padding: 8% 12%; }
  .booklet-print .bp-statement-text { margin: 0; font-size: 15px; line-height: 2; max-width: 64ch; white-space: pre-wrap; }
  .booklet-print .bp-statement-text[data-empty="true"], .booklet-print .bp-cover-sub:empty { color: var(--muted); }
  @media (max-width: 480px) {
    .booklet-print .bp-cover-sub, .booklet-print .bp-statement-text { font-size: 13px; }
  }
  @media print {
    @page { size: A4 landscape; margin: 0; }
    html, body { margin: 0; padding: 0; }
    /* 经典写法：页面上其余的东西都看不见，只留小册子和它的后代 */
    body * { visibility: hidden; }
    .booklet-print, .booklet-print * { visibility: visible; }
    /* 小册子要落到第一页的左上角。absolute 是相对最近的设了定位的祖先（课文页里是 .section[data-role-section]，
       优先级 0,2,0），所以这里得用 !important 才压得过课文样式；这条只在打印时、只对小册子的祖先起作用 */
    body :has(.booklet-print) { position: static !important; }
    /* 看不见的东西还占着高度，会在小册子后面多出几页空白：不是小册子祖先的元素干脆不排 */
    body *:not(.booklet-print):not(.booklet-print *):not(:has(.booklet-print)) { display: none; }
    .booklet-print { position: absolute; left: 0; top: 0; width: 297mm; margin: 0; padding: 0; }
    /* 操作条、状态、页码和任务面板是给屏幕看的，不上纸 */
    .booklet-print .bp-bar, .booklet-print .bp-status, .booklet-print .bp-page-num, .booklet-print .goal-panel { display: none; }
    .booklet-print .bp-book { display: block; }
    .booklet-print .bp-page { width: 297mm; height: 210mm; border: 0; border-radius: 0; box-shadow: none; break-after: page; page-break-after: always; break-inside: avoid; }
    .booklet-print .bp-page:last-child { break-after: auto; page-break-after: auto; }
    .booklet-print .bp-cover { padding: 30mm; gap: 10mm; }
    .booklet-print .bp-cover-title { font-size: 30pt; color: #000; }
    .booklet-print .bp-cover-sub { font-size: 13pt; line-height: 1.7; color: #222; max-width: 180mm; }
    .booklet-print .bp-cover-year { font-size: 12pt; color: #222; }
    .booklet-print .bp-photo-img { position: absolute; left: 15mm; top: 15mm; width: 267mm; height: 180mm; padding: 0; }
    .booklet-print .bp-statement { padding: 30mm 50mm; }
    .booklet-print .bp-statement-text { font-size: 13pt; line-height: 2; color: #000; }
  }
`;

function mount(container, config, ctx) {
  widgetStyle('booklet-print', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const intOr = (value, fallback) => {
    const n = value === undefined || value === null || value === '' ? NaN : Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback;
  };
  const min = Math.max(0, intOr(config.min, DEFAULT_MIN));
  const max = Math.max(min, intOr(config.max, DEFAULT_MAX));
  const title = typeof config.title === 'string' ? config.title : '';
  const readFirst = (key) => (typeof key === 'string' && key ? firstField(loadDraft(key)) : '');
  const year = String(new Date().getFullYear());

  let photos = []; // [{ id, name }]，按文件名排好
  let statement = '';
  let proposal = '';
  let note = ''; // 只留一句话的临时提示（正在读照片、没有选照片）
  let busy = false;
  let goals = null;

  const importBtn = el('button', { type: 'button', class: 'bp-btn', dataset: { role: 'booklet-import' } }, '导入照片');
  const clearBtn = el('button', { type: 'button', class: 'bp-btn', dataset: { role: 'booklet-clear' } }, '清空');
  const printBtn = el('button', { type: 'button', class: 'bp-btn', dataset: { role: 'booklet-print' } }, '打印 / 存成 PDF');
  const status = el('p', { class: 'bp-status', dataset: { role: 'booklet-status' }, 'aria-live': 'polite' });
  const book = el('div', { class: 'bp-book' });

  const coverTitle = el('h3', { class: 'bp-cover-title' });
  const coverSub = el('p', { class: 'bp-cover-sub' });
  const coverYear = el('p', { class: 'bp-cover-year' });
  const cover = el(
    'section',
    { class: 'bp-page bp-cover', dataset: { role: 'booklet-page', kind: 'cover' }, 'aria-label': '封面' },
    el('span', { class: 'bp-page-num', 'aria-hidden': 'true', text: '1' }),
    coverTitle,
    coverSub,
    coverYear,
  );
  const statementText = el('p', { class: 'bp-statement-text' });
  const statementPage = el(
    'section',
    { class: 'bp-page bp-statement', dataset: { role: 'booklet-page', kind: 'statement' }, 'aria-label': '陈述' },
    el('span', { class: 'bp-page-num', 'aria-hidden': 'true' }),
    statementText,
  );
  book.append(cover, statementPage);
  // 根节点不带 data-role：booklet-print 这个名字是“打印”按钮的钩子，根节点也用它会先被选择器找到
  const root = el('div', { class: 'booklet-print' });
  root.append(el('div', { class: 'bp-bar' }, importBtn, clearBtn, printBtn), status, book);
  container.replaceChildren(root);

  function readDrafts() {
    statement = readFirst(config.statementKey);
    proposal = readFirst(config.proposalKey);
  }

  function buildPhotoPage(entry, i) {
    const page = el('section', { class: 'bp-page bp-photo', dataset: { role: 'booklet-page', kind: 'photo', name: entry.name } });
    page.append(el('span', { class: 'bp-page-num', 'aria-hidden': 'true', text: String(i + 2) }));
    const img = el('img', { class: 'bp-photo-img', alt: entry.name });
    // 条目还在内存里但图读不出来（或者已经不在了）：摆一个占位框，别的页照常
    const placeholder = () => {
      img.remove();
      if (!page.querySelector('.bp-placeholder')) page.append(el('div', { class: 'bp-placeholder', text: '图片读不出来' }));
    };
    on(img, 'error', placeholder);
    const src = srcFor(`local:${entry.id}`, ctx);
    if (src) img.src = src;
    else placeholder();
    page.append(img);
    return page;
  }

  function renderPhotos() {
    for (const page of book.querySelectorAll('.bp-photo')) page.remove();
    statementPage.before(...photos.map(buildPhotoPage));
    statementPage.querySelector('.bp-page-num').textContent = String(photos.length + 2);
  }

  function renderTexts() {
    coverTitle.textContent = title;
    coverSub.textContent = proposal ? head(proposal, COVER_CHARS) : '';
    coverYear.textContent = year;
    statementText.textContent = statement || EMPTY_TEXT;
    statementText.dataset.empty = String(!statement);
  }

  function getState() {
    const pages = photos.length;
    const statementChars = countChars(statement);
    const hasTitle = proposal !== '';
    const ready = pages >= min && pages <= max && statementChars >= STATEMENT_MIN && statementChars <= STATEMENT_MAX;
    return { pages, statementChars, hasTitle, ready };
  }

  /** 还差（或多了）多少。 */
  function gap(n, lo, hi, unit) {
    if (n < lo) return `，还差 ${lo - n} ${unit}`;
    if (n > hi) return `，多了 ${n - hi} ${unit}`;
    return '';
  }

  function renderStatus() {
    const s = getState();
    const parts = [
      note,
      `照片 ${s.pages} 张${gap(s.pages, min, max, '张')}（要 ${min}–${max} 张）`,
      `陈述 ${s.statementChars} 字${gap(s.statementChars, STATEMENT_MIN, STATEMENT_MAX, '字')}（要 ${STATEMENT_MIN}–${STATEMENT_MAX} 字）`,
    ];
    if (!s.hasTitle) parts.push('封面上还没有提案的文字');
    if (s.ready && !note) parts.push('可以打印了。');
    status.textContent = parts.filter(Boolean).join(' · ');
    status.dataset.ready = String(s.ready);
    clearBtn.disabled = photos.length === 0;
    if (goals) goals.refresh();
  }

  on(importBtn, 'click', async () => {
    if (busy) return;
    busy = true;
    importBtn.disabled = true;
    importBtn.setAttribute('aria-busy', 'true');
    note = '正在读照片……';
    renderStatus();
    let entries = [];
    try {
      entries = await pickImages();
    } catch {
      entries = [];
    }
    // 读照片是异步的：等它的时候组件可能已经卸了，卸了就不再碰界面
    if (ac.signal.aborted) return;
    busy = false;
    importBtn.disabled = false;
    importBtn.removeAttribute('aria-busy');
    note = entries.length ? '' : '没有选择照片。';
    if (entries.length) {
      photos = [...photos, ...entries.map((e) => ({ id: e.id, name: e.name }))].sort((a, b) => byName.compare(a.name, b.name));
      renderPhotos();
    }
    readDrafts();
    renderTexts();
    renderStatus();
  });

  on(clearBtn, 'click', () => {
    photos = [];
    note = '';
    readDrafts();
    renderPhotos();
    renderTexts();
    renderStatus();
  });

  on(printBtn, 'click', () => {
    // 同一课里的陈述表单可能刚改过：打印前按最新的草稿更新封面和陈述。照片页不动，免得图片重新加载
    readDrafts();
    renderTexts();
    renderStatus();
    if (typeof window.print === 'function') window.print();
  });

  goals = attachGoals(root, config, ctx, getState);
  readDrafts();
  renderTexts();
  renderPhotos();
  renderStatus();

  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState,
  };
}

register('booklet-print', mount);

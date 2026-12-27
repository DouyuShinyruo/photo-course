// 排序器。【重做 R17，docs/STAGES-2-6.md 11.3】阶段 5 · 5.5 纪实小专题、阶段 6 · 6.3 编辑与排序
// 把一组照片排成一个图片故事：观众从入口走到出口，第一张决定他想不想看，最后一张决定他记不记得。
//
// config: {
//   prompt: '……'                  题面，可省略
//   items: [{ id, src, alt, caption?, slot? }]
//     id 唯一。src 是图的路径，经 srcFor 解析（认得 'local:<id>'），可省略；加载不到显示占位框，其余照常
//     alt 替代文字；caption 卡片上的说明，可省略（没有就显示 alt，再没有显示 id）
//     slot 这张在故事里的位置：open 开头、body 过程、detail 细节、close 结尾；有就在卡片上显示一个小标签
//   slotLabels: { open, body, detail, close }   覆盖四个位置的文字，可省略
//   initialOrder: [id...]         起始顺序，可省略（按 items 的顺序）；不在 items 里的 id 忽略，漏掉的接在后面
//   fixedOrder: [id...]           标准答案，可省略。有它时 getState().orderCorrect 才有值（排对是 true）；
//                                  带标准答案的练习默认不显示“导入照片”（config.import: true 可以强制显示）
//   import: true | false          要不要“导入照片”按钮，可省略（默认见上）
//   goals: [...]                  任务灯（goals.js），可省略
// }
//
// 行为：
//   卡片按当前顺序一行行排开，每张显示图、序号、说明、位置标签和四个按钮：向左 / 向右移一位（到头变灰）、
//   “标为开头” / “标为结尾”（把这张挪到排头 / 排尾并记成开头 / 结尾；它以后不在排头 / 排尾了，标记自动去掉）。
//   按住卡片拖动也能排：被拖的卡片跟着指针走，其余的让位，松手落位。按钮和只读文本框上按下不拖。
//   “导入照片”（seq-import）调 pickImages()：导入的接在演示条目后面，没有 slot；取消返回空数组，不算错误。
//   “导出顺序”（seq-export）把 01_文件名、02_文件名……一行一个写进只读的 seq-order，并复制到剪贴板
//   （先 navigator.clipboard，不行退回 execCommand，都不行提示手动复制）。演示条目没有文件名，用 id。
//   有 goals 就接任务灯，状态变了调 refresh()。
// getState() → { order: [id...], count, first, last, moves, orderCorrect, exported, copied }
//   order 当前顺序；count 条目数；first / last 标成开头 / 结尾的那张的 id，没标是 null；
//   moves 移动次数：拖动一次算一次，点一次按钮算一次（点了没有任何变化的除外）；
//   orderCorrect 见 fixedOrder，没有 fixedOrder 是 null；exported 点过导出是 true；copied 最近一次导出复制成功了是 true。
// 钩子：seq-import、seq-export、seq-status、seq-list、seq-item（data-id、data-index、data-slot、data-first、data-last）、
//       seq-left、seq-right、seq-first、seq-last（都带 data-id）、seq-order

import { el } from '../core/dom.js';
import { attachGoals } from './goals.js';
import { pickImages, srcFor } from './local-images.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const SLOT_LABELS = { open: '开头', body: '过程', detail: '细节', close: '结尾' };
// 挪动不到这么多像素算点击，不算拖
const DRAG_THRESHOLD = 4;
// 左右按钮互为一对：一个到头变灰了，焦点挪到另一个上
const PAIR = { 'seq-left': 'seq-right', 'seq-right': 'seq-left', 'seq-first': 'seq-last', 'seq-last': 'seq-first' };

const CSS = `
  .sequence-sorter { display: flex; flex-direction: column; gap: 10px; }
  .sequence-sorter .ss-prompt { margin: 0; font-weight: 600; }

  /* 工具条：导入、导出，后面跟状态文字 */
  .sequence-sorter .ss-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; }
  .sequence-sorter .ss-action { border: 1px solid var(--line); background: var(--paper); color: var(--ink); border-radius: 8px; padding: 6px 14px; font-size: 14px; cursor: pointer; }
  .sequence-sorter .ss-action:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
  .sequence-sorter .ss-action:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .sequence-sorter .ss-action:disabled { opacity: 0.45; cursor: default; }
  .sequence-sorter .ss-action.ss-primary { border-color: var(--accent); background: var(--accent); color: #fff; }
  .sequence-sorter .ss-action.ss-primary:hover:not(:disabled) { color: #fff; filter: brightness(1.08); }
  .sequence-sorter .ss-status { font-size: 14px; color: var(--muted); }

  /* 卡片。touch-action: none，手指拖卡片时页面不跟着滚 */
  .sequence-sorter .ss-list { display: flex; flex-wrap: wrap; gap: 10px; padding: 4px 2px 8px; }
  .sequence-sorter .ss-list.is-dragging { user-select: none; }
  /* 卡片宽 188：四个按钮（两个箭头 + “标为开头”“标为结尾”）排得下，四张卡片在 780 像素宽的栏里正好一行 */
  .sequence-sorter .ss-item { flex: 0 0 188px; display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); overflow: hidden; user-select: none; touch-action: none; cursor: grab; }
  /* 让位的卡片从原来的格子滑到新的格子；被拖的那张不加过渡，它是指针走到哪它到哪 */
  .sequence-sorter .ss-list.is-dragging .ss-item { transition: transform 160ms ease; }
  .sequence-sorter .ss-item.ss-dragging { z-index: 2; cursor: grabbing; border-color: var(--accent); box-shadow: 0 8px 20px rgba(31, 35, 40, 0.25); transition: none; }
  .sequence-sorter .ss-media { position: relative; width: 100%; aspect-ratio: 3 / 2; background: #ece9e1; }
  .sequence-sorter .ss-thumb { display: block; width: 100%; height: 100%; object-fit: contain; }
  .sequence-sorter .ss-thumb[hidden] { display: none; }
  .sequence-sorter .ss-missing { position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); font-size: 13px; }
  .sequence-sorter .ss-missing[hidden] { display: none; }
  .sequence-sorter .ss-head { display: flex; align-items: center; gap: 4px; min-height: 26px; padding: 4px 6px 0; }
  .sequence-sorter .ss-num { font-family: var(--mono); font-weight: 700; font-size: 13px; min-width: 18px; }
  /* 位置标签（config 里给的）是描边的；学员自己标的开头 / 结尾是实心的 */
  .sequence-sorter .ss-slot { padding: 0 7px; border: 1px solid var(--line); border-radius: 999px; color: var(--muted); font-size: 11px; line-height: 16px; white-space: nowrap; }
  .sequence-sorter .ss-tag { padding: 0 7px; border-radius: 999px; background: var(--c-ec); color: #fff; font-size: 11px; line-height: 16px; font-weight: 600; white-space: nowrap; }
  .sequence-sorter .ss-tag::before { content: "✓ "; }
  /* 说明固定两行高：卡片一样高，拖动时格子才对得齐 */
  .sequence-sorter .ss-caption { margin: 0; padding: 0 6px; font-size: 12px; line-height: 1.35; height: 2.7em; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .sequence-sorter .ss-acts { display: flex; gap: 3px; padding: 4px 5px 6px; }
  .sequence-sorter .ss-btn { flex: 0 0 24px; height: 24px; padding: 0; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--ink); font-size: 13px; line-height: 1; cursor: pointer; }
  .sequence-sorter .ss-btn:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
  .sequence-sorter .ss-btn:disabled { opacity: 0.3; cursor: default; }
  .sequence-sorter .ss-mark { flex: 1; min-width: 0; height: 24px; padding: 0 2px; border: 1px solid var(--line); border-radius: 6px; background: var(--paper); color: var(--ink); font-size: 11px; white-space: nowrap; cursor: pointer; overflow: hidden; text-overflow: ellipsis; }
  .sequence-sorter .ss-mark:hover { border-color: var(--accent); color: var(--accent); }
  .sequence-sorter .ss-mark[aria-pressed="true"] { background: #e6f4ec; border-color: var(--c-ec); color: #17573a; font-weight: 600; }
  .sequence-sorter .ss-btn:focus-visible, .sequence-sorter .ss-mark:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .sequence-sorter .ss-empty { margin: 0; color: var(--muted); }

  /* 导出的顺序表 */
  .sequence-sorter .ss-order-wrap { display: flex; flex-direction: column; gap: 4px; }
  .sequence-sorter .ss-order-label { font-size: 13px; color: var(--muted); }
  .sequence-sorter .ss-order { width: 100%; font: 13px/1.5 var(--mono); color: var(--ink); padding: 6px 8px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); resize: vertical; }
  .sequence-sorter .ss-order[data-stale="true"] { color: var(--muted); border-style: dashed; }

  @media print {
    .sequence-sorter .ss-bar, .sequence-sorter .ss-acts { display: none; }
    .sequence-sorter .ss-item { break-inside: avoid; }
  }
`;

const pad2 = (n) => String(n).padStart(2, '0');

/** 复制一段文字。先试剪贴板接口，不行退回 execCommand；都不行返回 false，不抛错。 */
async function copyText(text, root) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 没有权限、页面没有焦点：走下面的老办法
  }
  try {
    // 临时文本框放在组件自己的节点里，复制完就删
    const scratch = el('textarea', { readonly: true, tabindex: '-1', 'aria-hidden': 'true' });
    scratch.value = text;
    scratch.style.position = 'fixed';
    scratch.style.top = '0';
    scratch.style.opacity = '0';
    root.append(scratch);
    scratch.select();
    const ok = document.execCommand('copy');
    scratch.remove();
    return ok;
  } catch {
    return false;
  }
}

function mount(container, config, ctx) {
  widgetStyle('sequence-sorter', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const cfg = config || {};

  // ── 数据 ──────────────────────────────────────────────────────────────────
  const items = [];
  const byId = new Map();
  for (const it of Array.isArray(cfg.items) ? cfg.items : []) {
    if (!it || typeof it.id !== 'string' || !it.id || byId.has(it.id)) continue;
    const item = {
      id: it.id,
      src: typeof it.src === 'string' ? it.src : null,
      alt: typeof it.alt === 'string' ? it.alt : '',
      caption: typeof it.caption === 'string' ? it.caption : '',
      slot: typeof it.slot === 'string' && it.slot ? it.slot : null,
      entry: null, // 导入的照片才有：local-images.js 的条目
    };
    items.push(item);
    byId.set(item.id, item);
  }
  const slotLabels = cfg.slotLabels && typeof cfg.slotLabels === 'object' ? { ...SLOT_LABELS, ...cfg.slotLabels } : { ...SLOT_LABELS };
  const fixedOrder = Array.isArray(cfg.fixedOrder) && cfg.fixedOrder.length ? cfg.fixedOrder.slice() : null;
  const showImport = typeof cfg.import === 'boolean' ? cfg.import : !fixedOrder;
  let order = items.map((it) => it.id);
  if (Array.isArray(cfg.initialOrder)) {
    const wanted = [...new Set(cfg.initialOrder)].filter((id) => byId.has(id));
    order = wanted.concat(order.filter((id) => !wanted.includes(id)));
  }
  let first = null;
  let last = null;
  let moves = 0;
  let exported = false;
  let copied = false;
  let stale = false; // 导出以后又改了顺序
  let note = '';
  let drag = null;
  let goals = null;
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ── 骨架 ──────────────────────────────────────────────────────────────────
  const root = el('div', { class: 'sequence-sorter', dataset: { role: 'sequence-sorter' } });
  if (cfg.prompt) root.append(el('p', { class: 'ss-prompt', text: cfg.prompt }));
  const importBtn = el('button', { type: 'button', class: 'ss-action', dataset: { role: 'seq-import' } }, '导入照片');
  importBtn.hidden = !showImport;
  const exportBtn = el('button', { type: 'button', class: 'ss-action ss-primary', dataset: { role: 'seq-export' } }, '导出顺序');
  const status = el('span', { class: 'ss-status', dataset: { role: 'seq-status' } });
  const list = el('div', { class: 'ss-list', dataset: { role: 'seq-list' } });
  const orderBox = el('textarea', {
    class: 'ss-order',
    readonly: true,
    rows: 3,
    dataset: { role: 'seq-order' },
    'aria-label': '导出的顺序',
    placeholder: '点“导出顺序”以后，这里会出现 01_、02_…… 的重命名清单。',
  });
  root.append(el('div', { class: 'ss-bar' }, importBtn, exportBtn, status), list, el('label', { class: 'ss-order-wrap' }, el('span', { class: 'ss-order-label', text: '顺序表' }), orderBox));
  container.replaceChildren(root);

  const captionOf = (item) => item.caption || item.alt || item.id;
  // 演示条目没有文件名，用 id
  const nameOf = (item) => (item.entry ? item.entry.name : item.id);
  const cardEls = () => [...list.querySelectorAll('[data-role="seq-item"]')];
  const orderCorrect = () => (fixedOrder ? order.length === fixedOrder.length && order.every((id, i) => fixedOrder[i] === id) : null);

  // ── 状态 ──────────────────────────────────────────────────────────────────
  /** 把某张挪到第 to 个位置。返回顺序有没有变。 */
  function moveTo(id, to) {
    const from = order.indexOf(id);
    if (from < 0) return false;
    to = Math.max(0, Math.min(order.length - 1, to));
    if (to === from) return false;
    order.splice(from, 1);
    order.splice(to, 0, id);
    return true;
  }

  /** 开头 / 结尾的标记只跟着还在排头 / 排尾的那张。 */
  function syncMarks() {
    if (first !== null && order[0] !== first) first = null;
    if (last !== null && order[order.length - 1] !== last) last = null;
  }

  /** 顺序或标记变了以后。extraNote 是这次操作想说的话（比如“导入了 2 张”）。 */
  function commit(extraNote = '') {
    syncMarks();
    stale = exported;
    note = [extraNote, stale ? '顺序改过了，重新导出一次。' : ''].filter(Boolean).join(' ');
    render();
  }

  // ── 卡片 ──────────────────────────────────────────────────────────────────
  function cardFor(id, i) {
    const it = byId.get(id);
    const img = el('img', { class: 'ss-thumb', alt: it.alt || captionOf(it), loading: 'lazy', decoding: 'async', draggable: 'false' });
    const missing = el('div', { class: 'ss-missing', text: '图片暂缺', hidden: true });
    const showMissing = () => {
      img.hidden = true;
      missing.hidden = false;
    };
    // 条目被释放（别处点了清空）时 srcFor 返回 null，直接显示占位框
    const url = srcFor(it.src, ctx);
    if (!url) showMissing();
    else {
      on(img, 'error', showMissing);
      img.src = url;
    }
    const at = order.length - 1;
    const left = el('button', { type: 'button', class: 'ss-btn', dataset: { role: 'seq-left', id }, 'aria-label': '向左移一位' }, '←');
    const right = el('button', { type: 'button', class: 'ss-btn', dataset: { role: 'seq-right', id }, 'aria-label': '向右移一位' }, '→');
    left.disabled = i === 0;
    right.disabled = i === at;
    const isFirst = first === id;
    const isLast = last === id;
    const slotLabel = it.slot ? slotLabels[it.slot] || it.slot : '';
    return el(
      'div',
      {
        class: 'ss-item',
        dataset: { role: 'seq-item', id, index: String(i), slot: it.slot || '', first: String(isFirst), last: String(isLast) },
      },
      el('div', { class: 'ss-media' }, img, missing),
      el(
        'div',
        { class: 'ss-head' },
        el('span', { class: 'ss-num', text: String(i + 1) }),
        slotLabel ? el('span', { class: 'ss-slot', text: slotLabel }) : null,
        isFirst && el('span', { class: 'ss-tag', text: '开头' }),
        isLast && el('span', { class: 'ss-tag', text: '结尾' }),
      ),
      el('p', { class: 'ss-caption', text: captionOf(it), title: captionOf(it) }),
      el(
        'div',
        { class: 'ss-acts' },
        left,
        right,
        el('button', { type: 'button', class: 'ss-mark', dataset: { role: 'seq-first', id }, 'aria-pressed': String(isFirst) }, '标为开头'),
        el('button', { type: 'button', class: 'ss-mark', dataset: { role: 'seq-last', id }, 'aria-pressed': String(isLast) }, '标为结尾'),
      ),
    );
  }

  // ── 按钮 ──────────────────────────────────────────────────────────────────
  on(list, 'click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('button[data-role]') : null;
    if (!btn || !list.contains(btn) || btn.disabled) return;
    const id = btn.dataset.id;
    const role = btn.dataset.role;
    if (role === 'seq-left' || role === 'seq-right') {
      // 到头的按钮是灰的，能点就一定挪得动
      if (moveTo(id, order.indexOf(id) + (role === 'seq-left' ? -1 : 1))) {
        moves += 1;
        commit();
      }
    } else if (role === 'seq-first' || role === 'seq-last') {
      // 已经标着的再点一次什么都不变，也不算一次移动
      if ((role === 'seq-first' ? first : last) === id) return;
      moveTo(id, role === 'seq-first' ? 0 : order.length - 1);
      if (role === 'seq-first') first = id;
      else last = id;
      moves += 1;
      commit();
    }
  });

  // ── 拖动 ──────────────────────────────────────────────────────────────────
  on(list, 'pointerdown', (e) => {
    if (drag || (e.pointerType === 'mouse' && e.button !== 0) || !e.isPrimary) return;
    const target = e.target instanceof Element ? e.target : null;
    const card = target && target.closest('[data-role="seq-item"]');
    // 按钮、文本框上按下是点击，不是拖动
    if (!card || !list.contains(card) || target.closest('button, textarea, a, input, select')) return;
    const id = card.dataset.id;
    drag = {
      id,
      card,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      px: e.clientX,
      py: e.clientY,
      active: false,
      startIndex: order.indexOf(id),
      startOrder: order.slice(),
      slots: null,
      raf: 0,
    };
    // 不拦的话会选中文字、或者把图拖出去
    e.preventDefault();
    try {
      card.setPointerCapture(e.pointerId);
    } catch {
      // 极短时间内按下又抬起，指针已经不在了：后面的 pointerup 会正常结束这次拖动
    }
  });

  on(list, 'pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.px = e.clientX;
    drag.py = e.clientY;
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < DRAG_THRESHOLD) return;
      beginDrag();
    }
    // 指针事件来得很密：一个动画帧最多重排一次
    if (!drag.raf) drag.raf = requestAnimationFrame(dragFrame);
  });

  function endDrag(cancel) {
    const d = drag;
    if (!d) return;
    drag = null;
    if (d.raf) cancelAnimationFrame(d.raf);
    if (!d.active) return;
    // 先按最后一次指针位置重排一遍再结束：松手时的位置就是最终位置，不用等动画帧
    stepDrag(d);
    d.card.classList.remove('ss-dragging');
    list.classList.remove('ss-dragging');
    delete list.dataset.dragging;
    if (d.card.hasPointerCapture(d.pointerId)) d.card.releasePointerCapture(d.pointerId);
    if (cancel) {
      order = d.startOrder;
      render();
      return;
    }
    if (order.indexOf(d.id) !== d.startIndex) moves += 1;
    commit();
  }
  on(list, 'pointerup', (e) => {
    if (drag && e.pointerId === drag.pointerId) endDrag(false);
  });
  on(list, 'pointercancel', (e) => {
    if (drag && e.pointerId === drag.pointerId) endDrag(true);
  });
  on(list, 'lostpointercapture', (e) => {
    if (drag && e.pointerId === drag.pointerId) endDrag(true);
  });
  // 浏览器自己的图片拖放会抢走指针事件
  on(list, 'dragstart', (e) => e.preventDefault());

  function beginDrag() {
    const d = drag;
    d.active = true;
    // 每张卡片占的格子。拖动中卡片都还在文档流里（靠 order 属性换位置），所以格子的位置一直不变
    d.slots = cardEls().map((node) => {
      const r = node.getBoundingClientRect();
      return { left: r.left, top: r.top, w: r.width, h: r.height };
    });
    d.card.classList.add('ss-dragging');
    list.classList.add('ss-dragging');
    list.dataset.dragging = d.id;
  }

  /** 按指针现在的位置重排一次。 */
  function stepDrag(d) {
    const start = d.slots[d.startIndex];
    // 卡片左上角该到的地方：按下时的地方加上指针的位移
    const wantLeft = start.left + (d.px - d.startX);
    const wantTop = start.top + (d.py - d.startY);
    const cx = wantLeft + start.w / 2;
    const cy = wantTop + start.h / 2;
    // 离它最近的格子就是它该去的格子
    let best = order.indexOf(d.id);
    let bestDist = Infinity;
    d.slots.forEach((s, k) => {
      const dist = (s.left + s.w / 2 - cx) ** 2 + (s.top + s.h / 2 - cy) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = k;
      }
    });
    const cur = order.indexOf(d.id);
    if (best !== cur) {
      const prev = order.slice();
      order.splice(cur, 1);
      order.splice(best, 0, d.id);
      shiftOthers(d, prev);
    }
    // 被拖的卡片：从它现在占的格子平移到指针要它去的地方
    const slot = d.slots[best];
    d.card.style.transform = `translate(${wantLeft - slot.left}px, ${wantTop - slot.top}px)`;
  }

  function dragFrame() {
    if (!drag) return;
    drag.raf = 0;
    stepDrag(drag);
  }

  /** 把 order 同步到卡片的 order 属性上；其余卡片从原来的格子滑到新的格子。 */
  function shiftOthers(d, prev) {
    const els = cardEls();
    for (const node of els) {
      const id = node.dataset.id;
      const to = order.indexOf(id);
      node.style.order = String(to);
      node.dataset.index = String(to);
      const num = node.querySelector('.ss-num');
      if (num) num.textContent = String(to + 1);
      if (node === d.card || reduceMotion) continue;
      const from = prev.indexOf(id);
      if (from === to) continue;
      // 先把它放回原来的格子，下一帧再滑到新的格子
      node.style.transition = 'none';
      node.style.transform = `translate(${d.slots[from].left - d.slots[to].left}px, ${d.slots[from].top - d.slots[to].top}px)`;
    }
    // 量一次布局，让上面的起点先生效
    void list.offsetWidth;
    for (const node of els) {
      if (node === d.card) continue;
      node.style.transition = '';
      node.style.transform = '';
    }
  }

  // ── 导入 ──────────────────────────────────────────────────────────────────
  on(importBtn, 'click', async () => {
    importBtn.disabled = true;
    let entries = [];
    try {
      entries = await pickImages();
    } catch {
      entries = null;
    }
    // 等文件框的时候组件被卸掉了：不再碰页面
    if (ac.signal.aborted) return;
    importBtn.disabled = false;
    if (entries === null) {
      note = '导入没有成功，请再试一次。';
      render();
      return;
    }
    // 用户取消：返回空数组，什么都不变
    if (!entries.length) return;
    let added = 0;
    for (const entry of entries) {
      if (!entry || typeof entry.id !== 'string' || byId.has(entry.id)) continue;
      const name = entry.name || entry.id;
      // 导入的条目接在演示条目后面，没有 slot
      const item = { id: entry.id, src: `local:${entry.id}`, alt: name, caption: name, slot: null, entry };
      items.push(item);
      byId.set(item.id, item);
      order.push(item.id);
      added += 1;
    }
    if (!added) return;
    commit(`导入了 ${added} 张。`);
  });

  // ── 导出 ──────────────────────────────────────────────────────────────────
  const exportLines = () => order.map((id, i) => `${pad2(i + 1)}_${nameOf(byId.get(id))}`).join('\n');
  on(exportBtn, 'click', async () => {
    if (!order.length) return;
    const text = exportLines();
    orderBox.value = text;
    exported = true;
    stale = false;
    copied = await copyText(text, root);
    if (ac.signal.aborted) return;
    note = copied ? '已复制到剪贴板。' : '请手动全选复制。';
    render();
  });

  // ── 画界面 ────────────────────────────────────────────────────────────────
  function render() {
    // 重画会换掉所有节点：记住焦点在哪张卡片的哪个按钮上，画完放回去，键盘才用得下去
    const active = document.activeElement;
    const focused = active && list.contains(active) ? active.closest('button[data-role]') : null;
    const focusKey = focused && !focused.disabled ? { role: focused.dataset.role, id: focused.dataset.id } : null;

    if (!order.length) list.replaceChildren(el('p', { class: 'ss-empty', text: '还没有可排序的照片。' }));
    else list.replaceChildren(...order.map((id, i) => cardFor(id, i)));
    if (stale) orderBox.dataset.stale = 'true';
    else delete orderBox.dataset.stale;
    orderBox.rows = Math.max(3, Math.min(order.length || 3, 12));
    exportBtn.disabled = !order.length;
    const parts = [`共 ${order.length} 张`, `移动 ${moves} 次`];
    if (fixedOrder) parts.push(orderCorrect() ? '顺序对了' : '顺序还不对');
    status.textContent = [...parts, note].filter(Boolean).join(' · ');

    if (focusKey) {
      const find = (role) => list.querySelector(`button[data-role="${role}"][data-id="${focusKey.id}"]`);
      const same = find(focusKey.role);
      const other = find(PAIR[focusKey.role]);
      const target = same && !same.disabled ? same : other && !other.disabled ? other : null;
      if (target) target.focus({ preventScroll: true });
    }
    if (goals) goals.refresh();
  }

  function getState() {
    return {
      order: order.slice(),
      count: order.length,
      first,
      last,
      moves,
      orderCorrect: orderCorrect(),
      exported,
      copied,
    };
  }

  render();
  goals = attachGoals(root, cfg, ctx, getState);

  return {
    destroy() {
      ac.abort();
      if (drag && drag.raf) cancelAnimationFrame(drag.raf);
      drag = null;
      container.replaceChildren();
    },
    getState,
  };
}

register('sequence-sorter', mount);

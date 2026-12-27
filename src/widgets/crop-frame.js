// 取景裁切器。【重做 R15，docs/STAGES-2-6.md 11.3】
//
// config: {
//   prompt: '……'                        题面，可省略
//   src: 'figures/focal-35.jpg'         底图。地址经 srcFor 解析（认得 'local:<id>'）；加载不到显示占位框，其余功能照常
//   alt: '……'                           底图的替代文字
//   subject: { x, y }                   主体在整张图里的位置（0 到 1），可省略
//   initial: { x, y, w, h }             裁切框的起点（0 到 1）
//   aspect: 1.5                         一直锁着的宽高比，可省略（不锁）
//   grid: true                          三分线网格，默认开
//   presets: [{ id, label, rect }]      预设，可省略
//   frameLabel: '裁切框'                框的 aria-label，可省略
//   goals: [...]                        任务灯（goals.js），可省略
// }
//
// 行为：
//   图上盖一个裁切框，框外压暗。按在框里面拖是移动，按在四角、四边的手柄上拖是改大小（比例锁的规则见 crop-frame/geometry.js）。
//   方向键移动 0.01（按住 Shift 是 0.05），+ / − 缩放。指针和键盘都合帧：一个动画帧最多重画一次；getState() 会先把欠着的那一帧补上。
//   每次状态变了调任务灯的 refresh()。
//   点预设：框跳到那个 rect，之后手动缩放按预设自己的宽高比锁（config.aspect 优先）；
//   重置：回到 initial，比例锁回到 config.aspect（没给就是 null）。
//   图的宽高比和容器不同时以图为准：舞台的 aspect-ratio 跟着图片走，图没加载出来时是 3:2。
// getState() → { x, y, w, h, aspect, subjectInFrame, subjectOnThird, fillRatio }
//   数字保留 4 位小数。aspect 是当前锁着的宽高比，没锁是 null。fillRatio = w × h。
//   subjectInFrame：主体点落在框里（含边界）。
//   subjectOnThird：主体点在“裁出来的画面里”的位置离某个三分线交点不超过 0.035。
//   没给 subject 时这两个是 null。
//   钩子：crop-stage、crop-frame（left / top / width / height 是百分比）、crop-toggle-grid、crop-preset（data-preset）、
//         crop-reset、crop-readout。手柄是 crop-frame 里 [data-handle="se"] 这样的八个元素。

import { el } from '../core/dom.js';
import { attachGoals } from './goals.js';
import { srcFor } from './local-images.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';
import { clampRect, HANDLES, MIN_SIZE, moveRect, resizeFromHandle, thirdDistance, validAspect } from './crop-frame/geometry.js';

const ON_THIRD = 0.035;
const KEY_STEP = 0.01;
const KEY_STEP_FAST = 0.05;
const DEFAULT_INITIAL = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
const CURSORS = {
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
  move: 'move',
};

const CSS = `
  .crop-frame { display: flex; flex-direction: column; gap: 10px; }
  .crop-frame .crop-prompt { font-weight: 600; margin: 0; }
  .crop-frame .crop-stage { position: relative; width: 100%; aspect-ratio: 3 / 2; touch-action: none; user-select: none; -webkit-user-select: none;
    background: #1b1d21; box-shadow: 0 0 0 1px var(--line); }
  .crop-frame .crop-image { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
  .crop-frame .crop-image[hidden] { display: none; }
  .crop-frame .crop-placeholder { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 20px;
    color: var(--muted); text-align: center; border: 2px dashed var(--line);
    background: repeating-linear-gradient(45deg, #fbfaf7, #fbfaf7 12px, #f5f3ee 12px, #f5f3ee 24px); }
  .crop-frame .crop-placeholder[hidden] { display: none; }
  .crop-frame .crop-shade { position: absolute; background: rgba(0, 0, 0, 0.5); pointer-events: none; }
  .crop-frame .crop-subject { position: absolute; width: 16px; height: 16px; margin: -8px 0 0 -8px; border: 2px solid #fff; border-radius: 50%;
    background: #ffd60a; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.6), inset 0 0 0 1px rgba(0, 0, 0, 0.6); pointer-events: none; }
  .crop-frame .crop-box { position: absolute; box-sizing: border-box; border: 1px solid #fff; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.55);
    cursor: move; outline: none; z-index: 3; }
  .crop-frame .crop-box:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
  .crop-frame .crop-grid { position: absolute; inset: 0; pointer-events: none; }
  .crop-frame .crop-grid[hidden] { display: none; }
  .crop-frame .crop-grid span { position: absolute; background: rgba(255, 255, 255, 0.7); box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.2); }
  .crop-frame .crop-grid [data-line="v"] { top: 0; bottom: 0; width: 1px; }
  .crop-frame .crop-grid [data-line="h"] { left: 0; right: 0; height: 1px; }
  .crop-frame .crop-handle { position: absolute; width: 14px; height: 14px; z-index: 2; transform: translate(-50%, -50%); }
  .crop-frame .crop-handle::before { content: ""; position: absolute; inset: 1px; box-sizing: border-box; background: #fff;
    border: 1px solid #1f2328; box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.35); }
  .crop-frame .crop-handle[data-handle="n"]::before, .crop-frame .crop-handle[data-handle="s"]::before { top: 5px; bottom: 5px; }
  .crop-frame .crop-handle[data-handle="e"]::before, .crop-frame .crop-handle[data-handle="w"]::before { left: 5px; right: 5px; }
  .crop-frame .crop-handle[data-handle="n"] { left: 50%; top: 0; }
  .crop-frame .crop-handle[data-handle="s"] { left: 50%; top: 100%; }
  .crop-frame .crop-handle[data-handle="e"] { left: 100%; top: 50%; }
  .crop-frame .crop-handle[data-handle="w"] { left: 0; top: 50%; }
  .crop-frame .crop-handle[data-handle="ne"] { left: 100%; top: 0; }
  .crop-frame .crop-handle[data-handle="nw"] { left: 0; top: 0; }
  .crop-frame .crop-handle[data-handle="se"] { left: 100%; top: 100%; }
  .crop-frame .crop-handle[data-handle="sw"] { left: 0; top: 100%; }
  .crop-frame .crop-handle[data-handle="n"], .crop-frame .crop-handle[data-handle="s"] { cursor: ns-resize; }
  .crop-frame .crop-handle[data-handle="e"], .crop-frame .crop-handle[data-handle="w"] { cursor: ew-resize; }
  .crop-frame .crop-handle[data-handle="ne"], .crop-frame .crop-handle[data-handle="sw"] { cursor: nesw-resize; }
  .crop-frame .crop-handle[data-handle="nw"], .crop-frame .crop-handle[data-handle="se"] { cursor: nwse-resize; }
  .crop-frame .crop-stage.is-dragging * { cursor: inherit !important; }
  .crop-frame .crop-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .crop-frame .crop-btn { border: 1px solid var(--line); background: var(--paper); color: var(--ink); border-radius: 999px; padding: 4px 12px;
    font-size: 14px; line-height: 1.5; }
  .crop-frame .crop-btn:hover { border-color: var(--accent); color: var(--accent); }
  .crop-frame .crop-btn[aria-pressed="true"], .crop-frame .crop-btn[data-current="true"] { background: var(--accent); border-color: var(--accent);
    color: #fff; font-weight: 600; }
  .crop-frame .crop-readout { margin: 0; font-size: 14px; color: var(--ink); font-variant-numeric: tabular-nums; }
  .crop-frame .crop-hint { margin: 0; font-size: 13px; color: var(--muted); }
  @media print {
    .crop-frame { break-inside: avoid; }
    .crop-frame .crop-handle, .crop-frame .crop-bar, .crop-frame .crop-hint, .crop-frame .crop-subject { display: none; }
    .crop-frame .crop-shade { background: rgba(0, 0, 0, 0.18); }
  }
`;

let uid = 0;
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const pct = (v) => `${(Math.max(0, v) * 100).toFixed(4)}%`;
const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const sameRect = (a, b) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9 && Math.abs(a.w - b.w) < 1e-9 && Math.abs(a.h - b.h) < 1e-9;

/** 主体点要是图里（0 到 1）的一个点，否则当作没给。 */
function validPoint(p) {
  return p && isFiniteNumber(p.x) && isFiniteNumber(p.y) && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 ? { x: p.x, y: p.y } : null;
}

/** 宽高比写成人看的样子：接近简单的整数比就写成 3:2，否则写成 1.62:1。 */
function ratioText(a) {
  let best = null;
  for (let q = 1; q <= 20; q++) {
    const p = Math.round(a * q);
    if (p < 1) continue;
    const err = Math.abs(p / q - a);
    if (!best || err < best.err) best = { p, q, err };
  }
  return best && best.err < 0.004 ? `${best.p}:${best.q}` : `${a.toFixed(2)}:1`;
}

function mount(container, config, ctx) {
  widgetStyle('crop-frame', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });

  const fixedAspect = validAspect(config.aspect);
  const initial = clampRect(config.initial || DEFAULT_INITIAL);
  const subject = validPoint(config.subject);
  const presets = (Array.isArray(config.presets) ? config.presets : [])
    .filter((p) => p && typeof p.id === 'string' && p.id && p.rect && isFiniteNumber(p.rect.w) && isFiniteNumber(p.rect.h) && p.rect.w > 0 && p.rect.h > 0)
    .map((p) => ({ id: p.id, label: p.label || p.id, rect: clampRect(p.rect), aspect: validAspect(p.rect.w / p.rect.h) }));

  let rect = initial;
  let lock = fixedAspect;
  let grid = config.grid !== false;
  let drag = null;
  let raf = 0;
  let dirty = false;
  let goals = null;

  // ── DOM ──────────────────────────────────────────────────────────────────
  const root = el('div', { class: 'crop-frame' });
  if (config.prompt) root.append(el('p', { class: 'crop-prompt', text: config.prompt }));

  const stage = el('div', { class: 'crop-stage', dataset: { role: 'crop-stage' } });
  const image = el('img', { class: 'crop-image', alt: config.alt || '', draggable: 'false' });
  const placeholder = el('div', { class: 'crop-placeholder', dataset: { role: 'crop-placeholder' }, hidden: true }, '图片暂缺');
  const shade = {};
  for (const side of ['top', 'bottom', 'left', 'right']) {
    shade[side] = el('div', { class: 'crop-shade', 'aria-hidden': 'true', dataset: { role: 'crop-shade', side } });
  }
  const subjectMark = subject ? el('span', { class: 'crop-subject', 'aria-hidden': 'true' }) : null;
  if (subjectMark) {
    subjectMark.style.left = pct(subject.x);
    subjectMark.style.top = pct(subject.y);
  }
  const gridEl = el('div', { class: 'crop-grid', 'aria-hidden': 'true' });
  for (const [line, at] of [['v', 1 / 3], ['v', 2 / 3], ['h', 1 / 3], ['h', 2 / 3]]) {
    const span = el('span', { dataset: { line } });
    if (line === 'v') span.style.left = pct(at);
    else span.style.top = pct(at);
    gridEl.append(span);
  }
  // 子节点一律经 el() 挂：它会摊平数组、跳过 null。原生 append() 会把数组当成文字塞进去
  const frameBox = el(
    'div',
    {
      class: 'crop-box',
      role: 'group',
      tabindex: '0',
      'aria-label': config.frameLabel || '裁切框',
      dataset: { role: 'crop-frame' },
    },
    gridEl,
    HANDLES.map((h) => el('span', { class: 'crop-handle', 'aria-hidden': 'true', dataset: { handle: h } })),
  );
  stage.append(image, placeholder, shade.top, shade.bottom, shade.left, shade.right);
  if (subjectMark) stage.append(subjectMark);
  stage.append(frameBox);

  const toggleGrid = el('button', { type: 'button', class: 'crop-btn', dataset: { role: 'crop-toggle-grid' } });
  const presetButtons = presets.map((p) => el('button', { type: 'button', class: 'crop-btn', dataset: { role: 'crop-preset', preset: p.id } }, p.label));
  const reset = el('button', { type: 'button', class: 'crop-btn', dataset: { role: 'crop-reset' } }, '重置');
  const readout = el('p', { class: 'crop-readout', dataset: { role: 'crop-readout' }, 'aria-live': 'polite' });
  const hintId = `crop-frame-hint-${++uid}`;
  const hint = el('p', { class: 'crop-hint', id: hintId, text: '拖框移动，拖手柄改大小；键盘：方向键移动，+ / − 缩放，按住 Shift 一步大一些。' });
  frameBox.setAttribute('aria-describedby', hintId);
  root.append(stage, el('div', { class: 'crop-bar' }, toggleGrid, presetButtons, reset), readout, hint);
  container.replaceChildren(root);

  // ── 状态 ──────────────────────────────────────────────────────────────────
  function state() {
    const inFrame = subject ? subject.x >= rect.x && subject.x <= rect.x + rect.w && subject.y >= rect.y && subject.y <= rect.y + rect.h : null;
    const onThird = subject ? thirdDistance((subject.x - rect.x) / rect.w, (subject.y - rect.y) / rect.h) <= ON_THIRD : null;
    return {
      x: r4(rect.x),
      y: r4(rect.y),
      w: r4(rect.w),
      h: r4(rect.h),
      aspect: lock,
      subjectInFrame: inFrame,
      subjectOnThird: onThird,
      fillRatio: r4(rect.w * rect.h),
    };
  }

  function readoutText(s) {
    const parts = [`画面占比 ${Math.round(s.fillRatio * 100)}%`];
    if (s.aspect) parts.push(`比例锁定 ${ratioText(s.aspect)}`);
    if (subject) parts.push(!s.subjectInFrame ? '主体不在框里' : s.subjectOnThird ? '主体压在三分线交点上' : '主体不在三分线交点上');
    return parts.join('，');
  }

  function renderGrid() {
    gridEl.hidden = !grid;
    toggleGrid.textContent = grid ? '网格：开' : '网格：关';
    toggleGrid.setAttribute('aria-pressed', String(grid));
  }

  function render() {
    const right = rect.x + rect.w;
    const bottom = rect.y + rect.h;
    frameBox.style.left = pct(rect.x);
    frameBox.style.top = pct(rect.y);
    frameBox.style.width = pct(rect.w);
    frameBox.style.height = pct(rect.h);
    // 四块压暗：上下两块通宽，左右两块只盖框那一段高度，互不重叠
    shade.top.style.left = '0%';
    shade.top.style.top = '0%';
    shade.top.style.width = '100%';
    shade.top.style.height = pct(rect.y);
    shade.bottom.style.left = '0%';
    shade.bottom.style.top = pct(bottom);
    shade.bottom.style.width = '100%';
    shade.bottom.style.height = pct(1 - bottom);
    shade.left.style.left = '0%';
    shade.left.style.top = pct(rect.y);
    shade.left.style.width = pct(rect.x);
    shade.left.style.height = pct(rect.h);
    shade.right.style.left = pct(right);
    shade.right.style.top = pct(rect.y);
    shade.right.style.width = pct(1 - right);
    shade.right.style.height = pct(rect.h);
    const s = state();
    readout.textContent = readoutText(s);
    presetButtons.forEach((b, i) => {
      if (sameRect(rect, presets[i].rect)) b.dataset.current = 'true';
      else delete b.dataset.current;
    });
  }

  /** 把欠着的一帧补上：拖动中就按最新的指针位置重算一次，然后重画、刷任务灯。 */
  function flush() {
    if (!dirty) return;
    dirty = false;
    if (drag) {
      const dx = drag.px - drag.sx;
      const dy = drag.py - drag.sy;
      rect = drag.mode === 'move' ? moveRect(drag.startRect, dx, dy) : resizeFromHandle(drag.startRect, drag.handle, dx, dy, lock);
    }
    render();
    if (goals) goals.refresh();
  }

  function schedule() {
    dirty = true;
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; flush(); });
  }

  // ── 图片 ──────────────────────────────────────────────────────────────────
  function showPlaceholder() {
    image.hidden = true;
    placeholder.hidden = false;
  }
  const src = srcFor(config.src, ctx);
  if (!src) showPlaceholder();
  else {
    on(image, 'load', () => {
      if (image.naturalWidth > 0 && image.naturalHeight > 0) stage.style.aspectRatio = `${image.naturalWidth} / ${image.naturalHeight}`;
    });
    on(image, 'error', showPlaceholder);
    image.src = src;
  }

  // ── 指针 ──────────────────────────────────────────────────────────────────
  function toImage(e) {
    const box = stage.getBoundingClientRect();
    return {
      x: box.width ? (e.clientX - box.left) / box.width : 0,
      y: box.height ? (e.clientY - box.top) / box.height : 0,
    };
  }

  on(stage, 'pointerdown', (e) => {
    if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const target = e.target instanceof Element ? e.target : null;
    const handleEl = target && target.closest('[data-handle]');
    const inBox = handleEl || (target && target.closest('[data-role="crop-frame"]'));
    if (!inBox) return;
    const p = toImage(e);
    const mode = handleEl ? 'resize' : 'move';
    drag = { mode, handle: handleEl ? handleEl.dataset.handle : null, startRect: rect, sx: p.x, sy: p.y, px: p.x, py: p.y, pointerId: e.pointerId };
    e.preventDefault();
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // 指针已经不在了（极短时间内按下又抬起）：后面的 pointerup 会让这次拖动正常结束
    }
    frameBox.focus({ preventScroll: true });
    stage.classList.add('is-dragging');
    stage.dataset.dragging = mode === 'move' ? 'move' : drag.handle;
    stage.style.cursor = CURSORS[mode === 'move' ? 'move' : drag.handle];
  });
  on(stage, 'pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const p = toImage(e);
    drag.px = p.x;
    drag.py = p.y;
    schedule();
  });
  function endDrag(cancel) {
    if (!drag) return;
    const { pointerId, startRect } = drag;
    if (cancel) {
      drag = null;
      rect = startRect;
    }
    // 先按最后一次指针位置重算并重画，再结束：松手时的位置就是最终位置，不用等动画帧
    dirty = true;
    flush();
    drag = null;
    stage.classList.remove('is-dragging');
    delete stage.dataset.dragging;
    stage.style.cursor = '';
    if (stage.hasPointerCapture(pointerId)) stage.releasePointerCapture(pointerId);
  }
  on(stage, 'pointerup', () => endDrag(false));
  on(stage, 'pointercancel', () => endDrag(false));
  on(stage, 'lostpointercapture', () => endDrag(false));

  // ── 键盘 ──────────────────────────────────────────────────────────────────
  function scaleBy(d) {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    let w = rect.w + d;
    let h = rect.h + d;
    if (lock) {
      w = Math.max(Math.max(MIN_SIZE, MIN_SIZE * lock), w);
      h = w / lock;
    }
    rect = clampRect({ x: cx - w / 2, y: cy - h / 2, w, h });
  }

  on(frameBox, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? KEY_STEP_FAST : KEY_STEP;
    const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (moves[e.key]) {
      e.preventDefault();
      rect = moveRect(rect, moves[e.key][0] * step, moves[e.key][1] * step);
      schedule();
    } else if (e.key === '+' || e.key === '=' || e.key === 'Add') {
      e.preventDefault();
      scaleBy(step);
      schedule();
    } else if (e.key === '-' || e.key === '_' || e.key === 'Subtract') {
      e.preventDefault();
      scaleBy(-step);
      schedule();
    } else if (e.key === 'Escape' && drag) {
      e.preventDefault();
      endDrag(true);
    }
  });
  // 程序触发的 click（没有 pointerdown）也要能把焦点放到框上，之后才好用键盘
  on(frameBox, 'click', () => frameBox.focus({ preventScroll: true }));

  // ── 按钮 ──────────────────────────────────────────────────────────────────
  on(toggleGrid, 'click', () => {
    grid = !grid;
    renderGrid();
  });
  presetButtons.forEach((b, i) => {
    on(b, 'click', () => {
      rect = presets[i].rect;
      lock = fixedAspect || presets[i].aspect;
      schedule();
    });
  });
  on(reset, 'click', () => {
    rect = initial;
    lock = fixedAspect;
    schedule();
  });

  // ── 收尾 ──────────────────────────────────────────────────────────────────
  function getState() {
    flush();
    return state();
  }
  renderGrid();
  render();
  goals = attachGoals(root, config, ctx, getState);

  return {
    destroy() {
      ac.abort();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      drag = null;
      container.replaceChildren();
    },
    getState,
  };
}

register('crop-frame', mount);

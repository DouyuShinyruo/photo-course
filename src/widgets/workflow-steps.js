// 流程步骤。【阶段 4 · 4.1】【重做 R22，docs/STAGES-2-6.md 11.3】
//
// config: {
//   steps: [ { id, title, text, where? } ]   where：“在哪点、按什么键”的一句话，显示在这一步的标题下面，可省略
//   initial: 0 | '某一步的 id'                逐步讲解从哪一步开始，可省略（默认第一步）
//   orderQuiz: true                          先把步骤打乱，让学员排回 config.steps 里的顺序；排对了才进入逐步讲解
//   seed: 7                                  打乱用的随机种子，可省略（默认 7）
//   goals: [...]                             任务灯（goals.js），可省略
// }
// 行为：
//   逐步讲解：步骤按钮 / 上一步 / 下一步切换，显示当前步骤的标题、在哪点按什么键、说明和已看数量。
//   orderQuiz：挂载后先打乱（createRng，两步以上时保证不是原顺序）。按住一行拖动排序（指针事件）；
//   也可以点选一行后按“上移 / 下移”，或者直接按上下箭头。排对的那一下进入逐步讲解，从 initial 那一步开始。
//   有 goals 就接任务灯，状态变了调 refresh()。
// getState() → { index, id, total, visited, orderCorrect, order }
//   index / id 逐步讲解里当前显示的那一步；排序阶段还没开始讲解、或者没有步骤时是 -1 / null
//   total 步骤数；visited 看过的步骤数（讲解开始时第一步就算看过）；
//   orderCorrect 当前顺序和 config.steps 一致是 true，没开 orderQuiz 是 null；order 步骤 id 按当前顺序排列
// 钩子：step-btn（data-index）、step-title、step-where、step-text、step-prev、step-next、step-progress；
//       排序阶段：order-quiz、step-list、step（data-id、data-index 是当前排第几位，从 0 数）、step-up、step-down、order-status

import { el } from '../core/dom.js';
import { createRng } from '../sim/exposure.js';
import { attachGoals } from './goals.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const DEFAULT_SEED = 7;
// 挪动不到这么多像素算点选，不算拖
const DRAG_THRESHOLD = 4;

/** 把 0 到 n-1 打乱（Fisher–Yates，随机数来自 createRng）。两步以上时保证不是原顺序：否则一挂载就是“排对了”。 */
export function shuffledOrder(n, seed = DEFAULT_SEED) {
  const rng = createRng(seed);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(rng.next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (n > 1 && order.every((v, i) => v === i)) [order[0], order[1]] = [order[1], order[0]];
  return order;
}

const CSS = `
  .workflow-steps { display: flex; flex-direction: column; gap: 10px; }
  /* 这里的容器有自己的 display，会盖掉 hidden 属性，所以要补一条 */
  .workflow-steps [hidden] { display: none !important; }
  .workflow-steps .ws-tabs { display: flex; flex-wrap: wrap; gap: 5px; }
  .workflow-steps .ws-tab { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 4px 12px; font-size: 13px; }
  .workflow-steps .ws-tab[data-current="true"] { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .workflow-steps .ws-card { border: 1px solid var(--line); border-radius: 8px; padding: 12px 16px; background: var(--paper); }
  .workflow-steps .ws-title { margin: 0 0 4px; font-weight: 700; font-size: 17px; }
  .workflow-steps .ws-where { margin: 0 0 6px; font-size: 14px; color: var(--muted); }
  .workflow-steps .ws-text { margin: 0; }
  .workflow-steps .ws-foot { display: flex; align-items: center; gap: 10px; }
  .workflow-steps .ws-btn { border: 1px solid var(--line); background: var(--paper); border-radius: 8px; padding: 5px 12px; font-size: 14px; }
  .workflow-steps .ws-btn:disabled { opacity: 0.4; cursor: default; }
  .workflow-steps .ws-progress { font-size: 13px; color: var(--muted); margin-left: auto; }
  .workflow-steps .ws-empty { color: var(--muted); margin: 0; }

  /* 排顺序 */
  .workflow-steps .ws-sort { display: flex; flex-direction: column; gap: 10px; }
  .workflow-steps .ws-sort-hint { margin: 0; font-size: 14px; color: var(--muted); }
  .workflow-steps .ws-list { display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .workflow-steps .ws-list.is-dragging { user-select: none; }
  /* touch-action: none：手指拖一行的时候页面不跟着滚 */
  .workflow-steps .ws-step { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); cursor: grab; user-select: none; touch-action: none; }
  .workflow-steps .ws-step[data-selected="true"] { border-color: var(--accent); }
  .workflow-steps .ws-step:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  /* 让位的行从原来的格子滑到新的格子；被拖的那行不加过渡，指针走到哪它到哪 */
  .workflow-steps .ws-list.is-dragging:not(.ws-still) .ws-step { transition: transform 160ms ease; }
  .workflow-steps .ws-list.is-dragging:not(.ws-still) .ws-step.is-dragging { transition: none; }
  .workflow-steps .ws-step.is-dragging { z-index: 2; cursor: grabbing; border-color: var(--accent); box-shadow: 0 8px 20px rgba(31, 35, 40, 0.25); }
  .workflow-steps .ws-grip { color: var(--muted); font-size: 15px; line-height: 1; }
  .workflow-steps .ws-num { min-width: 18px; font-family: var(--mono); font-size: 13px; font-weight: 700; }
  .workflow-steps .ws-name { flex: 1; min-width: 0; }
  .workflow-steps .ws-order-status { margin: 0 0 0 auto; font-size: 13px; color: var(--muted); }

  @media print {
    .workflow-steps .ws-sort-hint, .workflow-steps .ws-sort .ws-foot { display: none; }
    .workflow-steps .ws-step { break-inside: avoid; }
  }
`;

function mount(container, config, ctx) {
  widgetStyle('workflow-steps', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const steps = (Array.isArray(config.steps) ? config.steps : []).filter((s) => s && typeof s.id === 'string');
  const n = steps.length;
  const titleOf = (i) => steps[i].title || steps[i].id;
  const indexOfId = (id) => steps.findIndex((s) => s.id === id);
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  let index = 0;
  if (n && config.initial !== undefined) {
    const byId = steps.findIndex((s) => s.id === config.initial);
    if (byId >= 0) index = byId;
    else if (Number.isInteger(config.initial)) index = Math.min(n - 1, Math.max(0, config.initial));
  }

  // 排顺序：开了 orderQuiz 且有两步以上才打乱；排对了（sorted）才进入逐步讲解
  const quiz = !!config.orderQuiz;
  const seed = typeof config.seed === 'number' && Number.isFinite(config.seed) ? config.seed : DEFAULT_SEED;
  let order = quiz ? shuffledOrder(n, seed) : steps.map((_, i) => i);
  let sorted = !quiz || n < 2;
  let selected = null; // 选中的那一步（在 steps 里的下标）；上移 / 下移和方向键动的都是它
  const visited = new Set(n && sorted ? [index] : []);
  let goals = null;
  let drag = null;

  const root = el('div', { class: 'workflow-steps', dataset: { role: 'workflow-steps' } });

  // ── 排顺序 ────────────────────────────────────────────────────────────────
  const list = el('ol', { class: 'ws-list', dataset: { role: 'step-list' } });
  const rows = steps.map((s) =>
    el(
      'li',
      { class: 'ws-step', tabindex: '0', dataset: { role: 'step', id: s.id } },
      el('span', { class: 'ws-grip', text: '⠿' }),
      el('span', { class: 'ws-num' }),
      el('span', { class: 'ws-name', text: s.title || s.id }),
    ),
  );
  const nums = rows.map((row) => row.querySelector('.ws-num'));
  const upBtn = el('button', { type: 'button', class: 'ws-btn', dataset: { role: 'step-up' }, 'aria-label': '上移选中的步骤' }, '↑ 上移');
  const downBtn = el('button', { type: 'button', class: 'ws-btn', dataset: { role: 'step-down' }, 'aria-label': '下移选中的步骤' }, '↓ 下移');
  const orderStatus = el('p', { class: 'ws-order-status', dataset: { role: 'order-status' }, 'aria-live': 'polite' });
  const sort = el(
    'div',
    { class: 'ws-sort', dataset: { role: 'order-quiz' } },
    el('p', { class: 'ws-sort-hint', text: '把这些步骤拖回正确的顺序；也可以点选一步，用“上移 / 下移”或上下箭头调整。' }),
    list,
    el('div', { class: 'ws-foot' }, upBtn, downBtn, orderStatus),
  );

  // ── 逐步讲解 ──────────────────────────────────────────────────────────────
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
  const where = el('p', { class: 'ws-where', dataset: { role: 'step-where' } });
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
    if (index < n - 1) {
      index += 1;
      visited.add(index);
      render();
    }
  });
  root.append(sort, tabs, card, foot);
  container.replaceChildren(root);

  // ── 排顺序的状态 ──────────────────────────────────────────────────────────
  function orderIsCorrect() {
    return order.every((si, p) => si === p);
  }

  /** 选中一步：只改属性，不挪节点（按下的时候正要 setPointerCapture，挪节点会把捕获弄丢）。 */
  function select(si) {
    selected = si;
    syncSelection();
  }

  function syncSelection() {
    rows.forEach((row, si) => {
      if (si === selected) row.dataset.selected = 'true';
      else delete row.dataset.selected;
    });
    const p = selected === null ? -1 : order.indexOf(selected);
    upBtn.disabled = sorted || p <= 0;
    downBtn.disabled = sorted || p < 0 || p === n - 1;
  }

  /** 按当前顺序重画列表：DOM 顺序和看到的一致，读屏和 Tab 也按这个顺序走。 */
  function renderSort() {
    // 挪节点会丢焦点：记住焦点在哪一行，排完放回去，方向键才按得下去
    const active = document.activeElement;
    const focused = active && list.contains(active) ? active : null;
    for (const si of order) list.append(rows[si]);
    order.forEach((si, p) => {
      const row = rows[si];
      row.dataset.index = String(p);
      row.setAttribute('aria-label', `${titleOf(si)}，第 ${p + 1} 位，共 ${n} 位，按上下箭头移动`);
      nums[si].textContent = String(p + 1);
      row.style.transform = '';
    });
    syncSelection();
    if (focused) focused.focus({ preventScroll: true });
  }

  /** 排对了：进入逐步讲解。调用之前列表已经按最后的顺序画好。 */
  function finishSort() {
    sorted = true;
    visited.add(index);
    // 焦点原来在排序的行或按钮上，排完它们都藏起来了：挪到当前步骤的按钮上
    const active = document.activeElement;
    const hadFocus = !!active && sort.contains(active);
    render();
    if (hadFocus) stepBtns[index].focus({ preventScroll: true });
  }

  /** 顺序变了以后：先把列表按新顺序画好（排对了也不例外，藏起来的列表也不留旧顺序）；排对了就进入讲解，否则刷新任务灯。 */
  function afterOrderChange() {
    renderSort();
    if (orderIsCorrect()) finishSort();
    else if (goals) goals.refresh();
  }

  /** 把第 si 步往上（-1）或往下（+1）挪一位。返回有没有动。 */
  function moveStep(si, delta) {
    const from = order.indexOf(si);
    const to = from + delta;
    if (sorted || from < 0 || to < 0 || to >= n) return false;
    order.splice(from, 1);
    order.splice(to, 0, si);
    orderStatus.textContent = `${titleOf(si)}：第 ${to + 1} 位，共 ${n} 位`;
    afterOrderChange();
    return true;
  }

  // 方向键：焦点在哪一行就动哪一行。上下箭头本来会滚页面，所以拦掉
  on(list, 'keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    const row = e.target instanceof Element ? e.target.closest('[data-role="step"]') : null;
    if (!row) return;
    e.preventDefault();
    select(indexOfId(row.dataset.id));
    moveStep(selected, e.key === 'ArrowUp' ? -1 : 1);
  });

  // 点一行是选中（触屏点了再去按上移 / 下移）；焦点落在哪一行也选中哪一行
  const rowOf = (e) => (e.target instanceof Element ? e.target.closest('[data-role="step"]') : null);
  on(list, 'click', (e) => {
    const row = rowOf(e);
    if (sorted || !row) return;
    select(indexOfId(row.dataset.id));
    row.focus({ preventScroll: true });
  });
  on(list, 'focusin', (e) => {
    const row = rowOf(e);
    if (sorted || !row) return;
    select(indexOfId(row.dataset.id));
  });

  // “上移 / 下移”动选中的那一步。按到头、按钮变灰时焦点挪到另一个上，键盘才用得下去
  on(upBtn, 'click', () => pressMove(-1));
  on(downBtn, 'click', () => pressMove(1));
  function pressMove(delta) {
    if (selected === null || !moveStep(selected, delta)) return;
    const pressed = delta < 0 ? upBtn : downBtn;
    const other = delta < 0 ? downBtn : upBtn;
    if (pressed.disabled) other.focus({ preventScroll: true });
  }

  // ── 拖动 ──────────────────────────────────────────────────────────────────
  on(list, 'pointerdown', (e) => {
    if (sorted || drag || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const row = rowOf(e);
    if (!row) return;
    const si = indexOfId(row.dataset.id);
    if (si < 0) return;
    select(si);
    drag = {
      si,
      row,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      py: e.clientY,
      active: false,
      startIndex: order.indexOf(si),
      startOrder: order.slice(),
      tops: [],
      heights: [],
      domIndex: null,
      raf: 0,
    };
    // 不拦的话会选中文字，触屏上还会跟着出一套兼容的鼠标事件
    e.preventDefault();
    try {
      row.setPointerCapture(e.pointerId);
    } catch {
      // 按下就抬起，指针已经不在了：后面的 pointerup 照常结束这一次
    }
  });

  on(list, 'pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.py = e.clientY;
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < DRAG_THRESHOLD) return;
      beginDrag();
    }
    // 指针事件来得很密：一个动画帧最多重排一次
    if (!drag.raf) drag.raf = requestAnimationFrame(dragFrame);
  });

  function beginDrag() {
    const d = drag;
    d.active = true;
    // 每一行现在占的格子（顶边和高，相对 list）。拖动中 DOM 不动、行靠 transform 换位置，所以格子一直不变
    const base = list.getBoundingClientRect().top;
    d.domIndex = new Map();
    [...list.children].forEach((node, k) => {
      const rect = node.getBoundingClientRect();
      d.tops.push(rect.top - base);
      d.heights.push(rect.height);
      d.domIndex.set(indexOfId(node.dataset.id), k);
    });
    d.row.classList.add('is-dragging');
    list.classList.add('is-dragging');
    if (reduceMotion) list.classList.add('ws-still');
    list.dataset.dragging = steps[d.si].id;
  }

  /** 按指针现在的位置重排一次。 */
  function stepDrag(d) {
    const dy = d.py - d.startY;
    // 被拖的行，中心现在在哪
    const center = d.tops[d.startIndex] + d.heights[d.startIndex] / 2 + dy;
    // 离它最近的格子就是它该去的格子
    let best = order.indexOf(d.si);
    let bestDist = Infinity;
    d.tops.forEach((top, p) => {
      const dist = Math.abs(top + d.heights[p] / 2 - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = p;
      }
    });
    const cur = order.indexOf(d.si);
    if (best !== cur) {
      order.splice(cur, 1);
      order.splice(best, 0, d.si);
    }
    order.forEach((si, p) => {
      // 被拖的行跟着指针走；其余的行滑到自己该在的格子
      rows[si].style.transform = `translateY(${si === d.si ? dy : d.tops[p] - d.tops[d.domIndex.get(si)]}px)`;
      rows[si].dataset.index = String(p);
      nums[si].textContent = String(p + 1);
    });
  }

  function dragFrame() {
    if (!drag) return;
    drag.raf = 0;
    stepDrag(drag);
  }

  function endDrag(cancel) {
    const d = drag;
    if (!d) return;
    drag = null;
    if (d.raf) cancelAnimationFrame(d.raf);
    if (!d.active) {
      // 没拖起来：点一下是选中
      d.row.focus({ preventScroll: true });
      return;
    }
    // 先按最后一次指针位置重排再结束：松手时的位置就是最终位置，不等动画帧
    stepDrag(d);
    d.row.classList.remove('is-dragging');
    list.classList.remove('is-dragging', 'ws-still');
    delete list.dataset.dragging;
    if (d.row.hasPointerCapture(d.pointerId)) d.row.releasePointerCapture(d.pointerId);
    if (cancel) order = d.startOrder;
    afterOrderChange();
    // 重画列表时焦点会回到拖之前有焦点的那一行，选中项也跟着过去；刚拖过的这一行才是选中的，焦点挪回来。
    // 排完了就不挪：那时焦点已经在当前步骤的按钮上
    if (!sorted) d.row.focus({ preventScroll: true });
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

  // ── 画界面 ────────────────────────────────────────────────────────────────
  function render() {
    sort.hidden = true;
    if (!n) {
      tabs.hidden = true;
      title.textContent = '';
      text.textContent = '';
      card.replaceChildren(el('p', { class: 'ws-empty', text: '还没有配置步骤。' }));
      prev.disabled = true;
      next.disabled = true;
      progress.textContent = '';
    } else if (!sorted) {
      // 排序阶段：逐步讲解的部分先藏起来
      tabs.hidden = true;
      card.hidden = true;
      foot.hidden = true;
      sort.hidden = false;
      renderSort();
    } else {
      tabs.hidden = false;
      card.hidden = false;
      foot.hidden = false;
      const s = steps[index];
      stepBtns.forEach((b, i) => {
        if (i === index) b.dataset.current = 'true';
        else delete b.dataset.current;
      });
      title.textContent = s.title || s.id;
      // “在哪点、按什么键”写在标题下面；这一步没给就不显示
      if (typeof s.where === 'string' && s.where.trim()) {
        where.textContent = s.where;
        title.after(where);
      } else {
        where.remove();
      }
      text.textContent = s.text || '';
      prev.disabled = index === 0;
      next.disabled = index === n - 1;
      progress.textContent = `第 ${index + 1} / ${n} 步 · 已看 ${visited.size} 步`;
    }
    if (goals) goals.refresh();
  }

  function getState() {
    const ids = order.map((si) => steps[si].id);
    const orderCorrect = quiz ? orderIsCorrect() : null;
    return n && sorted
      ? { index, id: steps[index].id, total: n, visited: visited.size, orderCorrect, order: ids }
      : { index: -1, id: null, total: n, visited: 0, orderCorrect, order: ids };
  }

  render();
  goals = attachGoals(root, config, ctx, getState);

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

register('workflow-steps', mount);

// 时间线画廊。【重做 R16，docs/STAGES-2-6.md 11.3】
// 摄影史读片用：一条横向时间轴，点一个节点看一张作品。
//
// config: {
//   title: '……'              标题，可省略；有就显示在最上面
//   axisLabel: '……'          时间轴的无障碍名字，可省略（默认“时间轴”）
//   items: [{ year, label?, name, title, look, src?, url? }]
//     year   数字。按它从小到大排，同年的保持原顺序
//     label  轴上和读片卡上显示的年份文字，可省略（省略时显示 year）。像“1850 年代”“1908–12”这种不是一个数字的时段用它
//     name  摄影师；title 作品名；look “看什么”
//     src   图的路径，相对 assets/，不带 assets/ 前缀。可省略
//     url   原作的页面，可省略；只认 http(s):// 开头的
//   goals: [...]             任务灯（goals.js），可省略
// }
//
// 行为：
//   挂载时停在第一个节点上，它算看过。点节点、按左右方向键（Home / End 跳到两头）、点“上一张 / 下一张”
//   都换读片卡，两头停住。轴装不下时横向滚动，换了节点就把它滚到中间。
//   整条轴是 Tab 里的一个停靠点，节点用方向键走到，焦点跟着选择走；点节点时焦点也落到它上面。
//   图：src 在 ctx.manifest 里登记过才显示图和署名；写了 src 但没登记、加载失败，换成占位框（这是编写错误，验收时要清零），不报错，文字照常。
//        没写 src 的条目不出占位框：别的条目有图时，图这一栏换成一块年份牌，卡片的高度和文字的位置不变；整条都没有图时读片卡是单栏。
//   看过的节点打勾，只记在组件里，不写草稿。
//   没有可用的条目（items 不是数组、是空的、year 都不是数字）时只显示一句提示。
//   位置或“看过”变了就调一次任务灯的 refresh()。
// getState() → { index, visited, visitedCount, total, done }
//   index 现在停在哪个节点（排好之后的位置）；visited 看过的位置，从小到大；total 条目数；done 全部看过。
//   visitedCount 看过的个数（给任务灯的条件用）；没有可用的条目时是 { index: null, visited: [], visitedCount: 0, total: 0, done: false }。
// 钩子：timeline-axis、timeline-node（data-index、data-year、data-visited）、timeline-card、
//       timeline-image（src 没登记或加载失败时 data-missing="true"；没写 src 时顶在图的位置上的年份牌 data-plate="true"）、
//       timeline-link、timeline-prev、timeline-next

import { creditText } from '../core/assets.js';
import { el } from '../core/dom.js';
import { attachGoals } from './goals.js';
import { srcFor } from './local-images.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';
import { orderItems, stepIndex } from './timeline/model.js';

// 样式在 mount() 里注入而不是模块顶层：试玩脚本会在 Node 里 import 组件总入口，
// 顶层碰 document 会把整个入口拖崩。
const CSS = `
  .timeline { display: grid; gap: 14px; }
  .timeline .tl-title { margin: 0; font-size: 17px; }
  .timeline .tl-empty { margin: 0; color: var(--muted); }

  /* 时间轴。装不下时横向滚动；四周留出焦点框的地方，免得被 overflow 裁掉 */
  .timeline .tl-axis { overflow-x: auto; overflow-y: hidden; padding: 6px 4px 4px; border-radius: 8px; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
  .timeline .tl-axis:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  /* 装得下时居中，装不下时按内容的宽度横向滚动 */
  .timeline .tl-track { display: flex; width: max-content; min-width: 100%; justify-content: center; }
  .timeline .tl-node { position: relative; display: flex; flex-direction: column; align-items: center; gap: 5px; min-width: 72px; padding: 2px 10px 6px; border: 0; border-radius: 8px; background: none; color: var(--muted); font: inherit; line-height: 1.4; }
  .timeline .tl-node:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  /* 连线：每个节点画自己左右各一半，第一个不画左半、最后一个不画右半。top 是圆点的中心（上内边距 2 + 半径 9）减去线宽的一半 */
  .timeline .tl-node::before, .timeline .tl-node::after { content: ""; position: absolute; top: 10px; width: 50%; height: 2px; background: var(--line); }
  .timeline .tl-node::before { left: 0; }
  .timeline .tl-node::after { right: 0; }
  .timeline .tl-node:first-child::before, .timeline .tl-node:last-child::after { display: none; }
  .timeline .tl-dot { position: relative; z-index: 1; display: grid; place-items: center; width: 18px; height: 18px; border: 2px solid var(--muted); border-radius: 50%; background: var(--paper); color: #fff; font-size: 11px; font-weight: 700; line-height: 1; }
  .timeline .tl-dot::after { content: "✓"; visibility: hidden; }
  .timeline .tl-node[data-visited="true"] .tl-dot { background: var(--c-ec); border-color: var(--c-ec); }
  .timeline .tl-node[data-visited="true"] .tl-dot::after { visibility: visible; }
  .timeline .tl-node[aria-current="true"] .tl-dot { box-shadow: 0 0 0 3px rgba(47, 111, 143, 0.3); }
  .timeline .tl-node:hover .tl-dot { border-color: var(--accent); }
  .timeline .tl-year { font-family: var(--mono); font-size: 13px; white-space: nowrap; }
  .timeline .tl-node[aria-current="true"] .tl-year { color: var(--accent); font-weight: 700; }
  /* 只给读屏软件看的文字 */
  .timeline .tl-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; border: 0; }

  /* 读片卡 */
  .timeline .tl-card { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; padding: 14px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--paper); }
  /* 有图的时间线一直是两栏。图这一栏定死高宽比（差不多是 3:2 的图加一行署名），图占剩下的那一行、署名在最后一行：
     有图、年份牌、署名换行，卡片的高度都不变，“上一张 / 下一张”不会在鼠标底下跳，文字也不换位置 */
  .timeline .tl-card.tl-with-media { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); }
  .timeline .tl-media { min-width: 0; margin: 0; display: grid; grid-template-rows: minmax(0, 1fr) auto; aspect-ratio: 11 / 8; }
  /* 年份牌：没写 src 的条目顶在图的位置上的那一块。年份和人名卡片上都有，所以对读屏软件隐藏 */
  .timeline .tl-plate { grid-template-rows: minmax(0, 1fr); place-items: center; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--muted); }
  .timeline .tl-yearplate { display: grid; gap: 2px; justify-items: center; padding: 12px; text-align: center; }
  .timeline .tl-plate-year { font-family: var(--mono); font-size: 34px; font-weight: 700; line-height: 1.15; }
  .timeline .tl-plate-name { font-size: 15px; }
  .timeline .tl-img { display: block; width: 100%; height: 100%; min-height: 0; object-fit: contain; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); }
  .timeline .tl-credit { margin-top: 6px; font-size: 13px; line-height: 1.5; color: var(--muted); }
  .timeline .tl-missing { display: grid; place-items: center; min-height: 0; border: 2px dashed var(--line); border-radius: 8px; color: var(--muted); background: repeating-linear-gradient(45deg, #fbfaf7, #fbfaf7 12px, #f5f3ee 12px, #f5f3ee 24px); }
  .timeline .tl-body { min-width: 0; }
  .timeline .tl-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; margin: 0 0 4px; }
  .timeline .tl-when { font-family: var(--mono); font-size: 22px; font-weight: 700; line-height: 1.2; color: var(--accent); }
  .timeline .tl-who { font-size: 17px; font-weight: 600; }
  .timeline .tl-work { margin: 0 0 10px; }
  .timeline .tl-look { margin: 0; }
  .timeline .tl-look-label { display: block; margin-bottom: 2px; font-size: 13px; font-weight: 600; letter-spacing: 0.04em; color: var(--muted); }
  .timeline .tl-link { display: inline-block; margin-top: 12px; font-weight: 600; }
  /* 窄屏单栏：图在上、文字在下，卡片的高度本来就跟文字长短走，年份牌就不用出了 */
  @media (max-width: 640px) { .timeline .tl-card.tl-with-media { grid-template-columns: 1fr; } .timeline .tl-plate { display: none; } }

  /* 上一张 / 下一张 */
  .timeline .tl-nav { display: flex; align-items: center; justify-content: center; gap: 14px; }
  .timeline .tl-nav .btn { min-width: 96px; }
  .timeline .tl-nav .btn[aria-disabled="true"] { opacity: 0.5; cursor: default; }
  .timeline .tl-count { min-width: 56px; text-align: center; font-family: var(--mono); font-size: 14px; color: var(--muted); }

  @media print {
    /* 纸上不能滚：节点换行排开，连线不要了 */
    .timeline .tl-axis { overflow: visible; }
    .timeline .tl-track { width: auto; flex-wrap: wrap; justify-content: flex-start; }
    .timeline .tl-node::before, .timeline .tl-node::after { display: none; }
    .timeline .tl-nav { display: none; }
    .timeline .tl-card { break-inside: avoid; }
  }
`;

const text = (v) => (v == null ? '' : String(v));
/** 人名加作品名：节点的无障碍名字和图的 alt 用它。 */
const workLabel = (item) => [text(item.name), text(item.title)].filter(Boolean).join(' ');
// 轴上和卡片上显示的年份：写了 label 就用 label（“1850 年代”这种），否则显示数字
const yearLabel = (item) => (typeof item.label === 'string' && item.label.trim()) || String(item.year);
const isHttpUrl = (v) => typeof v === 'string' && /^https?:\/\/\S+$/i.test(v.trim());

/**
 * 在 ctx.manifest 里找这张图，找不到返回 null。
 * 不用 assets.js 的 findAsset：它查的是 app.js 启动时 setManifest 存下的那份全局清单，调试台不调 setManifest、
 * 只把场景里的清单片段放进 ctx.manifest。课页上两份是同一份，所以这里只认 ctx.manifest。
 * 路径的归一化和 findAsset 一致（去掉首尾斜杠和 assets/ 前缀）。
 */
function findInManifest(manifest, src) {
  if (!Array.isArray(manifest) || typeof src !== 'string' || !src.trim()) return null;
  const file = src.trim().replace(/^\/+|\/+$/g, '').replace(/^assets\//, '');
  return manifest.find((e) => e && e.file === file) || null;
}

function mount(container, config, ctx) {
  widgetStyle('timeline', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const cfg = config || {};
  const items = orderItems(cfg.items);
  const total = items.length;

  let index = null;
  const visited = new Set();
  let goals = null;

  function getState() {
    return {
      index,
      visited: [...visited].sort((a, b) => a - b),
      visitedCount: visited.size,
      total,
      done: total > 0 && visited.size === total,
    };
  }

  const root = el('div', { class: 'timeline' });
  container.replaceChildren(root);
  if (cfg.title) root.append(el('h3', { class: 'tl-title', text: cfg.title }));
  if (total) buildGallery();
  else root.append(el('p', { class: 'tl-empty', text: '时间线还没有内容。' }));
  // 任务面板画在最下面。attachGoals 会按现在的状态先刷新一次
  goals = attachGoals(root, cfg, ctx, getState);

  function buildGallery() {
    // ── 时间轴 ────────────────────────────────────────────────────────────
    const axis = el('div', {
      class: 'tl-axis',
      role: 'group',
      tabindex: '0',
      'aria-label': cfg.axisLabel || '时间轴',
      dataset: { role: 'timeline-axis' },
    });
    const track = el('div', { class: 'tl-track' });
    // 节点不进 Tab 顺序（tabindex = -1），整条轴是一个停靠点，节点用方向键走到
    const nodes = items.map((item, i) => {
      const btn = el(
        'button',
        {
          type: 'button',
          class: 'tl-node',
          tabindex: '-1',
          title: [yearLabel(item), workLabel(item)].filter(Boolean).join(' '),
          dataset: { role: 'timeline-node', index: String(i), year: String(item.year), visited: 'false' },
        },
        el('span', { class: 'tl-dot', 'aria-hidden': 'true' }),
        el('span', { class: 'tl-year', text: yearLabel(item) }),
        // 年份后面跟人名和作品名：同年的两个节点，读屏软件也分得开
        el('span', { class: 'tl-sr', text: workLabel(item) }),
        el('span', { class: 'tl-sr tl-seen', text: '，已看过', hidden: true }),
      );
      on(btn, 'click', () => select(i, { focus: true }));
      return btn;
    });
    track.append(...nodes);
    axis.append(track);

    on(axis, 'keydown', (e) => {
      // 带修饰键的留给浏览器（Alt + ← 是后退，Shift + Home 是选文字）
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target =
        e.key === 'ArrowRight' ? stepIndex(index, 1, total) :
        e.key === 'ArrowLeft' ? stepIndex(index, -1, total) :
        e.key === 'Home' ? stepIndex(index, -total, total) :
        e.key === 'End' ? stepIndex(index, total, total) : undefined;
      if (target === undefined) return;
      // 不拦的话浏览器还会把轴自己滚一截，和 select 里的“滚到中间”叠在一起
      e.preventDefault();
      if (target !== index) select(target, { focus: true });
    });

    // ── 读片卡 ────────────────────────────────────────────────────────────
    // 这条时间线里只要有一个条目写了 src，读片卡就一直是两栏（样式里的 tl-with-media）
    const hasSrc = (item) => typeof item.src === 'string' && !!item.src.trim();
    const withMedia = items.some(hasSrc);
    const card = el('article', { class: withMedia ? 'tl-card tl-with-media' : 'tl-card', 'aria-live': 'polite', dataset: { role: 'timeline-card' } });
    const whenEl = el('span', { class: 'tl-when' });
    const whoEl = el('span', { class: 'tl-who' });
    const workEl = el('p', { class: 'tl-work' });
    const lookText = el('span');
    const lookEl = el('p', { class: 'tl-look' }, el('span', { class: 'tl-look-label', text: '看什么' }), lookText);
    const link = el('a', { class: 'tl-link', target: '_blank', rel: 'noopener noreferrer', text: '去看原作', dataset: { role: 'timeline-link' } });
    const body = el('div', { class: 'tl-body' }, el('p', { class: 'tl-head' }, whenEl, whoEl), workEl, lookEl);
    card.append(body);

    // 每个条目的图只建一次，回过头再看不用重新加载
    const mediaCache = new Map();
    let mediaEl = null;

    function showMissing(figure) {
      figure.replaceChildren(el('div', { class: 'tl-missing', text: '图片暂缺' }));
      figure.dataset.missing = 'true';
    }

    /** 这个条目占图那一栏的元素：没写 src 就不是图；清单里登记过才是 <figure>（<img> 和署名）；
     *  写了 src 但清单里没有、或文件加载失败，才是占位框。 */
    function mediaFor(i) {
      if (mediaCache.has(i)) return mediaCache.get(i);
      const item = items[i];
      let media = null;
      if (!hasSrc(item)) {
        // 没写 src 不是缺图，不出占位框。别的条目有图时，这一栏换成年份牌，撑住卡片的高度；
        // 整条时间线都没有图时卡片是单栏，什么都不出
        if (withMedia) {
          media = el(
            'div',
            { class: 'tl-media tl-plate', 'aria-hidden': 'true', dataset: { role: 'timeline-image', plate: 'true' } },
            el('div', { class: 'tl-yearplate' }, el('span', { class: 'tl-plate-year', text: yearLabel(item) }), el('span', { class: 'tl-plate-name', text: text(item.name) })),
          );
        }
      } else {
        const entry = findInManifest(ctx && ctx.manifest, item.src);
        const url = entry ? srcFor(item.src, ctx) : null;
        const figure = el('figure', { class: 'tl-media', dataset: { role: 'timeline-image' } });
        if (entry && url) {
          const img = el('img', { class: 'tl-img', src: url, alt: workLabel(item), decoding: 'async' });
          // 文件在但不是图片、传到一半断了：都走 error。换成占位框，文字照常
          on(img, 'error', () => showMissing(figure));
          figure.append(img, el('figcaption', { class: 'tl-credit', text: creditText(entry) }));
        } else showMissing(figure);
        media = figure;
      }
      mediaCache.set(i, media);
      return media;
    }

    function renderCard(i) {
      const item = items[i];
      whenEl.textContent = yearLabel(item);
      whoEl.textContent = text(item.name);
      workEl.textContent = text(item.title);
      lookText.textContent = text(item.look);
      // 没写的栏不占地方
      whoEl.hidden = !whoEl.textContent;
      workEl.hidden = !workEl.textContent;
      lookEl.hidden = !lookText.textContent;
      const media = mediaFor(i);
      if (media !== mediaEl) {
        if (mediaEl) mediaEl.remove();
        if (media) card.prepend(media);
        mediaEl = media;
      }
      if (isHttpUrl(item.url)) {
        link.href = item.url.trim();
        body.append(link);
      } else link.remove();
    }

    /** 把第 i 个节点换成当前节点并记成看过。prev 是刚才的节点（第一次没有）。 */
    function show(i, prev) {
      if (prev !== null) nodes[prev].removeAttribute('aria-current');
      index = i;
      visited.add(i);
      const node = nodes[i];
      node.setAttribute('aria-current', 'true');
      if (node.dataset.visited !== 'true') {
        node.dataset.visited = 'true';
        node.querySelector('.tl-seen').hidden = false;
      }
      renderCard(i);
      updateNav();
    }

    /** 跳到第 i 个节点。focus：把焦点也挪过去（键盘移动、点节点）。 */
    function select(i, { focus = false } = {}) {
      if (i === null) return;
      if (i === index) {
        if (focus) nodes[i].focus({ preventScroll: true });
        return;
      }
      show(i, index);
      if (focus) nodes[i].focus({ preventScroll: true });
      // 轴装得下就不用滚。装不下才在轴里把它滚到中间：只动轴自己的 scrollLeft，页面不跟着滚
      if (axis.scrollWidth > axis.clientWidth) {
        axis.scrollLeft = nodes[i].offsetLeft - (axis.clientWidth - nodes[i].offsetWidth) / 2;
      }
      if (goals) goals.refresh();
    }

    // ── 上一张 / 下一张 ───────────────────────────────────────────────────
    const prevBtn = el('button', { type: 'button', class: 'btn secondary', text: '上一张', dataset: { role: 'timeline-prev' } });
    const nextBtn = el('button', { type: 'button', class: 'btn secondary', text: '下一张', dataset: { role: 'timeline-next' } });
    const count = el('span', { class: 'tl-count', 'aria-hidden': 'true' });
    function updateNav() {
      // 到头的按钮不用 disabled：disabled 会让停在它上面的键盘焦点掉回页面顶部。按了不动就行
      prevBtn.setAttribute('aria-disabled', String(index === 0));
      nextBtn.setAttribute('aria-disabled', String(index === total - 1));
      count.textContent = `${index + 1} / ${total}`;
    }
    on(prevBtn, 'click', () => select(stepIndex(index, -1, total)));
    on(nextBtn, 'click', () => select(stepIndex(index, 1, total)));
    const nav = el('div', { class: 'tl-nav' }, prevBtn, count, nextBtn);

    root.append(axis, card, nav);
    show(0, null);
  }

  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState,
  };
}

register('timeline', mount);

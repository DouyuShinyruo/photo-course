// 联系表。【重做 R17，docs/STAGES-2-6.md 11.3】阶段 6 · 6.2 拍摄与联系表，收尾课也用
// 摄影师拍完一卷，把整卷印在一张相纸上摊开看：先多拍，再挑。学员在这里导入自己一次拍摄的照片，
// 逐张决定保留还是舍弃，再生成一张带编号的联系表，可以下载成 PNG。
//
// config: {
//   title: '……'                 标题，可省略
//   columns: 5                   联系表每行几格，默认 5（1 到 8）
//   images: [{ id, src, alt }]   演示图，可省略。排在导入的照片前面，一开始全部保留；
//                                地址经 srcFor 解析，加载不到显示占位框；alt 当文件名用
//   goals: [...]                 任务灯（goals.js），可省略
// }
//
// 行为：
//   “导入照片”（cs-import）调 pickImages()：用户取消返回空数组，不算错误，什么都不变。
//   导入的照片只在本页面内存里（local-images.js），卡片上显示缩略图（thumb）。
//   每张用 cs-toggle 切换保留 / 舍弃。导入过的照片只把文件名和选择写进草稿
//   （键 `<课文 id>/contact-sheet`，值 { kept: [文件名], dropped: [文件名] }，切换一次写一次，不防抖），
//   再导入同名文件时按草稿恢复；演示图的保留状态不记。
//   “生成联系表”（cs-generate）把保留的照片（看 cs-item 的 data-kept）画到 cs-canvas 上：白底，按 columns 排成网格，
//   每格 contain 地放进 160×107 的框，格子下面写“序号 · 文件名”。导入的照片用原图（url）画，要先解码，
//   所以生成可能是异步的。一张都没保留时不能生成，cs-status 里提示。
//   “下载”（cs-download）把画布导出成 联系表-月日-时分.png。“清空”（cs-clear）释放导入的照片（forgetImages），
//   演示图留着，草稿不删。改了保留状态、重新导入、清空，已生成的表都作废（画布清掉）。
//   有 goals 就接任务灯，状态变了调 refresh()。
// getState() → { kept: [id...], keptCount, total, imported, generated }
//   kept 按显示顺序（演示图在前）列出保留的条目 id；keptCount 是它的长度；total 是演示图加导入的照片数；
//   imported 是当前导入着的照片数；generated 表示现在有一张生成好的联系表。
// 钩子：cs-import、cs-item（data-id、data-kept）、cs-toggle（data-id、data-kept）、cs-generate、cs-canvas、
//       cs-download、cs-clear、cs-status

import { el } from '../core/dom.js';
import { attachGoals } from './goals.js';
import { forgetImages, getImage, pickImages, srcFor } from './local-images.js';
import { loadDraft, saveDraft } from './persist.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const CELL_W = 160;
const CELL_H = 107;
const LABEL_H = 24;
const GAP = 10;
const PAD = 16;

const CSS = `
  .contact-sheet { display: flex; flex-direction: column; gap: 12px; }
  .contact-sheet .cs-title { margin: 0; font-size: 17px; }

  /* 工具条：导入、生成、下载、清空，后面跟状态文字 */
  .contact-sheet .cs-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; }
  .contact-sheet .cs-btn { border: 1px solid var(--line); background: var(--paper); color: var(--ink); border-radius: 8px; padding: 6px 14px; font-size: 14px; cursor: pointer; }
  .contact-sheet .cs-btn:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
  .contact-sheet .cs-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .contact-sheet .cs-btn:disabled { opacity: 0.45; cursor: default; }
  .contact-sheet .cs-btn.cs-primary { border-color: var(--accent); background: var(--accent); color: #fff; }
  .contact-sheet .cs-btn.cs-primary:hover:not(:disabled) { color: #fff; filter: brightness(1.08); }
  .contact-sheet .cs-status { font-size: 14px; color: var(--muted); }

  /* 生成好的联系表。画布本身是 160×107 的格子，窄屏按容器宽度缩小 */
  .contact-sheet .cs-canvas { display: block; max-width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px; background: #fff; }

  /* 候选照片 */
  .contact-sheet .cs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
  .contact-sheet .cs-card { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; background: var(--paper); transition: opacity 120ms; }
  .contact-sheet .cs-card[data-kept="false"] { opacity: 0.55; }
  .contact-sheet .cs-media { position: relative; width: 100%; aspect-ratio: 3 / 2; background: #ece9e1; }
  /* 联系表不裁图：整张放进去看 */
  .contact-sheet .cs-thumb { display: block; width: 100%; height: 100%; object-fit: contain; }
  .contact-sheet .cs-thumb[hidden] { display: none; }
  .contact-sheet .cs-missing { position: absolute; inset: 6px; display: grid; place-items: center; border: 2px dashed var(--line); border-radius: 6px; color: var(--muted); font-size: 13px; }
  .contact-sheet .cs-missing[hidden] { display: none; }
  .contact-sheet .cs-meta { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 5px 8px; font-size: 12px; }
  .contact-sheet .cs-name { flex: 1; min-width: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .contact-sheet .cs-toggle { flex: none; border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 2px 9px; font-size: 12px; white-space: nowrap; cursor: pointer; }
  .contact-sheet .cs-toggle:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .contact-sheet .cs-toggle[data-kept="true"] { background: #e6f4ec; border-color: var(--c-ec); color: #17573a; font-weight: 600; }
  .contact-sheet .cs-toggle[data-kept="false"] { color: var(--muted); }
  .contact-sheet .cs-empty { margin: 0; color: var(--muted); }
  .contact-sheet .cs-empty[hidden] { display: none; }

  @media print {
    .contact-sheet .cs-bar, .contact-sheet .cs-grid, .contact-sheet .cs-empty { display: none; }
    .contact-sheet .cs-canvas { max-width: none; border: 0; }
  }
`;

const pad2 = (n) => String(n).padStart(2, '0');

/** 下载文件名里的时间：月日-时分。 */
function stampNow() {
  const d = new Date();
  return `${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
}

/** 文字画出来超过 max 像素就截掉末尾加省略号。 */
function fitText(g, text, max) {
  if (g.measureText(text).width <= max) return text;
  let out = text;
  while (out.length > 1 && g.measureText(`${out}…`).width > max) out = out.slice(0, -1);
  return `${out}…`;
}

/** 读草稿。形状不对（旧版本、被改过）就当没有。 */
function readDraft(key) {
  const d = loadDraft(key);
  const names = (v) => (Array.isArray(v) ? v.map(String) : []);
  return d && typeof d === 'object' ? { kept: names(d.kept), dropped: names(d.dropped) } : { kept: [], dropped: [] };
}

function mount(container, config, ctx) {
  widgetStyle('contact-sheet', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const cfg = config || {};
  const columns = Math.max(1, Math.min(8, Number(cfg.columns) || 5));
  const lessonId = (ctx && ctx.lesson && ctx.lesson.id) || 'debug';
  const draftKey = `${lessonId}/contact-sheet`;

  // 条目：演示图在前，导入的照片按导入先后接在后面
  const items = [];
  const byId = new Map();
  for (const im of Array.isArray(cfg.images) ? cfg.images : []) {
    if (!im || typeof im.id !== 'string' || !im.id || byId.has(im.id)) continue;
    const item = { id: im.id, kind: 'demo', name: im.alt || im.id, src: typeof im.src === 'string' ? im.src : null };
    items.push(item);
    byId.set(item.id, item);
  }
  const demoCount = items.length;
  const kept = new Set(items.map((it) => it.id));
  const cards = new Map(); // id → { card, toggle, img }
  const originals = new Map(); // 导入照片的原图，生成联系表时才解码
  const timers = new Set();
  let draft = readDraft(draftKey);
  let generated = false;
  let busy = false;
  let token = 0; // 每作废一次加一：异步生成回来时对不上号就丢掉
  let note = '';
  let goals = null;

  // ── 骨架 ──────────────────────────────────────────────────────────────────
  const root = el('div', { class: 'contact-sheet', dataset: { role: 'contact-sheet' } });
  if (cfg.title) root.append(el('h3', { class: 'cs-title', text: cfg.title }));
  const importBtn = el('button', { type: 'button', class: 'cs-btn', dataset: { role: 'cs-import' } }, '导入照片');
  const genBtn = el('button', { type: 'button', class: 'cs-btn cs-primary', dataset: { role: 'cs-generate' } }, '生成联系表');
  const dlBtn = el('button', { type: 'button', class: 'cs-btn', dataset: { role: 'cs-download' } }, '下载');
  const clearBtn = el('button', { type: 'button', class: 'cs-btn', dataset: { role: 'cs-clear' } }, '清空');
  const status = el('span', { class: 'cs-status', dataset: { role: 'cs-status' } });
  const sheet = el('div', { class: 'cs-sheet' });
  const grid = el('div', { class: 'cs-grid' });
  const empty = el('p', { class: 'cs-empty', text: '还没有可用的照片。点“导入照片”把自己的照片放进来。' });
  root.append(el('div', { class: 'cs-bar' }, importBtn, genBtn, dlBtn, clearBtn, status), sheet, grid, empty);
  container.replaceChildren(root);

  function cardFor(item) {
    const img = el('img', { class: 'cs-thumb', alt: item.name, loading: 'lazy', decoding: 'async', draggable: 'false' });
    const missing = el('div', { class: 'cs-missing', text: '图片暂缺', hidden: true });
    // 导入的照片写 'local:<id>'，srcFor 会换成缩略图地址；条目已经被释放时返回 null，直接显示占位框
    const url = srcFor(item.kind === 'local' ? `local:${item.id}` : item.src, ctx);
    if (!url) showMissing();
    else {
      on(img, 'error', showMissing);
      img.src = url;
    }
    function showMissing() {
      img.hidden = true;
      missing.hidden = false;
    }
    const toggleBtn = el('button', { type: 'button', class: 'cs-toggle', dataset: { role: 'cs-toggle', id: item.id } }, '已保留');
    on(toggleBtn, 'click', () => toggle(item.id));
    const card = el(
      'div',
      { class: 'cs-card', dataset: { role: 'cs-item', id: item.id } },
      el('div', { class: 'cs-media' }, img, missing),
      el('div', { class: 'cs-meta' }, el('span', { class: 'cs-name', text: item.name, title: item.name }), toggleBtn),
    );
    return { card, toggle: toggleBtn, img };
  }
  for (const item of items) cards.set(item.id, cardFor(item));

  // ── 草稿 ──────────────────────────────────────────────────────────────────
  /** 把导入过的照片的选择写回草稿。记住的永远是“导入过的文件”，现在没导入的那些不丢。 */
  function saveSelection() {
    const keptNames = new Set(draft.kept);
    const droppedNames = new Set(draft.dropped);
    for (const item of items) {
      if (item.kind !== 'local') continue;
      if (kept.has(item.id)) {
        keptNames.add(item.name);
        droppedNames.delete(item.name);
      } else {
        droppedNames.add(item.name);
        keptNames.delete(item.name);
      }
    }
    draft = { kept: [...keptNames], dropped: [...droppedNames] };
    saveDraft(draftKey, draft);
  }

  // ── 保留 / 舍弃 ───────────────────────────────────────────────────────────
  function toggle(id) {
    if (!byId.has(id)) return;
    if (kept.has(id)) kept.delete(id);
    else kept.add(id);
    saveSelection();
    note = '';
    invalidate();
    render();
  }

  // ── 生成 ──────────────────────────────────────────────────────────────────
  /** 已生成的表作废；正在解码的那一次也一并作废。调用的人接着 render()。 */
  function invalidate() {
    generated = false;
    busy = false;
    token += 1;
    sheet.replaceChildren();
  }

  /** 画进联系表用的图：演示图就是卡片上那张（本来就是原图），导入的照片是另外解码的原图。没有可用的返回 null。 */
  function sourceOf(item) {
    const img = item.kind === 'local' ? originals.get(item.id) : cards.get(item.id).img;
    return img && !img.hidden && img.complete && img.naturalWidth > 0 ? img : null;
  }

  /** 等这张的图可用。读不出来（文件坏了、条目被释放了）也算完成，画的时候留占位。 */
  function ensureLoaded(item) {
    if (sourceOf(item)) return Promise.resolve();
    return new Promise((resolve) => {
      if (item.kind !== 'local') {
        const img = cards.get(item.id).img;
        // 没有地址、已经失败、或者已经加载完但没尺寸的，都不用等
        if (img.hidden || img.complete) return resolve();
        on(img, 'load', resolve);
        on(img, 'error', resolve);
        return;
      }
      const entry = getImage(item.id);
      if (!entry || !entry.url) return resolve();
      const img = new Image();
      const done = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) originals.set(item.id, img);
        resolve();
      };
      img.onload = done;
      img.onerror = done;
      img.src = entry.url;
    });
  }

  /** 把保留的照片排成一张联系表。最后一行不满时不留空列。 */
  function drawSheet(list) {
    const cols = Math.max(1, Math.min(columns, list.length));
    const rows = Math.ceil(list.length / cols);
    const W = PAD * 2 + cols * CELL_W + (cols - 1) * GAP;
    const H = PAD * 2 + rows * (CELL_H + LABEL_H) + (rows - 1) * GAP;
    const canvas = el('canvas', { class: 'cs-canvas', width: W, height: H, dataset: { role: 'cs-canvas' } });
    const g = canvas.getContext('2d');
    if (!g) return false;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    g.textBaseline = 'middle';
    list.forEach((item, i) => {
      const x = PAD + (i % cols) * (CELL_W + GAP);
      const y = PAD + Math.floor(i / cols) * (CELL_H + LABEL_H + GAP);
      g.fillStyle = '#f1eee7';
      g.fillRect(x, y, CELL_W, CELL_H);
      const img = sourceOf(item);
      if (img) {
        // contain：整张放进去，剩下的地方留白
        const s = Math.min(CELL_W / img.naturalWidth, CELL_H / img.naturalHeight);
        const w = img.naturalWidth * s;
        const h = img.naturalHeight * s;
        g.drawImage(img, x + (CELL_W - w) / 2, y + (CELL_H - h) / 2, w, h);
      } else {
        g.fillStyle = '#66707a';
        g.font = '12px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText('图片暂缺', x + CELL_W / 2, y + CELL_H / 2);
        g.textAlign = 'left';
      }
      g.strokeStyle = '#d9d5cc';
      g.lineWidth = 1;
      g.strokeRect(x + 0.5, y + 0.5, CELL_W - 1, CELL_H - 1);
      g.fillStyle = '#1f2328';
      g.font = '12px system-ui, sans-serif';
      g.fillText(fitText(g, `${pad2(i + 1)} · ${item.name}`, CELL_W), x, y + CELL_H + LABEL_H / 2 + 1);
    });
    sheet.replaceChildren(canvas);
    return true;
  }

  function finishDraw(list, myToken) {
    if (myToken !== token) return;
    busy = false;
    generated = drawSheet(list);
    note = generated ? '联系表已生成。' : '生成没有成功，请再试一次。';
    render();
  }

  on(genBtn, 'click', () => {
    // 以卡片上的 data-kept 为准：页面上看着保留的才画
    const list = [];
    for (const node of grid.querySelectorAll('[data-role="cs-item"][data-kept="true"]')) {
      const item = byId.get(node.dataset.id);
      if (item) list.push(item);
    }
    invalidate();
    if (!list.length) {
      note = '至少保留一张照片才能生成联系表。';
      render();
      return;
    }
    const myToken = token;
    const waiting = list.filter((item) => !sourceOf(item)).map(ensureLoaded);
    // 图都在手上（只有演示图、而且都加载过了）：当场画完
    if (!waiting.length) return finishDraw(list, myToken);
    busy = true;
    note = '正在生成联系表…';
    render();
    Promise.all(waiting).then(() => {
      // 等图的时候改了选择、清空了：这一次作废（invalidate 已经把 busy 复位了）
      if (myToken !== token) return;
      finishDraw(list, myToken);
    });
  });

  // ── 下载 ──────────────────────────────────────────────────────────────────
  on(dlBtn, 'click', () => {
    const canvas = sheet.querySelector('canvas');
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (ac.signal.aborted) return;
      if (!blob) {
        note = '导出没有成功，请再试一次。';
        render();
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = el('a', { href: url, download: `联系表-${stampNow()}.png` });
      root.append(link);
      link.click();
      link.remove();
      // 等浏览器把下载发起走再释放地址
      const t = setTimeout(() => {
        timers.delete(t);
        URL.revokeObjectURL(url);
      }, 30000);
      timers.add(t);
      note = '已导出 PNG。';
      render();
    }, 'image/png');
  });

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
      const item = { id: entry.id, kind: 'local', name: entry.name || entry.id };
      items.push(item);
      byId.set(item.id, item);
      // 上次舍弃过的还是舍弃，其余保留
      if (!draft.dropped.includes(item.name)) kept.add(item.id);
      const built = cardFor(item);
      cards.set(item.id, built);
      grid.append(built.card);
      added += 1;
    }
    if (!added) return;
    saveSelection();
    invalidate();
    note = `导入了 ${added} 张。`;
    render();
  });

  // ── 清空 ──────────────────────────────────────────────────────────────────
  on(clearBtn, 'click', () => {
    if (items.length === demoCount) return;
    forgetImages();
    for (const item of items.splice(demoCount)) {
      kept.delete(item.id);
      byId.delete(item.id);
      originals.delete(item.id);
      cards.get(item.id).card.remove();
      cards.delete(item.id);
    }
    // 草稿不删：下次导入同名文件还按原来的选择恢复
    invalidate();
    note = '已清空导入的照片。';
    render();
  });

  // ── 画界面 ────────────────────────────────────────────────────────────────
  function render() {
    for (const [id, c] of cards) {
      const isKept = kept.has(id);
      c.card.dataset.kept = String(isKept);
      c.toggle.dataset.kept = String(isKept);
      c.toggle.textContent = isKept ? '已保留' : '已舍弃';
      c.toggle.setAttribute('aria-label', `${byId.get(id).name}：${isKept ? '已保留' : '已舍弃'}`);
    }
    const keptCount = items.filter((it) => kept.has(it.id)).length;
    status.textContent = `已保留 ${keptCount} / ${items.length} 张${note ? ` · ${note}` : ''}`;
    genBtn.disabled = busy;
    dlBtn.disabled = !generated;
    clearBtn.disabled = items.length === demoCount;
    empty.hidden = items.length > 0;
    if (goals) goals.refresh();
  }

  function getState() {
    const keptIds = items.filter((it) => kept.has(it.id)).map((it) => it.id);
    return { kept: keptIds, keptCount: keptIds.length, total: items.length, imported: items.length - demoCount, generated };
  }

  for (const c of cards.values()) grid.append(c.card);
  render();
  goals = attachGoals(root, cfg, ctx, getState);

  return {
    destroy() {
      ac.abort();
      token += 1;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      container.replaceChildren();
    },
    getState,
  };
}

register('contact-sheet', mount);

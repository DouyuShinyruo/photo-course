// 设置清单组件：出门拍摄前的检查步骤，逐项勾选。
//
// config: {
//   title: 清单标题，例如 '出门前'
//   doneText: 全部勾选后的完成提示，可省略（默认“全部就绪，可以出门了。”）
//   items: [ { id, text, url? } ]   url 是说明书对应页，可省略；带 url 的项显示“看说明”链接
// }
//
// 行为：
//   勾选状态的唯一真相在进度存储里：勾/取消时写 ctx.store.setCheck(lesson.id, item.id, value)，
//   每次渲染（首次挂载、收起后再展开都算）都用 ctx.store.isChecked 读回来恢复，组件内不另存一份，
//   所以重新挂载后勾选还在。带 url 的项显示“看说明”，新标签页打开。
//   全部勾选后显示完成提示，并调用 ctx.markResult(widgetId, { checked: 已勾数, total, done: true })；
//   之后取消一项回到未完成，再次全勾会再报一次（每次全勾都报）。
//   getState() → { checked: [已勾选的 item id，按 config 顺序], total, done }
//     空清单的 done 是 false：没有任何交互，不算完成，也不报 markResult。

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const CSS = `
  .checklist-widget { background: var(--paper); border: 1px solid var(--line); border-radius: var(--radius); padding: 16px 20px; }
  .checklist-head { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
  .checklist-title { margin: 0; font-size: 18px; }
  .checklist-progress { color: var(--muted); font-size: 14px; }
  .checklist-head .btn { margin-left: auto; padding: 4px 12px; font-size: 14px; }
  .checklist-items { list-style: none; margin: 12px 0 0; padding: 0; }
  .checklist-item { display: flex; align-items: baseline; gap: 10px; padding: 6px 0; border-top: 1px dashed var(--line); }
  .checklist-item:first-child { border-top: 0; }
  .checklist-label { display: flex; align-items: baseline; gap: 8px; cursor: pointer; flex: 1; min-width: 0; }
  .checklist-item[data-checked="true"] .checklist-text { color: var(--muted); }
  .checklist-doc { font-size: 14px; white-space: nowrap; }
  .checklist-done { margin: 12px 0 0; padding: 8px 12px; border-radius: 8px; background: #e8f3ec; color: var(--c-ec); font-weight: 600; }
`;

function mount(container, config, ctx) {
  // 注入要放在 mount 里：试玩脚本会在 Node 里 import 本文件，顶层碰 document 会崩
  widgetStyle('checklist', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const lessonId = ctx.lesson.id;
  const items = Array.isArray(config.items) ? config.items : [];
  const root = el('div', { class: 'checklist-widget', dataset: { widget: 'checklist' } });
  container.replaceChildren(root);
  let open = true;

  // 每次都从 store 读勾选状态，组件里不保存副本；store 是唯一真相
  const checkedIds = () => items.filter((item) => ctx.store.isChecked(lessonId, item.id)).map((item) => item.id);

  // 列表会被 render 整体重建，所以监听挂在根上（事件委托），重建不会把监听丢掉
  on(root, 'change', (e) => {
    const input = e.target;
    if (!input.matches || !input.matches('input[type="checkbox"][data-item]')) return;
    ctx.store.setCheck(lessonId, input.dataset.item, input.checked);
    ctx.onProgress();
    render();
  });
  on(root, 'click', (e) => {
    if (e.target.closest('[data-role="checklist-toggle"]')) {
      open = !open;
      render();
    }
  });

  function render() {
    root.replaceChildren();
    const checked = checkedIds();
    const done = items.length > 0 && checked.length === items.length;

    const head = el('div', { class: 'checklist-head' },
      el('h3', { class: 'checklist-title', text: config.title || '检查清单' }),
      el('span', {
        class: 'checklist-progress',
        dataset: { role: 'checklist-progress' },
        text: items.length ? `已勾 ${checked.length} / ${items.length} 项` : '清单是空的',
      }));
    if (items.length) {
      head.append(el('button', {
        class: 'btn secondary',
        type: 'button',
        dataset: { role: 'checklist-toggle' },
        text: open ? '收起清单' : '展开清单',
      }));
    }
    root.append(head);

    if (!items.length) return;

    if (open) {
      const list = el('ul', { class: 'checklist-items', dataset: { role: 'checklist-items' } });
      for (const item of items) {
        const isChecked = ctx.store.isChecked(lessonId, item.id);
        const box = el('input', { type: 'checkbox', dataset: { item: item.id } });
        box.checked = isChecked;
        const row = el('li', { class: 'checklist-item', dataset: { itemId: item.id, checked: String(isChecked) } },
          el('label', { class: 'checklist-label' }, box, el('span', { class: 'checklist-text', text: item.text })));
        if (item.url) {
          row.append(el('a', {
            class: 'checklist-doc',
            href: item.url,
            target: '_blank',
            rel: 'noopener noreferrer',
            dataset: { role: 'checklist-doc' },
            text: '看说明',
          }));
        }
        list.append(row);
      }
      root.append(list);
    }

    if (done) {
      // 完成提示默认是出门前的那句；别的场合（导出前检查、终检）由课文的 config.doneText 指定
      root.append(el('p', { class: 'checklist-done', dataset: { role: 'checklist-done' }, text: config.doneText || '全部就绪，可以出门了。' }));
      ctx.markResult(ctx.widgetId, { checked: checked.length, total: items.length, done: true });
    }
  }

  render();
  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState() {
      const checked = checkedIds();
      return {
        checked,
        total: items.length,
        done: items.length > 0 && checked.length === items.length,
      };
    },
  };
}

register('checklist', mount);

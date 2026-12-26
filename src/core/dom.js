// 很小的 DOM 帮手，不依赖任何框架。只能在浏览器里用；src/sim 里不许 import 这个文件。

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/**
 * el(标签, 属性, ...子节点)
 *   class / text / html    直接设置
 *   on+事件名               addEventListener，例如 onclick
 *   dataset: { a: 1 }       对应 data-a="1"
 *   hidden: true            布尔属性；false 或 null 表示不设置
 * 子节点可以是元素或字符串；数组会自动摊平，null 和 false 会被跳过。
 */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) node.setAttribute(k, '');
    else node.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

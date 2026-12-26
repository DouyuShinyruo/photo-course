// 组件样式。每个组件把自己的样式写成字符串，第一次挂载时注入一次。
// 这样组件自成一体：不用改公共样式表（css/app.css），也不用改 index.html。
// 用法（写在组件文件顶部）：
//   import { widgetStyle } from './style.js';
//   widgetStyle('ab-choice', `.ab-choice { … }`);
// 选择器一律用自己的组件名做前缀，免得和别的组件互相影响。

const injected = new Set();

export function widgetStyle(id, css) {
  if (injected.has(id)) return;
  injected.add(id);
  const tag = document.createElement('style');
  tag.id = 'widget-style-' + id;
  tag.textContent = css;
  document.head.append(tag);
}

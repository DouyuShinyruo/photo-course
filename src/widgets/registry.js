// 互动组件注册表和统一契约。【契约已冻结，不要改这个文件】
//
// 每个组件一个文件，放在 src/widgets/ 下，导入 register 把自己登记进来，
// 再在 src/widgets/index.js 里加一行 import。课文数据里 section.widget 就是这里登记的名字。
// 参考实现：src/widgets/quiz.js。新组件照它的样子写。
//
// ── 契约 ────────────────────────────────────────────────────────────────────
//   mount(container, config, ctx) → { destroy(), getState() }
//
//   container  组件只能往这里面加节点，不许改页面其他部分
//   config     课文数据里这一段的 config
//   ctx  {
//     store        进度存储（src/core/store.js）
//     lesson       当前课文对象
//     list         排好序的全部课文
//     widgetId     这一段在课文里的 id
//     profile      { body, lens }  相机和镜头参数（src/sim/profiles.js）
//     assetUrl     (rel) => 'assets/' + rel
//     manifest     资源清单（assets/manifest.json 的内容）
//     glossary     术语表
//     markResult   (widgetId, result) => void   做完一次互动后调用，result 要能转成 JSON
//     onProgress   () => void                    改了进度之后调用，用来刷新侧栏
//   }
//
//   destroy()   解除所有事件监听，停掉定时器和动画帧。之后 container 会被清空。
//   getState()  返回一个能转成 JSON 的状态对象，给自动化测试读（window.__widget.getState()）。
//
// ── 规则 ────────────────────────────────────────────────────────────────────
//   1. 组件里不许写课文内容（题目、讲解文字），内容都来自 config 和 ctx。
//   2. 要随机数就用 exposure.createRng，不许用 Math.random，否则测试没法重复。
//   3. 用户没操作之前不要自动播放动画。
//   4. 没登记的组件类型会显示占位框，不报错，所以课文可以先于组件写好。

import { escapeHtml } from '../core/dom.js';

const registry = new Map();

export function register(type, mount) {
  if (typeof mount !== 'function') throw new Error(`组件 ${type} 的 mount 不是函数`);
  if (registry.has(type)) throw new Error(`组件重复注册: ${type}`);
  registry.set(type, mount);
}

export function getWidget(type) {
  return registry.get(type) || null;
}

export function widgetTypes() {
  return [...registry.keys()].sort();
}

/** 挂载一个组件。没登记的类型显示占位框，返回一个空句柄。 */
export function mountWidget(type, container, config, ctx) {
  const mount = registry.get(type);
  if (!mount) {
    container.innerHTML = `<div class="widget-placeholder" data-widget-missing="${escapeHtml(type)}">互动组件 <code>${escapeHtml(type)}</code> 还没做好。</div>`;
    return {
      destroy() {},
      getState() {
        return { missing: type };
      },
    };
  }
  const handle = mount(container, config || {}, ctx || {}) || {};
  if (typeof handle.destroy !== 'function' || typeof handle.getState !== 'function') {
    throw new Error(`组件 ${type} 的 mount 必须返回 { destroy, getState }`);
  }
  return handle;
}

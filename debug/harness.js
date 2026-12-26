// 组件调试台的动作执行器。调试场景（debug/widget-samples.js 和 debug/samples/*.js）里的每一步在这里执行。
// 可以用的步骤：
//   { click: '选择器' }                             点击容器里第一个匹配的元素
//   { key: 'Space' }                                在当前焦点元素上按一下键（keydown + keyup）
//   { wheel: 120, target: '选择器', shift: true }    滚一格滚轮，正数往下滚
//   { type: { target: '选择器', text: '文字', clear?: true } }
//                                                   往输入框里打字：逐字派发 input 事件，最后派发 change。clear: true 先清空
//   { set: { target: '选择器', value: 值 } }          直接改表单控件的值（滑杆、勾选框、下拉框），派发 input 和 change
//   { files: { names: ['a.jpg', 'b.jpg'], width?: 640, height?: 480, then: '选择器' } }
//                                                   造几张测试图片，替掉接下来弹出的文件选择框，然后点 then（一般是“导入”按钮）。
//                                                   图片是纯色底加文件名的 JPEG，各个颜色不同
//   { clipboard: 'stub' }                           把剪贴板换成假的：之后复制出去的文字存进 window.__copiedText
//   { eval: '表达式', equals?: 值, notEquals?: 值, gte?: 值, lte?: 值, contains?: '文字', notContains?: '文字' }
//                                                   在页面里求一个表达式的值（里面可以用 root 和 window.__widget），可以顺手比较。
//                                                   表达式可以返回 Promise
//   { expect: '状态路径', equals: 值 }                检查 window.__widget.getState()；也可以用 gte（不小于）、lte（不大于）
//   { expectText: '选择器', contains: '文字' }         元素的文字里包含这段话
//   { expectCount: '选择器', equals: 数量 }            匹配的元素个数
// 下面三种要用浏览器层面的操作，由试玩脚本（tools/playtest.mjs）处理，这里不认识：
//   { wait: 毫秒 }                                   等一会儿。导入图片、写草稿都是异步的，之后要等一下
//   { screenshot: '文件名' }                         截一张图
//   { drag: { from: [0.5, 0.5], to: [0.2, 0.2], target?: '选择器', steps?: 10 } }
//                                                   用真的鼠标从拖到：坐标是元素里的比例位置（0 到 1）；target 省略时是组件根节点
//   { remount: true }                               把这个组件卸掉再装上。草稿在 localStorage 里，用来验证“回来还在”
// 状态路径的写法：'answers.0.correct'。

const KEYS = {
  Space: [' ', 'Space'],
  Enter: ['Enter', 'Enter'],
  Escape: ['Escape', 'Escape'],
  ArrowUp: ['ArrowUp', 'ArrowUp'],
  ArrowDown: ['ArrowDown', 'ArrowDown'],
  ArrowLeft: ['ArrowLeft', 'ArrowLeft'],
  ArrowRight: ['ArrowRight', 'ArrowRight'],
  Tab: ['Tab', 'Tab'],
};

function keyInfo(name) {
  if (KEYS[name]) return KEYS[name];
  const m = /^Key([A-Z])$/.exec(name) || /^Digit(\d)$/.exec(name);
  if (m) return [m[1].toLowerCase(), name];
  return [name, name];
}

function getPath(obj, pathText) {
  return String(pathText)
    .split('.')
    .reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

const show = (v) => JSON.stringify(v);

// ── 文件选择框 ───────────────────────────────────────────────────────────────
// 无头浏览器里弹不出文件选择框。组件调 input.click() 的时候，这里把排队的测试文件塞进去并派发 change；
// 没有排队的文件就当作用户点了取消。只在调试台里有用。
let queuedFiles = [];
const nativeClick = HTMLInputElement.prototype.click;
HTMLInputElement.prototype.click = function () {
  if (this.type !== 'file') return nativeClick.call(this);
  if (!queuedFiles.length) {
    this.dispatchEvent(new Event('cancel'));
    return;
  }
  const dt = new DataTransfer();
  for (const f of queuedFiles) dt.items.add(f);
  queuedFiles = [];
  this.files = dt.files;
  this.dispatchEvent(new Event('change', { bubbles: true }));
};

/** 造一张测试图片：纯色底（按序号取色）加文件名。同步生成。 */
function makeImageFile(name, index, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  const hue = Math.round((index * 137.508) % 360);
  const grad = g.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, `hsl(${hue} 60% 62%)`);
  grad.addColorStop(1, `hsl(${(hue + 40) % 360} 55% 32%)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, width, height);
  g.fillStyle = 'rgba(0, 0, 0, 0.35)';
  g.fillRect(0, height / 2 - 34, width, 68);
  g.fillStyle = '#fff';
  g.font = `600 ${Math.round(height / 12)}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(`${index + 1}`, width / 2, height / 2);
  g.font = `400 ${Math.round(height / 24)}px sans-serif`;
  g.fillText(name, width / 2, height - height / 16);
  const bytes = Uint8Array.from(atob(canvas.toDataURL('image/jpeg', 0.9).split(',')[1]), (c) => c.charCodeAt(0));
  return new File([bytes], name, { type: 'image/jpeg' });
}

const fail = (message) => ({ ok: false, message });

/** 比 eval 的结果。 */
function compareValue(actual, s) {
  if ('equals' in s && show(actual) !== show(s.equals)) return fail(`表达式应该等于 ${show(s.equals)}，实际是 ${show(actual)}`);
  if ('notEquals' in s && show(actual) === show(s.notEquals)) return fail(`表达式不应该等于 ${show(s.notEquals)}`);
  if ('gte' in s && !(actual >= s.gte)) return fail(`表达式应该不小于 ${show(s.gte)}，实际是 ${show(actual)}`);
  if ('lte' in s && !(actual <= s.lte)) return fail(`表达式应该不大于 ${show(s.lte)}，实际是 ${show(actual)}`);
  if ('contains' in s && !String(actual).includes(s.contains)) return fail(`表达式应该包含「${s.contains}」，实际是「${show(actual)}」`);
  if ('notContains' in s && String(actual).includes(s.notContains)) return fail(`表达式不应该包含「${s.notContains}」，实际是「${show(actual)}」`);
  return { ok: true };
}

export function createRunner(getRoot) {
  return function step(s) {
    const root = getRoot();
    if ('click' in s) {
      const node = root.querySelector(s.click);
      if (!node) return fail(`找不到元素 ${s.click}`);
      node.scrollIntoView({ block: 'center' });
      node.click();
      return { ok: true };
    }
    if ('key' in s) {
      const active = document.activeElement;
      const target = active && active !== document.body ? active : root;
      const [key, code] = keyInfo(s.key);
      for (const type of ['keydown', 'keyup']) {
        target.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
      }
      return { ok: true };
    }
    if ('wheel' in s) {
      const target = (s.target && root.querySelector(s.target)) || root.firstElementChild || root;
      target.dispatchEvent(new WheelEvent('wheel', { deltaY: s.wheel, deltaMode: 0, bubbles: true, cancelable: true, shiftKey: !!s.shift }));
      return { ok: true };
    }
    if ('type' in s) {
      const { target, text = '', clear } = s.type || {};
      const node = root.querySelector(target);
      if (!node) return fail(`找不到元素 ${target}`);
      node.scrollIntoView({ block: 'center' });
      node.focus();
      if (clear) node.value = '';
      for (const ch of String(text)) {
        node.value += ch;
        node.dispatchEvent(new InputEvent('input', { bubbles: true, data: ch, inputType: 'insertText' }));
      }
      node.dispatchEvent(new Event('change', { bubbles: true }));
      return { ok: true };
    }
    if ('set' in s) {
      const { target, value } = s.set || {};
      const node = root.querySelector(target);
      if (!node) return fail(`找不到元素 ${target}`);
      if (node.type === 'checkbox') node.checked = !!value;
      else if (node.type === 'radio') node.checked = true;
      else node.value = String(value);
      node.dispatchEvent(new Event('input', { bubbles: true }));
      node.dispatchEvent(new Event('change', { bubbles: true }));
      return { ok: true };
    }
    if ('files' in s) {
      const { names = [], width = 640, height = 480, then } = s.files || {};
      queuedFiles = names.map((name, i) => makeImageFile(String(name), i, width, height));
      if (then) {
        const node = root.querySelector(then);
        if (!node) return fail(`找不到元素 ${then}`);
        node.click();
      }
      return { ok: true };
    }
    if ('clipboard' in s) {
      window.__copiedText = '';
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text) => {
            window.__copiedText = String(text);
          },
        },
      });
      return { ok: true };
    }
    if ('eval' in s) {
      let actual;
      try {
        actual = new Function('root', `return (${s.eval})`)(root);
      } catch (e) {
        return fail(`表达式报错：${e.message}`);
      }
      if (actual && typeof actual.then === 'function') {
        return actual.then((v) => compareValue(v, s), (e) => fail(`表达式报错：${e && e.message}`));
      }
      return compareValue(actual, s);
    }
    if ('expect' in s) {
      const actual = getPath(window.__widget.getState(), s.expect);
      if ('equals' in s && show(actual) !== show(s.equals)) return fail(`${s.expect} 应该是 ${show(s.equals)}，实际是 ${show(actual)}`);
      if ('gte' in s && !(actual >= s.gte)) return fail(`${s.expect} 应该不小于 ${show(s.gte)}，实际是 ${show(actual)}`);
      if ('lte' in s && !(actual <= s.lte)) return fail(`${s.expect} 应该不大于 ${show(s.lte)}，实际是 ${show(actual)}`);
      return { ok: true };
    }
    if ('expectText' in s) {
      const node = root.querySelector(s.expectText);
      if (!node) return fail(`找不到元素 ${s.expectText}`);
      const text = node.textContent || '';
      if (!text.includes(s.contains)) return fail(`${s.expectText} 的文字应该包含「${s.contains}」，实际是「${text.trim()}」`);
      return { ok: true };
    }
    if ('expectCount' in s) {
      const n = root.querySelectorAll(s.expectCount).length;
      if (n !== s.equals) return fail(`${s.expectCount} 应该有 ${s.equals} 个，实际 ${n} 个`);
      return { ok: true };
    }
    return fail(`不认识的步骤：${show(s)}`);
  };
}

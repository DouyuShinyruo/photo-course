// 组件调试台的动作执行器。调试场景（debug/widget-samples.js）里的每一步在这里执行。
// 可以用的步骤：
//   { click: '选择器' }                             点击容器里第一个匹配的元素
//   { key: 'Space' }                                在当前焦点元素上按一下键（keydown + keyup）
//   { wheel: 120, target: '选择器', shift: true }    滚一格滚轮，正数往下滚
//   { wait: 毫秒 }                                   等一会儿
//   { expect: '状态路径', equals: 值 }                检查 window.__widget.getState()；也可以用 gte（不小于）、lte（不大于）
//   { expectText: '选择器', contains: '文字' }         元素的文字里包含这段话
//   { expectCount: '选择器', equals: 数量 }            匹配的元素个数
//   { screenshot: '文件名' }                         截一张图
// 状态路径的写法：'answers.0.correct'。wait 和 screenshot 由试玩脚本处理，其余在这里处理。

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

export function createRunner(getRoot) {
  return function step(s) {
    const root = getRoot();
    const fail = (message) => ({ ok: false, message });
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

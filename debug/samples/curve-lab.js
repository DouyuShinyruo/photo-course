// 组件 curve-lab 的额外调试场景（重做期间由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 重做 R22：图下面加处理后像素的亮度直方图（curve-histogram，64 段）和高光、暗部溢出比例；getState 加
// meanLuma、clippedHigh、clippedLow、contrast 和底图的 baseClippedHigh、baseClippedLow（R-22-02：线性曲线不改变溢出）。
// 统计值都是在无头浏览器里用 assets/scenes/street-noon.jpg（缩到 480 × 320）实测的，不是估的：
//   预设     平均亮度 / 高光溢出 / 暗部溢出 / 反差
//   线性     0.3353  / 0      / 0.001  / 0.2
//   高调     0.5079  / 0.0003 / 0.0001 / 0.2345
//   低调     0.1973  / 0      / 0.0072 / 0.1516
//   S 形     0.3078  / 0      / 0.0026 / 0.2293

const SRC = 'scenes/street-noon.jpg';
const PRESETS = [
  { id: 'linear', label: '线性', points: [[0, 0], [0.25, 0.25], [0.5, 0.5], [0.75, 0.75], [1, 1]] },
  { id: 'high-key', label: '高调', points: [[0, 0], [0.25, 0.45], [0.5, 0.72], [0.75, 0.9], [1, 1]] },
  { id: 'low-key', label: '低调', points: [[0, 0], [0.25, 0.12], [0.5, 0.3], [0.75, 0.55], [1, 0.88]] },
  { id: 's-curve', label: 'S 形', points: [[0, 0], [0.25, 0.18], [0.5, 0.5], [0.75, 0.82], [1, 1]] },
];
const preset = (id) => `[data-role="curve-preset"][data-preset="${id}"]`;
const EDITOR = '[data-role="curve-editor"]';
// JS 里拿到编辑器元素（EDITOR 是给选择器参数用的）
const ED = "root.querySelector('[data-role=\"curve-editor\"]')";
const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';
const GOAL_TEXT = '[data-role="goal-list"]';
const RESULTS = 'JSON.stringify(window.__results)';
const READOUT = (key) => `[data-role="curve-readout"] [data-key="${key}"]`;

// 在编辑器上按一下键（shift 为真时按住 Shift）。是一个表达式（调试台把 eval 套在 return ( … ) 里求值），
// 连着按要用逗号隔开
const key = (name, shift) =>
  `${ED}.dispatchEvent(new KeyboardEvent('keydown', { key: '${name}', code: '${name}', ${shift ? 'shiftKey: true, ' : ''}bubbles: true, cancelable: true }))`;
// 统计相等：R-22-02，线性下处理后的溢出等于底图的溢出
const CLIP_EQUALS_BASE = '(() => { const s = window.__widget.getState(); return s.clippedHigh === s.baseClippedHigh && s.clippedLow === s.baseClippedLow; })()';
// 从可见画布上重新量一遍平均亮度，和 getState 的 meanLuma 比：统计是从处理后的像素上算的
const CANVAS_MEAN = `(() => { const c = root.querySelector('[data-role="curve-view"]'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;` +
  ' let s = 0; for (let i = 0; i < d.length; i += 4) s += Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);' +
  ' return Math.round((s / (d.length / 4) / 255) * 10000) / 10000; })()';
// 直方图画布里柱子的像素数（蓝色）
const BARS = `(() => { const c = root.querySelector('[data-role="curve-histogram"]'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;` +
  ' let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 120 && d[i + 2] > 120) n++; return n; })()';
// 线性曲线不改变像素：把底图按组件一样的办法缩到 480 × 320，和可见画布逐像素比，返回不一样的像素数
const DIFF_FROM_BASE = `(async () => {
  const img = new Image();
  await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = new URL('../assets/${SRC}', location.href).href; });
  const t = document.createElement('canvas'); t.width = 480; t.height = 320;
  const tg = t.getContext('2d', { willReadFrequently: true }); tg.drawImage(img, 0, 0, 480, 320);
  const a = tg.getImageData(0, 0, 480, 320).data;
  const c = root.querySelector('[data-role="curve-view"]');
  const b = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++;
  return n;
})()`;

export const samples = [
  {
    name: '任务灯：做成高调，反差比线性大',
    lessonId: '4-2-curves',
    config: {
      prompt: '拖动曲线上的点，或者点预设看影调怎么变',
      src: SRC,
      alt: '正午街头',
      initialPreset: 'linear',
      presets: PRESETS,
      goals: [
        {
          id: 'high-key',
          title: '做成高调：画面亮起来，亮部基本不溢出',
          hint: '让曲线的中段往上抬。',
          checks: [
            { key: 'meanLuma', label: '平均亮度', min: 0.48 },
            { key: 'clippedHigh', label: '高光溢出', max: 0.005 },
          ],
        },
        {
          id: 'contrast-up',
          title: '反差比线性大',
          checks: [{ key: 'contrast', label: '反差', min: 0.22 }],
        },
      ],
    },
    steps: [
      { wait: 700 },
      { expectCount: '[data-role="goal-panel"]', equals: 1 },
      { expectCount: GOAL_TEXT + ' > li', equals: 2 },
      { expect: 'preset', equals: 'linear' },
      { expect: 'meanLuma', equals: 0.3353 },
      { expect: 'contrast', equals: 0.2 },
      { expectCount: PASSED, equals: 0 },
      { eval: RESULTS, notContains: 'contrast-up' },
      { screenshot: 'curve-goals-start' },
      // 低调：更暗，反差反而小
      { click: preset('low-key') },
      { expect: 'meanLuma', equals: 0.1973 },
      { expect: 'clippedLow', equals: 0.0072 },
      { expect: 'contrast', equals: 0.1516 },
      { expectCount: PASSED, equals: 0 },
      // S 形：反差上去了，第二个任务亮
      { click: preset('s-curve') },
      { expect: 'contrast', equals: 0.2293 },
      { expect: 'meanLuma', equals: 0.3078 },
      { expectCount: PASSED, equals: 1 },
      { expectCount: '[data-role="goal-list"] > li[data-goal="contrast-up"][data-passed="true"]', equals: 1 },
      { expectCount: '[data-role="goal-list"] > li[data-goal="high-key"][data-passed="false"]', equals: 1 },
      { eval: RESULTS, contains: 'contrast-up' },
      { eval: RESULTS, notContains: 'high-key' },
      { screenshot: 'curve-goals-contrast' },
      // 高调：亮了，两个任务都亮
      { click: preset('high-key') },
      { expect: 'meanLuma', equals: 0.5079 },
      { expect: 'clippedHigh', equals: 0.0003 },
      { expect: 'clippedLow', equals: 0.0001 },
      { expectText: READOUT('clippedHigh'), contains: '0.03%' },
      { expectText: READOUT('clippedLow'), contains: '0.01%' },
      { expectCount: PASSED, equals: 2 },
      { expectText: '[data-role="goal-list"] [data-check="meanLuma"][data-passed="true"]', contains: '通过' },
      { eval: RESULTS, contains: 'high-key' },
      { screenshot: 'curve-goals-done' },
      // 重置回线性：两个都灭，但成绩已经记下了
      { click: '[data-role="curve-reset"]' },
      { expect: 'preset', equals: 'linear' },
      { expectCount: PASSED, equals: 0 },
      { eval: RESULTS, contains: 'high-key' },
    ],
  },
  {
    name: 'R-22-02：线性曲线不改变溢出和像素；换预设后直方图、溢出、反差都变',
    lessonId: '4-2-curves',
    config: { src: SRC, alt: '正午街头', initialPreset: 'linear', presets: PRESETS },
    steps: [
      { wait: 700 },
      { expectCount: '[data-role="curve-histogram"]', equals: 1 },
      { eval: "(() => { const c = root.querySelector('[data-role=\"curve-histogram\"]'); return c.width + 'x' + c.height; })()", equals: '320x96' },
      { expect: 'preset', equals: 'linear' },
      { expect: 'baseClippedHigh', equals: 0 },
      { expect: 'baseClippedLow', equals: 0.001 },
      { expect: 'clippedHigh', equals: 0 },
      { expect: 'clippedLow', equals: 0.001 },
      { eval: CLIP_EQUALS_BASE, equals: true },
      // 线性曲线的 LUT 是恒等的：处理后的像素和底图一个不差
      { eval: DIFF_FROM_BASE, equals: 0 },
      // 统计量的是画布上处理后的像素
      { eval: `Math.abs(${CANVAS_MEAN} - window.__widget.getState().meanLuma) < 0.0002`, equals: true },
      { eval: BARS, gte: 3000 },
      { eval: `window.__b0 = ${BARS}, window.__c0 = window.__widget.getState().contrast, window.__m0 = window.__widget.getState().meanLuma, 0`, equals: 0 },
      { screenshot: 'curve-histogram-linear' },
      // S 形：反差变大，暗部溢出变多，直方图的柱子也换了形状
      { click: preset('s-curve') },
      { expect: 'clippedLow', equals: 0.0026 },
      { expect: 'clippedHigh', equals: 0 },
      { expect: 'contrast', gte: 0.229 },
      { expect: 'contrast', lte: 0.23 },
      { eval: 'Math.abs(window.__widget.getState().contrast - window.__c0) > 0.02', equals: true },
      { eval: CLIP_EQUALS_BASE, equals: false },
      { eval: `Math.abs(${CANVAS_MEAN} - window.__widget.getState().meanLuma) < 0.0002`, equals: true },
      { eval: `${BARS} !== window.__b0`, equals: true },
      { screenshot: 'curve-histogram-s-curve' },
      // 低调：更暗，反差变小
      { click: preset('low-key') },
      { expect: 'meanLuma', equals: 0.1973 },
      { expect: 'contrast', equals: 0.1516 },
      { eval: 'window.__widget.getState().meanLuma < window.__m0', equals: true },
      { eval: 'window.__widget.getState().contrast < window.__c0', equals: true },
      // 高调：更亮，反差变大
      { click: preset('high-key') },
      { expect: 'meanLuma', equals: 0.5079 },
      { expect: 'clippedHigh', equals: 0.0003 },
      { eval: 'window.__widget.getState().meanLuma > window.__m0', equals: true },
      { eval: 'window.__widget.getState().contrast > window.__c0', equals: true },
      // 底图的溢出不随曲线变
      { expect: 'baseClippedHigh', equals: 0 },
      { expect: 'baseClippedLow', equals: 0.001 },
      // 重置回线性：又和底图一样
      { click: '[data-role="curve-reset"]' },
      { eval: CLIP_EQUALS_BASE, equals: true },
      { eval: DIFF_FROM_BASE, equals: 0 },
      { eval: `${BARS} === window.__b0`, equals: true },
    ],
  },
  {
    name: '拖动控制点，键盘选点和挪点',
    lessonId: '4-2-curves',
    config: { src: SRC, alt: '正午街头', initialPreset: 'linear', presets: PRESETS },
    steps: [
      { wait: 700 },
      { eval: 'window.__m0 = window.__widget.getState().meanLuma, 0', equals: 0 },
      // 编辑器能用键盘：Tab 得到焦点
      { eval: `root.querySelector('${EDITOR}').tabIndex`, equals: 0 },
      // 用真的鼠标把中间的点往上拖：从 (0.5, 0.5) 拖到画布高度 0.4 的位置
      { drag: { from: [0.5, 0.5], to: [0.5, 0.4], target: EDITOR } },
      { expect: 'preset', equals: 'custom' },
      { expect: 'points.2.0', gte: 0.495, lte: 0.505 },
      { expect: 'points.2.1', gte: 0.6, lte: 0.63 },
      { expect: 'meanLuma', gte: 0.36, lte: 0.375 },
      { expect: 'contrast', gte: 0.22 },
      { screenshot: 'curve-dragged' },
      // 按不到点的地方按下拖动：什么都不动
      { drag: { from: [0.5, 0.95], to: [0.8, 0.95], target: EDITOR } },
      { expect: 'points.2.1', gte: 0.6, lte: 0.63 },
      { click: '[data-role="curve-reset"]' },
      { expect: 'preset', equals: 'linear' },
      { expect: 'points.2.1', equals: 0.5 },
      // 键盘：还没选点时按上下，挪的是中间那个点
      { eval: `${ED}.focus(), document.activeElement === ${ED}`, equals: true },
      { key: 'ArrowDown' },
      { expect: 'points.2.1', equals: 0.48 },
      { expect: 'preset', equals: 'custom' },
      { expect: 'meanLuma', lte: 0.335 },
      // 按住 Shift 一步 0.1
      { eval: key('ArrowUp', true) },
      { expect: 'points.2.1', equals: 0.58 },
      { expect: 'meanLuma', gte: 0.35, lte: 0.365 },
      // 左方向键选左边的点，再往上挪一步
      { key: 'ArrowLeft' },
      { key: 'ArrowUp' },
      { expect: 'points.1.1', equals: 0.27 },
      { expect: 'points.2.1', equals: 0.58 },
      { expect: 'points.0.1', equals: 0 },
      // 一路选到最左边的黑场，往上抬 0.1：暗部不溢出了
      // dispatchEvent 返回 false：方向键的默认行为（滚动页面）被组件拦下了
      { eval: `${key('ArrowLeft')}, ${key('ArrowLeft')}, ${key('ArrowUp', true)}`, equals: false },
      { expect: 'points.0.1', equals: 0.1 },
      { expect: 'points.1.1', equals: 0.27 },
      { expect: 'clippedLow', equals: 0 },
      { expect: 'baseClippedLow', equals: 0.001 },
      { eval: 'window.__widget.getState().meanLuma > window.__m0', equals: true },
      // 别的键不管用
      { eval: key('a') },
      { eval: key('Enter') },
      { expect: 'points.0.1', equals: 0.1 },
      { screenshot: 'curve-keyboard' },
    ],
  },
  {
    name: '缺图：占位框、直方图空着、读数是“—”，任务不通过',
    lessonId: '4-2-curves',
    config: {
      // 文件在，但不是图片：不会产生 404，只会解码失败
      src: 'manifest.json',
      alt: '缺图',
      initialPreset: 'linear',
      presets: PRESETS,
      goals: [
        {
          id: 'bright',
          title: '画面亮起来',
          checks: [
            { key: 'meanLuma', label: '平均亮度', min: 0.48 },
            { key: 'preset', label: '预设', eq: 'high-key' },
          ],
        },
      ],
    },
    steps: [
      { wait: 400 },
      { expectCount: '[data-role="curve-placeholder"]', equals: 1 },
      { expectCount: '[data-role="curve-view"]', equals: 0 },
      { expectCount: '[data-role="curve-histogram"]', equals: 1 },
      { eval: BARS, equals: 0 },
      { expect: 'meanLuma', equals: null },
      { expect: 'clippedHigh', equals: null },
      { expect: 'clippedLow', equals: null },
      { expect: 'contrast', equals: null },
      { expect: 'baseClippedHigh', equals: null },
      { expect: 'baseClippedLow', equals: null },
      { eval: 'JSON.parse(JSON.stringify(window.__widget.getState())).contrast', equals: null },
      { expectText: READOUT('clippedHigh'), contains: '—' },
      { expectText: READOUT('clippedLow'), contains: '—' },
      // 预设照常能切，任务里取不到值的条件显示“—”，不通过
      { click: preset('high-key') },
      { expect: 'preset', equals: 'high-key' },
      { expect: 'points.2.1', equals: 0.72 },
      { expect: 'meanLuma', equals: null },
      { expectCount: PASSED, equals: 0 },
      { expectCount: '[data-role="goal-list"] [data-check="meanLuma"][data-passed="false"]', equals: 1 },
      { expectText: '[data-role="goal-list"] [data-check="meanLuma"]', contains: '—' },
      { expectCount: '[data-role="goal-list"] [data-check="preset"][data-passed="true"]', equals: 1 },
      { eval: RESULTS, notContains: 'bright' },
      { screenshot: 'curve-missing-stats' },
      { click: '[data-role="curve-reset"]' },
      { expect: 'preset', equals: 'linear' },
      { expect: 'meanLuma', equals: null },
    ],
  },
  {
    name: '没有 src：也是占位框',
    lessonId: '4-2-curves',
    config: { initialPreset: 'linear', presets: PRESETS },
    steps: [
      { expectCount: '[data-role="curve-placeholder"]', equals: 1 },
      { expect: 'contrast', equals: null },
      { eval: BARS, equals: 0 },
      { screenshot: 'curve-no-src' },
    ],
  },
];

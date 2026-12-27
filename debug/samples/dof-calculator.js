// 组件 dof-calculator 的额外调试场景（重做 R22，由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 覆盖：任务灯（24 mm f/11 对焦到超焦距 → farInf 为 true；光圈开回去灯灭，但结果不重复记）、背景模糊 blurRatio、
// 远界从有限变成无穷远那一步（farInf、farM 记成 null、状态能转成 JSON）、背景距离可配、滑杆输入合帧。
// 数值是用 src/sim/lens.js 的公式按组件同样的取整（两位小数）算出来的，并且在无头浏览器里实测过。

const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';
const GOALS = '[data-role="goal-list"] > li';
const AP_PLUS = '[data-role="aperture-plus"]';
const AP_MINUS = '[data-role="aperture-minus"]';
const FOCUS_PLUS = '[data-role="focus-plus"]';
const FOCUS_MINUS = '[data-role="focus-minus"]';
const FOCAL_SLIDER = '[data-role="focal-slider"]';
const APERTURE_SLIDER = '[data-role="aperture-slider"]';
const PRESET = (f) => `[data-role="focal-preset"][data-focal="${f}"]`;
const VALUE = (role) => `root.querySelector('[data-role="${role}"]').textContent`;
const RESULTS = 'window.__results.debug';
const RESULTS_TEXT = 'JSON.stringify(window.__results)';
// 状态走一遍 JSON 往返（和调试台、试玩脚本读状态的方式一样）
const STATE_JSON = 'JSON.parse(JSON.stringify(window.__widget.getState()))';

// 数模糊半径那一格被改写了几次：每次重画都会把它重写一遍
const COUNT_BLUR =
  "(() => { window.__mut = 0; new MutationObserver((m) => { window.__mut += m.length; })" +
  ".observe(root.querySelector('[data-role=\"blur-value\"]'), { childList: true }); return 0; })()";
// 一次性往滑杆上打 n 个 input 事件（值从 from 起一个个加），返回滑杆最后的值
const burst = (selector, from, n) =>
  `(() => { const s = root.querySelector('${selector}');` +
  ` for (let i = 0; i < ${n}; i++) { s.value = String(${from} + i); s.dispatchEvent(new Event('input')); }` +
  ` return Number(s.value); })()`;

export const samples = [
  {
    name: '任务灯：24 mm f/11 对焦到超焦距，远界到无穷远；再把光圈开回去',
    lessonId: '2-2-dof',
    config: {
      initial: { focalLength: 50, aperture: 'f/8', focusDistanceM: 2 },
      backgroundDistanceM: 20,
      goals: [
        {
          id: 'to-infinity',
          title: '对焦到超焦距，让 3 m 到无穷远都清楚',
          hint: '对焦距离要不小于超焦距。',
          checks: [
            { key: 'farInf', label: '远界到无穷远', eq: true },
            { key: 'nearM', label: '近界（米）', max: 3 },
          ],
        },
        {
          id: 'hyperfocal-24',
          title: '用 24 mm f/11 做到',
          checks: [
            { key: 'focalLength', label: '焦段（毫米）', eq: 24 },
            { key: 'aperture', label: '光圈（f 值）', eq: 11 },
          ],
        },
      ],
    },
    steps: [
      { expectCount: '[data-role="goal-panel"]', equals: 1 },
      { expectCount: GOALS, equals: 2 },
      { expectCount: PASSED, equals: 0 },
      { expect: 'farInf', equals: false },
      { expect: 'nearM', equals: 1.68 },
      { expect: 'farM', equals: 2.48 },
      { expect: 'blurRatio', equals: 4.81 },
      { expectText: '[data-goal="to-infinity"]', contains: '远界到无穷远：false · 未通过' },
      { expectText: '[data-goal="to-infinity"]', contains: '对焦距离要不小于超焦距。' },
      { eval: RESULTS_TEXT, notContains: 'to-infinity' },
      // 焦段换成 24 mm：f/8 的超焦距是 2.4 m，对焦在 2 m 还差一点，远界是有限的 12 m
      { click: PRESET(24) },
      { expect: 'hyperfocalM', equals: 2.4 },
      { expect: 'farInf', equals: false },
      { expect: 'farM', equals: 12 },
      { expect: 'blurRatio', equals: 1.09 },
      { expectCount: PASSED, equals: 0 },
      // 收小三格到 f/11：超焦距 1.75 m，对焦 2 m 已经不小于它，远界到无穷远
      { click: AP_PLUS },
      { click: AP_PLUS },
      { click: AP_PLUS },
      { expect: 'apertureLabel', equals: 'f/11' },
      { expect: 'farInf', equals: true },
      { expect: 'farM', equals: null },
      { expect: 'dofM', equals: null },
      { expect: 'nearM', equals: 0.93 },
      { expect: 'blurRatio', equals: 0.79 },
      { expect: 'backgroundBlurPx', equals: 0 },
      { expectText: '[data-role="near-value"]', contains: '0.93 m' },
      { expectText: '[data-role="far-value"]', contains: '∞' },
      { expectCount: PASSED, equals: 2 },
      { expectText: '[data-goal="to-infinity"]', contains: '近界（米）：0.93 · 通过' },
      { expectText: '[data-goal="hyperfocal-24"]', contains: '光圈（f 值）：11 · 通过' },
      { expectText: '[data-role="goal-progress"]', contains: '2 / 2' },
      // 两盏灯在同一次刷新里亮：各记一次结果，调试台只留最后一次
      { eval: RESULTS, equals: { passed: ['hyperfocal-24'] } },
      { screenshot: 'goals-hyperfocal' },
      // 再对远一点：两盏灯还亮着，结果不重复记
      { click: FOCUS_PLUS },
      { expect: 'focusDistanceM', equals: 2.1 },
      { expect: 'nearM', equals: 0.95 },
      { expectCount: PASSED, equals: 2 },
      { eval: RESULTS, equals: { passed: ['hyperfocal-24'] } },
      // 光圈开回 f/8：远界又是有限值，灯灭了，但结果已经记过
      { click: AP_MINUS },
      { click: AP_MINUS },
      { click: AP_MINUS },
      { expect: 'farInf', equals: false },
      { expect: 'farM', equals: 16.8 },
      { expectCount: PASSED, equals: 0 },
      { eval: RESULTS, equals: { passed: ['hyperfocal-24'] } },
      // 背景模糊：120 mm f/8 是判据的 27 倍，开到 f/4 是 54 倍
      { click: PRESET(120) },
      { expect: 'blurRatio', equals: 27.12 },
      { expect: 'backgroundBlurPx', equals: 15.67 },
      { click: AP_MINUS },
      { click: AP_MINUS },
      { click: AP_MINUS },
      { click: AP_MINUS },
      { click: AP_MINUS },
      { click: AP_MINUS },
      { expect: 'apertureLabel', equals: 'f/4' },
      { expect: 'blurRatio', equals: 54.24 },
      { expect: 'backgroundBlurPx', equals: 31.95 },
      { expect: 'nearM', equals: 2.06 },
      { expect: 'farM', equals: 2.14 },
      { expect: 'dofM', equals: 0.07 },
      { expect: 'farInf', equals: false },
      { expectText: '[data-role="blur-value"]', contains: '32.0 px' },   // 31.95 按一位小数四舍五入
      { screenshot: 'blur-120-f4' },
    ],
  },
  {
    name: '远界从有限变成无穷远：对焦到超焦距那一步 farInf 为 true、farM 记成 null；背景距离可配；滑杆合帧',
    lessonId: '2-2-dof',
    config: { initial: { focalLength: 24, aperture: 'f/11', focusDistanceM: 1.7 }, backgroundDistanceM: 10 },
    steps: [
      { expectCount: '[data-role="goal-panel"]', equals: 0 },
      { expect: 'farInf', equals: false },
      { expect: 'hyperfocalM', equals: 1.75 },
      { expect: 'nearM', equals: 0.86 },
      { expect: 'farM', equals: 65.28 },
      { expect: 'dofM', equals: 64.42 },
      { expect: 'blurRatio', equals: 0.86 },
      { expect: 'backgroundBlurPx', equals: 0 },
      { expectText: '[data-role="far-value"]', contains: '65.3 m' },
      { expectText: '.dof-calculator', contains: '远处背景（10 m）模糊半径' },
      // 对焦远一格到 1.8 m：不小于超焦距，远界变无穷远
      { click: FOCUS_PLUS },
      { expect: 'focusDistanceM', equals: 1.8 },
      { expect: 'farInf', equals: true },
      { expect: 'farM', equals: null },
      { expect: 'dofM', equals: null },
      { expect: 'nearM', equals: 0.89 },
      { expect: 'blurRatio', equals: 0.81 },
      { eval: STATE_JSON + '.farM', equals: null },
      { eval: STATE_JSON + '.farInf', equals: true },
      // 原始状态里不能有 Infinity / NaN（要先查原始状态再转 JSON，转完它们都变成 null 了，查不出来）
      { eval: "Object.values(window.__widget.getState()).some((v) => typeof v === 'number' && !Number.isFinite(v))", equals: false },
      { expectText: '[data-role="far-value"]', contains: '∞' },
      { expectText: '[data-role="dof-value"]', contains: '∞' },
      { screenshot: 'fields-infinity' },
      // 往回一格：远界又是有限值
      { click: FOCUS_MINUS },
      { expect: 'focusDistanceM', equals: 1.7 },
      { expect: 'farInf', equals: false },
      { expect: 'farM', equals: 65.28 },
      // 滑杆：设一次焦段，读状态时把排队的重画先做掉
      { set: { target: FOCAL_SLIDER, value: 120 } },
      { expect: 'focalLength', equals: 120 },
      { expect: 'hyperfocalM', equals: 43.64 },
      { expect: 'nearM', equals: 1.64 },
      { expect: 'farM', equals: 1.77 },
      { expect: 'blurRatio', equals: 22.92 },
      { eval: VALUE('focal-value'), equals: '120 mm' },
      { eval: `root.querySelector('${PRESET(120)}').dataset.current`, equals: 'true' },
      { set: { target: APERTURE_SLIDER, value: 0 } },
      { expect: 'apertureLabel', equals: 'f/4' },
      { expect: 'blurRatio', equals: 63.04 },
      { expect: 'backgroundBlurPx', equals: 32 },
      { eval: VALUE('aperture-value'), equals: 'f/4' },
      // 合帧：一口气打 10 个 input，模糊半径那一格只重写一次
      { eval: COUNT_BLUR, equals: 0 },
      { eval: burst(FOCAL_SLIDER, 24, 10), equals: 33 },
      { wait: 150 },
      { eval: 'window.__mut', equals: 1 },
      { expect: 'focalLength', equals: 33 },
      { eval: VALUE('focal-value'), equals: '33 mm' },
      { eval: `root.querySelectorAll('[data-role="focal-preset"][data-current="true"]').length`, equals: 0 },
    ],
  },
];

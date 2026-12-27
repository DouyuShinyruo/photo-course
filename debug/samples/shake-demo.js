// 组件 shake-demo 的额外调试场景（重做期间由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 重做 R22（D-44）：手稳程度三档（手稳 4 挡 / 一般 3 挡 / 手僵 2 挡，挡数相对机身的 vrStops 算），结论三档
// ok（稳）/ edge（边缘）/ bad（会糊）。余量和结论都用 src/sim/lens.js 的 shakeMarginStops / verdictOf 算，
// 预期值和 tests/lens.test.js 的「手持余量和三档结论」一致，并且在无头浏览器里实测过。
// 快门刻度是精确的三分之一挡：标 1/15 的那一格其实是 1/16 秒，标 1/8 的就是 1/8 秒。

const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';
const GOALS = '[data-role="goal-list"] > li';
const HAND = (id) => `[data-role="hand"][data-hand="${id}"]`;
const VERDICT = '[data-role="verdict"]';
// 结论的文字（expectText 只能查“包含”，“不包含”要用 eval）
const VERDICT_TEXT = `root.querySelector('${VERDICT}').textContent`;
const MARGIN = '[data-role="margin-value"]';
const FASTER = '[data-role="shutter-faster"]';
const SLOWER = '[data-role="shutter-slower"]';
const FOCAL_SLIDER = '[data-role="focal-slider"]';
const SHUTTER_SLIDER = '[data-role="shutter-slider"]';
const RESULTS = 'JSON.stringify(window.__results)';

// 一次性往滑杆上打 n 个 input 事件（值从 from 起一个个加），返回滑杆最后的值
const burst = (selector, from, n) =>
  `(() => { const s = root.querySelector('${selector}');` +
  ` for (let i = 0; i < ${n}; i++) { s.value = String(${from} + i); s.dispatchEvent(new Event('input', { bubbles: true })); }` +
  ` return Number(s.value); })()`;
// 数一数读数栏被改了几次：每次重画，读数栏里 4 个格子的文字都会重写一遍
const COUNT_READOUT_MUTATIONS =
  "(() => { window.__mut = 0; new MutationObserver((m) => { window.__mut += m.length; })" +
  ".observe(root.querySelector('.sd-readout'), { childList: true, subtree: true }); return 0; })()";

export const samples = [
  {
    name: '任务灯：选“手稳”，120 mm 用 1/15 秒，余量够一挡',
    lessonId: '2-6-stability',
    config: {
      // 从最糟的组合开始：手僵、120 mm、1/4 秒
      initial: { focalLength: 120, shutterLabel: '1/4', vrOn: true, steady: false, hand: 'shaky' },
      goals: [
        {
          id: 'steady-120-15',
          title: '选“手稳”，120 mm 用 1/15 秒',
          hint: '先选手稳程度，再把快门快到 1/15 秒。',
          checks: [
            { key: 'hand', label: '手稳程度', eq: 'steady' },
            { key: 'focalLength', label: '焦段', eq: 120 },
            { key: 'shutterLabel', label: '快门', eq: '1/15' },
            { key: 'verdict', label: '结论', eq: 'ok' },
          ],
        },
        {
          id: 'margin-one-stop',
          title: '余量够一挡',
          checks: [{ key: 'marginStops', label: '余量（挡）', min: 1 }],
        },
      ],
    },
    steps: [
      { expectCount: '[data-role="goal-panel"]', equals: 1 },
      { expectCount: GOALS, equals: 2 },
      { expectCount: PASSED, equals: 0 },
      { expect: 'hand', equals: 'shaky' },
      { expect: 'focalLength', equals: 120 },
      { expect: 'shutterLabel', equals: '1/4' },
      { expect: 'safeShutterLabel', equals: '1/30' },
      { expect: 'marginStops', equals: -2.91 },
      { expect: 'verdict', equals: 'bad' },
      { expectText: VERDICT, contains: '会糊' },
      { eval: RESULTS, notContains: 'steady-120-15' },
      { screenshot: 'shake-goals-start' },
      // 换成手稳：安全快门放到 1/8，1/4 秒还是比它慢
      { click: HAND('steady') },
      { expect: 'hand', equals: 'steady' },
      { expect: 'safeShutterLabel', equals: '1/8' },
      { expect: 'marginStops', equals: -0.91 },
      { expect: 'verdict', equals: 'bad' },
      { expectCount: PASSED, equals: 0 },
      // 快门快 6 挡：1/4 → 1/5 → 1/6 → 1/8 → 1/10 → 1/13 → 1/15
      { click: FASTER },
      { click: FASTER },
      { click: FASTER },
      { expect: 'shutterLabel', equals: '1/8' },
      // 刚好是安全快门：没有余量，边缘
      { expect: 'marginStops', equals: 0.09 },
      { expect: 'verdict', equals: 'edge' },
      { expectText: VERDICT, contains: '边缘' },
      { expectCount: VERDICT + '[data-level="edge"]', equals: 1 },
      { expectCount: PASSED, equals: 0 },
      { click: FASTER },
      { click: FASTER },
      { click: FASTER },
      { expect: 'shutterLabel', equals: '1/15' },
      { expect: 'marginStops', equals: 1.09 },
      { expect: 'verdict', equals: 'ok' },
      { expect: 'shakePx', equals: 0 },
      { expectText: VERDICT, contains: '稳' },
      { eval: VERDICT_TEXT, notContains: '边缘' },
      { expectText: MARGIN, contains: '余量约 1.09 挡' },
      { expectCount: PASSED, equals: 2 },
      // 两个任务是同一次亮起来的：markResult 各调一次，调试台只留最后一次
      { eval: RESULTS, contains: 'margin-one-stop' },
      { screenshot: 'shake-goals-done' },
      // 慢一挡到 1/13：余量不到一挡，两个任务都灭
      { click: SLOWER },
      { expect: 'shutterLabel', equals: '1/13' },
      { expect: 'marginStops', equals: 0.76 },
      { expect: 'verdict', equals: 'edge' },
      { expectCount: PASSED, equals: 0 },
      { eval: RESULTS, contains: 'margin-one-stop' },
    ],
  },
  {
    name: '三档结论（R-22-01）：稳、边缘、会糊；放在稳固处',
    lessonId: '2-6-stability',
    config: { initial: { focalLength: 120, shutterLabel: '1/15', vrOn: true, steady: false, hand: 'steady' } },
    steps: [
      // 没给 goals：没有任务面板
      { expectCount: '[data-role="goal-panel"]', equals: 0 },
      { expectCount: '[data-role="hand"]', equals: 3 },
      { expectCount: '[data-role="hand"][aria-pressed="true"]', equals: 1 },
      { expectCount: HAND('steady') + '[aria-pressed="true"]', equals: 1 },
      { expectText: HAND('steady'), contains: '手稳' },
      { expectText: HAND('normal'), contains: '一般' },
      { expectText: HAND('shaky'), contains: '手僵' },
      // 手稳（减震算 4 挡）、120 mm、标 1/15 秒：稳
      { expect: 'hand', equals: 'steady' },
      { expect: 'safeShutterLabel', equals: '1/8' },
      { expect: 'safeShutterS', equals: 0.1333 },
      { expect: 'marginStops', equals: 1.09 },
      { expect: 'verdict', equals: 'ok' },
      { expect: 'shakePx', equals: 0 },
      { expectText: VERDICT, contains: '稳' },
      { eval: VERDICT_TEXT, notContains: '边缘' },
      { expectText: MARGIN, contains: '余量约 1.09 挡' },
      { expectCount: VERDICT + '[data-level="ok"]', equals: 1 },
      // 原来的 warn 那一档没有了
      { expectCount: VERDICT + '[data-level="warn"]', equals: 0 },
      { screenshot: 'shake-ok' },
      // 慢三挡到 1/8：1/13、1/10 还有一点余量，1/8 刚好是安全快门 → 边缘
      { click: SLOWER },
      { expect: 'shutterLabel', equals: '1/13' },
      { expect: 'marginStops', equals: 0.76 },
      { expect: 'verdict', equals: 'edge' },
      { click: SLOWER },
      { click: SLOWER },
      { expect: 'shutterLabel', equals: '1/8' },
      { expect: 'marginStops', equals: 0.09 },
      { expect: 'verdict', equals: 'edge' },
      { expect: 'shakePx', equals: 0 },
      { expectText: VERDICT, contains: '边缘' },
      { expectCount: VERDICT + '[data-level="edge"]', equals: 1 },
      { screenshot: 'shake-edge' },
      // 一般（3 挡）：安全快门只有 1/15，1/8 秒会糊
      { click: HAND('normal') },
      { expect: 'hand', equals: 'normal' },
      { expect: 'safeShutterLabel', equals: '1/15' },
      { expect: 'safeShutterS', equals: 0.0667 },
      { expect: 'marginStops', equals: -0.91 },
      { expect: 'verdict', equals: 'bad' },
      { expect: 'shakePx', equals: 1.09 },
      { expectText: VERDICT, contains: '会糊' },
      { expectCount: HAND('normal') + '[aria-pressed="true"]', equals: 1 },
      { expectCount: HAND('steady') + '[aria-pressed="true"]', equals: 0 },
      { screenshot: 'shake-normal-bad' },
      // 手僵（2 挡）
      { click: HAND('shaky') },
      { expect: 'hand', equals: 'shaky' },
      { expect: 'safeShutterLabel', equals: '1/30' },
      { expect: 'marginStops', equals: -1.91 },
      { expect: 'verdict', equals: 'bad' },
      { expect: 'shakePx', equals: 2.29 },
      // 关掉减震：手再稳也只剩 1/125 的安全快门
      { click: '[data-role="vr-toggle"]' },
      { expect: 'vrOn', equals: false },
      { expect: 'safeShutterLabel', equals: '1/125' },
      { expect: 'marginStops', equals: -3.91 },
      { expect: 'verdict', equals: 'bad' },
      { click: '[data-role="vr-toggle"]' },
      { expect: 'vrOn', equals: true },
      { expect: 'marginStops', equals: -1.91 },
      // 放在稳固处：抖动 0、结论一定是稳，余量是 null（Infinity 进不了 JSON）
      { click: '[data-role="steady-toggle"]' },
      { expect: 'steady', equals: true },
      { expect: 'hand', equals: 'shaky' },
      { expect: 'shutterLabel', equals: '1/8' },
      { expect: 'shakePx', equals: 0 },
      { expect: 'marginStops', equals: null },
      { expect: 'verdict', equals: 'ok' },
      { expectText: VERDICT, contains: '稳' },
      { expectText: MARGIN, contains: '—' },
      { eval: 'JSON.parse(JSON.stringify(window.__widget.getState())).marginStops', equals: null },
      { screenshot: 'shake-steady-shaky' },
      // 取消稳固：回到会糊
      { click: '[data-role="steady-toggle"]' },
      { expect: 'steady', equals: false },
      { expect: 'marginStops', equals: -1.91 },
      { expect: 'verdict', equals: 'bad' },
    ],
  },
  {
    name: '自定义手稳程度和滑轨合帧',
    lessonId: '2-6-stability',
    config: {
      // initial.hand 写了 hands 里没有的 id：退回 'normal'，也没有，就用第一档
      initial: { focalLength: 50, shutterLabel: '1/8', vrOn: true, steady: false, hand: 'no-such-hand' },
      hands: [
        { id: 'pro', label: '老手', vrStops: 5 },
        { id: 'newbie', label: '新手', vrStops: 1 },
      ],
    },
    steps: [
      { expectCount: '[data-role="hand"]', equals: 2 },
      { expect: 'hand', equals: 'pro' },
      { expect: 'safeShutterLabel', equals: '0.6"' },
      { expect: 'safeShutterS', equals: 0.64 },
      { expect: 'marginStops', equals: 2.36 },
      { expect: 'verdict', equals: 'ok' },
      { click: HAND('newbie') },
      { expect: 'hand', equals: 'newbie' },
      { expect: 'safeShutterLabel', equals: '1/25' },
      { expect: 'marginStops', equals: -1.64 },
      { expect: 'verdict', equals: 'bad' },
      { expect: 'shakePx', equals: 1.97 },
      // 快门滑轨：直接改值，派发 input。滑轨的输入是合帧画的，读状态时会先把等着的那一帧画掉
      { set: { target: SHUTTER_SLIDER, value: 21 } },
      { expect: 'shutterLabel', equals: '1/60' },
      { expect: 'marginStops', equals: 1.36 },
      { expect: 'verdict', equals: 'ok' },
      { expectText: '[data-role="shutter-value"]', contains: '1/60' },
      { expectText: MARGIN, contains: '余量约 1.36 挡' },
      // 焦段滑轨：一次性打 10 个 input 事件，一个动画帧只画一次
      { eval: COUNT_READOUT_MUTATIONS, equals: 0 },
      { eval: burst(FOCAL_SLIDER, 50, 10), equals: 59 },
      { wait: 100 },
      // 一次重画改 8 条记录（4 个格子各删一条、加一条）
      { eval: 'window.__mut', lte: 16 },
      { expect: 'focalLength', equals: 59 },
      { expectText: '[data-role="focal-value"]', contains: '59 mm' },
      // 120 mm、新手、1/60 秒：刚好是安全快门，余量不到一挡
      { set: { target: FOCAL_SLIDER, value: 120 } },
      { expect: 'focalLength', equals: 120 },
      { expect: 'shutterLabel', equals: '1/60' },
      { expect: 'safeShutterLabel', equals: '1/60' },
      { expect: 'marginStops', equals: 0.09 },
      { expect: 'verdict', equals: 'edge' },
      { expectCount: '[data-role="focal-preset"][data-current="true"]', equals: 1 },
      { click: '[data-role="focal-preset"][data-focal="24"]' },
      { expect: 'focalLength', equals: 24 },
      { expect: 'verdict', equals: 'ok' },
      { screenshot: 'shake-custom-hands' },
    ],
  },
];

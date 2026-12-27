// 组件 color-board 的额外调试场景（重做 R22，由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 覆盖：任务灯（基色拖进 190°–230°、选互补色方案；换基色灯会灭，但结果不重记）、
// 拖色轮改 baseHue、点方案改 scheme（initialScheme 写错时退回第一个方案）、
// 一个方案都没配时 scheme 是 null（色轮照常能用，任务灯也照常刷）。
// 色轮 0° 在右边、逆时针增加。拖动的落点按“半径占 0.4、角度 θ”算：x = 0.5 + 0.4·cos θ，y = 0.5 − 0.4·sin θ。
// 预期值都是实跑出来的。

const WHEEL = '[data-role="color-wheel"]';
const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';
const CURRENT = (role) => `root.querySelector('[data-role="${role}"][data-current="true"]')`;
const SCHEMES = [
  { id: 'mono', label: '单色', offsets: [0], note: '只有一个色相，靠明暗分层次。' },
  { id: 'analogous', label: '邻近', offsets: [-30, 0, 30], note: '色轮上挨着的三个颜色，和谐统一。' },
  { id: 'complementary', label: '互补', offsets: [0, 180], note: '色轮正对面的两个颜色，对比最强。' },
  { id: 'triadic', label: '三角', offsets: [0, 120, 240], note: '色轮上等距的三个颜色，活泼又平衡。' },
];

/** 色轮上色相 hue° 的位置（半径取 0.4）。 */
const at = (hue) => {
  const rad = (hue * Math.PI) / 180;
  return [0.5 + 0.4 * Math.cos(rad), 0.5 - 0.4 * Math.sin(rad)];
};
/** 从圆心拖到色相 hue° 的位置。圆心离原点不到 4 像素，按下去不改基色。 */
const dragTo = (hue) => ({ drag: { target: WHEEL, from: [0.5, 0.5], to: at(hue), steps: 10 } });

export const samples = [
  {
    name: '任务灯：把基色拖到蓝色一段，再用互补色方案',
    lessonId: '3-5-color-design',
    config: {
      prompt: '选一个基色和一种配色方案',
      initialHue: 20,
      initialScheme: 'mono',
      schemes: SCHEMES,
      goals: [
        { id: 'hue', title: '基色落在蓝色一段（190°–230°）', hint: '在色轮左下方拖。', checks: [{ key: 'baseHue', label: '基色', min: 190, max: 230 }] },
        { id: 'scheme', title: '用互补色方案', checks: [{ key: 'scheme', label: '配色方案', eq: 'complementary' }] },
        { id: 'near', title: '基色贴近 210°（上下十度以内）', checks: [{ key: 'baseHue', label: '离 210° 不超过 10°', min: 200, max: 220 }] },
      ],
    },
    steps: [
      { expect: 'baseHue', equals: 20 },
      { expect: 'scheme', equals: 'mono' },
      { expect: 'hues', equals: [20] },
      { expectCount: '[data-role="goal-list"] > li', equals: 3 },
      { expectCount: PASSED, equals: 0 },
      { expectText: '[data-goal="hue"]', contains: '基色：20 · 未通过' },
      { expectText: '[data-goal="scheme"]', contains: '配色方案：mono · 未通过' },
      // 先选互补色方案：基色还是 20°（橙），互补色是 200°
      { click: '[data-role="scheme-btn"][data-scheme="complementary"]' },
      { expect: 'scheme', equals: 'complementary' },
      { expect: 'hues', equals: [20, 200] },
      { expectCount: '[data-role="swatch"]', equals: 2 },
      { expectCount: PASSED, equals: 1 },
      { eval: 'window.__results.debug', equals: { passed: ['scheme'] } },
      // 度数预设里没有 190–230 的值：240° 太冷，180° 不够冷，两个基色的条件都还不过
      { click: '[data-role="hue-preset"][data-hue="240"]' },
      { expect: 'baseHue', equals: 240 },
      { expect: 'hues', equals: [240, 60] },
      { expectText: '[data-goal="hue"]', contains: '基色：240 · 未通过' },
      { expectCount: PASSED, equals: 1 },
      { click: '[data-role="hue-preset"][data-hue="180"]' },
      { expect: 'hues', equals: [180, 0] },
      // 面板上写的是条件的 label，不是字段名
      { expectText: '[data-goal="near"]', contains: '离 210° 不超过 10°：180 · 未通过' },
      { expectCount: PASSED, equals: 1 },
      { screenshot: 'goals-waiting' },
      // 拖到 210°：两个基色的条件在同一次刷新里一起通过；互补色是 30°
      dragTo(210),
      { expect: 'baseHue', equals: 210 },
      { expect: 'scheme', equals: 'complementary' },
      { expect: 'hues', equals: [210, 30] },
      { eval: `[...root.querySelectorAll('[data-role="swatch"]')].map((n) => n.dataset.hue)`, equals: ['210', '30'] },
      { expectCount: PASSED, equals: 3 },
      { expectText: '[data-goal="hue"]', contains: '基色：210 · 通过' },
      { eval: 'window.__results.debug', equals: { passed: ['near'] } },
      { screenshot: 'goals-done' },
      // 换回 0°：两个基色的灯灭了，方案那盏还亮着；结果已经记过，不重记
      { click: '[data-role="hue-preset"][data-hue="0"]' },
      { expect: 'baseHue', equals: 0 },
      { expect: 'hues', equals: [0, 180] },
      { expectCount: PASSED, equals: 1 },
      { eval: 'window.__results.debug', equals: { passed: ['near'] } },
    ],
  },
  {
    name: '拖色轮改基色、点方案改 scheme；initialScheme 写错时退回第一个方案',
    lessonId: '3-5-color-design',
    config: { initialHue: 350, initialScheme: 'nope', schemes: SCHEMES.slice(1) },
    steps: [
      { expect: 'baseHue', equals: 350 },
      { expect: 'scheme', equals: 'analogous' },
      { expect: 'hues', equals: [320, 350, 20] },
      { expectCount: '[data-role="scheme-btn"]', equals: 3 },
      { expectCount: '[data-role="scheme-btn"][data-current="true"]', equals: 1 },
      { eval: `${CURRENT('scheme-btn')}.dataset.scheme`, equals: 'analogous' },
      { expectCount: '[data-role="hue-preset"][data-current="true"]', equals: 0 },
      { screenshot: 'scheme-fallback' },
      { click: '[data-role="scheme-btn"][data-scheme="triadic"]' },
      { expect: 'scheme', equals: 'triadic' },
      { expect: 'baseHue', equals: 350 },
      { expect: 'hues', equals: [350, 110, 230] },
      { eval: `${CURRENT('scheme-btn')}.dataset.scheme`, equals: 'triadic' },
      { expectText: '[data-role="color-note"]', contains: '等距' },
      { expectCount: '[data-role="swatch"]', equals: 3 },
      // 拖到正上方（90°）：基色变了，方案不变
      dragTo(90),
      { expect: 'baseHue', equals: 90 },
      { expect: 'scheme', equals: 'triadic' },
      { expect: 'hues', equals: [90, 210, 330] },
      { expectCount: '[data-role="swatch"]', equals: 3 },
      { expectCount: '[data-role="hue-preset"][data-current="true"]', equals: 0 },
      { click: '[data-role="hue-preset"][data-hue="300"]' },
      { expect: 'baseHue', equals: 300 },
      { expect: 'hues', equals: [300, 60, 180] },
      { eval: `${CURRENT('hue-preset')}.dataset.hue`, equals: '300' },
      { screenshot: 'hue-preset-current' },
      // 拖回正右方（0°）：取模后落在 0，0° 的预设按钮亮着
      dragTo(0),
      { expect: 'baseHue', equals: 0 },
      { expect: 'hues', equals: [0, 120, 240] },
      { eval: `${CURRENT('hue-preset')}.dataset.hue`, equals: '0' },
      // 按在圆心附近（不到 4 像素）不算选色，基色不变
      { click: '[data-role="hue-preset"][data-hue="120"]' },
      { drag: { target: WHEEL, from: [0.5, 0.5], to: [0.505, 0.502], steps: 4 } },
      { expect: 'baseHue', equals: 120 },
      { expect: 'hues', equals: [120, 240, 0] },
    ],
  },
  {
    name: '一个方案都没配：scheme 是 null，色轮和任务灯照常能用',
    lessonId: '3-5-color-design',
    config: {
      initialHue: 20,
      schemes: [],
      goals: [{ id: 'blue', title: '把基色拖到蓝色一段（200°–260°）', checks: [{ key: 'baseHue', label: '基色', min: 200, max: 260 }] }],
    },
    steps: [
      { expect: 'baseHue', equals: 20 },
      { expect: 'scheme', equals: null },
      { expect: 'hues', equals: [20] },
      { expectCount: '[data-role="scheme-btn"]', equals: 0 },
      { expectCount: '[data-role="swatch"]', equals: 0 },
      { expectCount: '[data-role="color-wheel"]', equals: 1 },
      { expectText: '.color-board', contains: '还没有配置配色方案' },
      { expectCount: '[data-role="goal-list"] > li', equals: 1 },
      { expectCount: PASSED, equals: 0 },
      { click: '[data-role="hue-preset"][data-hue="120"]' },
      { expect: 'scheme', equals: null },
      { expect: 'hues', equals: [120] },
      { expectText: '[data-goal="blue"]', contains: '基色：120 · 未通过' },
      { expectCount: PASSED, equals: 0 },
      dragTo(240),
      { expect: 'baseHue', equals: 240 },
      { expect: 'hues', equals: [240] },
      { expect: 'scheme', equals: null },
      { expectCount: PASSED, equals: 1 },
      { eval: 'window.__results.debug', equals: { passed: ['blue'] } },
      { screenshot: 'no-schemes' },
    ],
  },
];

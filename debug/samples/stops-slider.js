// 组件 stops-slider 的额外调试场景（重做 R22，由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 覆盖：任务灯（光圈收到 f/8、亮度不变、仍然锁定三件事同时成立；再收一格“光圈”那盏灯灭，但结果不重记）、
// 只开放光圈和快门时补偿照样会用 ISO（controls 只管出现哪些按钮）、光圈开到最大再按会提示“到头了”。
// 重做 R22 没改这个组件的行为，这两条是接任务灯前后的回归。预期值都是实跑出来的。

const INITIAL = { apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100 };
const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';
const btn = (key, sign) => `[data-role="${key}-${sign}"]`;
const LIMIT_SHOWN = '[data-role="limit-note"]:not([hidden])';

/** 连点 n 下同一个按钮。 */
const times = (selector, n) => Array.from({ length: n }, () => ({ click: selector }));

export const samples = [
  {
    name: '任务灯：光圈收到 f/8，亮度和锁定都没变',
    lessonId: '1-5-equivalence',
    config: {
      initial: INITIAL,
      goals: [
        { id: 'aperture', title: '把光圈收到 f/8', hint: '一格是 1/3 挡。', checks: [{ key: 'aperture', label: '光圈', eq: 8 }] },
        { id: 'bright', title: '亮度保持不变', checks: [{ key: 'brightnessStops', label: '亮度', eq: 0 }] },
        { id: 'locked', title: '曝光仍然锁定', checks: [{ key: 'locked', label: '锁定', eq: true }] },
      ],
    },
    steps: [
      { expect: 'aperture', equals: 5.6 },
      { expect: 'shutter', equals: 0.015625 },
      { expect: 'iso', equals: 100 },
      { expect: 'brightnessStops', equals: 0 },
      { expect: 'locked', equals: true },
      { expectCount: '[data-role="goal-list"] > li', equals: 3 },
      // 一开始亮度就是 0、也锁着：后两盏灯先亮，“光圈”还没到 f/8
      { expectCount: PASSED, equals: 2 },
      { expectText: '[data-goal="aperture"]', contains: '光圈：5.6 · 未通过' },
      { expectText: '[data-goal="locked"]', contains: '锁定：true · 通过' },
      { eval: 'window.__results.debug', equals: { passed: ['locked'] } },
      // 光圈收一挡到 f/8：快门自己慢一挡，亮度还是 0
      ...times(btn('aperture', 'plus'), 3),
      { expect: 'aperture', equals: 8 },
      { expect: 'shutter', equals: 0.03125 },
      { expect: 'iso', equals: 100 },
      { expect: 'brightnessStops', equals: 0 },
      { expect: 'locked', equals: true },
      { expectText: '[data-role="readout"]', contains: '已锁定' },
      { expectCount: PASSED, equals: 3 },
      { expectText: '[data-goal="aperture"]', contains: '光圈：8 · 通过' },
      { eval: 'window.__results.debug', equals: { passed: ['aperture'] } },
      { screenshot: 'goals-done' },
      // 再收一格到 f/9：亮度照旧，“光圈”那盏灯灭了；结果已经记过，不重记
      { click: btn('aperture', 'plus') },
      { expect: 'aperture', equals: 9 },
      { expect: 'shutter', equals: 0.03937253280921478 },
      { expect: 'brightnessStops', equals: 0 },
      { expectCount: PASSED, equals: 2 },
      { expectText: '[data-goal="aperture"]', contains: '光圈：9 · 未通过' },
      { eval: 'window.__results.debug', equals: { passed: ['aperture'] } },
      // 退回去：灯又亮了，还是不重记
      { click: btn('aperture', 'minus') },
      { expect: 'aperture', equals: 8 },
      { expectCount: PASSED, equals: 3 },
      { eval: 'window.__results.debug', equals: { passed: ['aperture'] } },
    ],
  },
  {
    name: '只开放光圈和快门：光圈开到最大以后由 ISO 接着补偿；再按提示到头',
    lessonId: '1-5-equivalence',
    config: { initial: INITIAL, controls: ['aperture', 'shutter'] },
    steps: [
      { expectCount: btn('iso', 'plus'), equals: 0 },
      { expectCount: btn('iso', 'minus'), equals: 0 },
      { expectCount: btn('aperture', 'plus'), equals: 1 },
      { expectCount: btn('shutter', 'plus'), equals: 1 },
      { expectText: '[data-role="readout"]', contains: 'ISO 100' },
      { expectCount: LIMIT_SHOWN, equals: 0 },
      // 快门加快一格 ×3 到 1/125：光圈一路开大到 f/4 来补，ISO 不动
      ...times(btn('shutter', 'minus'), 3),
      { expectText: '[data-role="shutter-value"]', contains: '1/125' },
      { expectText: '[data-role="aperture-value"]', contains: 'f/4' },
      { expect: 'aperture', equals: 4 },
      { expect: 'shutter', equals: 0.0078125 },
      { expect: 'iso', equals: 100 },
      { expect: 'brightnessStops', equals: 0 },
      { expect: 'locked', equals: true },
      // 光圈已经最大：再按“开大”没得动，提示到头，设定不变
      { click: btn('aperture', 'minus') },
      { expectCount: LIMIT_SHOWN, equals: 1 },
      { expectText: '[data-role="limit-note"]', contains: '到头了' },
      { expect: 'aperture', equals: 4 },
      { expect: 'shutter', equals: 0.0078125 },
      { expect: 'iso', equals: 100 },
      { expect: 'brightnessStops', equals: 0 },
      { screenshot: 'aperture-maxed' },
      // 快门再加快 ×3 到 1/250：光圈补不了，轮到 ISO（100 → 200），虽然没有 ISO 的按钮
      ...times(btn('shutter', 'minus'), 3),
      { expectCount: LIMIT_SHOWN, equals: 0 },
      { expectText: '[data-role="shutter-value"]', contains: '1/250' },
      { expectText: '[data-role="aperture-value"]', contains: 'f/4' },
      { expect: 'aperture', equals: 4 },
      { expect: 'shutter', equals: 0.00390625 },
      { expect: 'iso', equals: 200 },
      { expectText: '[data-role="readout"]', contains: 'ISO 200' },
      { expect: 'brightnessStops', equals: 0 },
      { expect: 'locked', equals: true },
      // 光圈收一格到 f/4.5：这回由快门补（1/250 → 1/200）
      { click: btn('aperture', 'plus') },
      { expectText: '[data-role="aperture-value"]', contains: 'f/4.5' },
      { expectText: '[data-role="shutter-value"]', contains: '1/200' },
      { expect: 'aperture', equals: 4.5 },
      { expect: 'shutter', equals: 0.0049215666011518475 },
      { expect: 'iso', equals: 200 },
      { expect: 'brightnessStops', equals: 0 },
      // 快门往回放慢 ×6 到 1/50：每放慢一格光圈跟着收一格，一路收到 f/9；ISO 不动
      ...times(btn('shutter', 'plus'), 6),
      { expectText: '[data-role="shutter-value"]', contains: '1/50' },
      { expectText: '[data-role="aperture-value"]', contains: 'f/9' },
      { expect: 'aperture', equals: 9 },
      { expect: 'shutter', equals: 0.01968626640460739 },
      { expect: 'iso', equals: 200 },
      { expect: 'brightnessStops', equals: 0 },
      { expect: 'locked', equals: true },
      { expectText: '[data-role="readout"]', contains: '已锁定' },
      { screenshot: 'two-controls' },
    ],
  },
];

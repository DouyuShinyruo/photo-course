// 组件 bucket-demo 的额外调试场景（重做 R22，由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 覆盖：任务灯（ISO 翻倍、进光量 +1 挡、亮度 +2 挡三件事同时满足；改了进光量灯会灭，但结果不重记）、
// 光圈和快门各自到头（按钮变灰、状态停在端点、不会绕回）。
// 重做 R22 没改这个组件的行为，这两条是接任务灯前后的回归。预期值都是实跑出来的。

const INITIAL = { apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100 };
const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';
const btn = (key, sign) => `[data-role="${key}-${sign}"]`;

/** 连点 n 下同一个按钮。 */
const times = (selector, n) => Array.from({ length: n }, () => ({ click: selector }));

export const samples = [
  {
    name: '任务灯：ISO 提高一挡，进光量多一挡、亮度多两挡同时成立',
    lessonId: '1-1-exposure',
    config: {
      initial: INITIAL,
      goals: [
        { id: 'iso', title: '把 ISO 提高一挡', hint: '一格是 1/3 挡。', checks: [{ key: 'iso', label: 'ISO', eq: 200 }] },
        { id: 'light', title: '让进光量多一挡', checks: [{ key: 'lightStops', label: '进光量', eq: 1 }] },
        { id: 'bright', title: '让亮度多两挡', checks: [{ key: 'brightnessStops', label: '亮度', eq: 2 }] },
      ],
    },
    steps: [
      { expect: 'iso', equals: 100 },
      { expect: 'lightStops', equals: 0 },
      { expect: 'brightnessStops', equals: 0 },
      { expectCount: '[data-role="goal-list"] > li', equals: 3 },
      { expectCount: PASSED, equals: 0 },
      { expectText: '[data-goal="light"]', contains: '进光量：0 · 未通过' },
      // 只提 ISO：进光量不变，亮度 +1，噪点变大
      ...times(btn('iso', 'plus'), 3),
      { expect: 'iso', equals: 200 },
      { expect: 'lightStops', equals: 0 },
      { expect: 'brightnessStops', equals: 1 },
      { expect: 'noiseSigma', equals: 0.0315 },
      { expectCount: PASSED, equals: 1 },
      { expectText: '[data-goal="iso"]', contains: 'ISO：200 · 通过' },
      { expectText: '[data-goal="bright"]', contains: '亮度：1 · 未通过' },
      { eval: 'window.__results.debug', equals: { passed: ['iso'] } },
      // 快门放慢一挡：进光量 +1，亮度 +2
      ...times(btn('shutter', 'plus'), 3),
      { expect: 'shutter', equals: 0.03125 },
      { expect: 'lightStops', equals: 1 },
      { expect: 'brightnessStops', equals: 2 },
      { expect: 'noiseSigma', equals: 0.0444 },
      { expectCount: PASSED, equals: 3 },
      { expectText: '[data-goal="bright"]', contains: '亮度：2 · 通过' },
      { eval: 'window.__results.debug', equals: { passed: ['bright'] } },
      { screenshot: 'goals-done' },
      // 光圈再开大一格：进光量成了 1⅓ 挡、亮度 2⅓ 挡，两盏灯都灭了；结果已经记过，不重记
      { click: btn('aperture', 'plus') },
      { expect: 'aperture', equals: 5 },
      { expect: 'lightStops', gte: 1.3 },
      { expect: 'lightStops', lte: 1.4 },
      { expectCount: PASSED, equals: 1 },
      { expectText: '[data-goal="light"]', contains: '进光量：1.33 · 未通过' },
      { expectText: '[data-goal="bright"]', contains: '亮度：2.33 · 未通过' },
      { eval: 'window.__results.debug', equals: { passed: ['bright'] } },
      // 收回去：灯又亮了，还是不重记
      { click: btn('aperture', 'minus') },
      { expect: 'lightStops', equals: 1 },
      { expectCount: PASSED, equals: 3 },
      { eval: 'window.__results.debug', equals: { passed: ['bright'] } },
    ],
  },
  {
    name: '光圈两端和快门慢到头：按钮变灰，状态停在端点，不会绕回',
    lessonId: '1-1-exposure',
    config: { initial: INITIAL },
    steps: [
      // 光圈开到最大 f/4：再点“+”不动
      ...times(btn('aperture', 'plus'), 3),
      { expect: 'aperture', equals: 4 },
      { expect: 'lightStops', equals: 1 },
      { expectCount: `${btn('aperture', 'plus')}[disabled]`, equals: 1 },
      { click: btn('aperture', 'plus') },
      { expect: 'aperture', equals: 4 },
      { expect: 'lightStops', equals: 1 },
      { screenshot: 'aperture-wide-open' },
      // 光圈收到最小 f/22：从 f/4 走 15 格，多点一下也不绕回
      ...times(btn('aperture', 'minus'), 16),
      { expect: 'aperture', equals: 22 },
      { expect: 'lightStops', equals: -4 },
      { expectCount: `${btn('aperture', 'minus')}[disabled]`, equals: 1 },
      { click: btn('aperture', 'minus') },
      { expect: 'aperture', equals: 22 },
      { expect: 'lightStops', equals: -4 },
      // 一头到头不影响另一头
      { click: btn('aperture', 'plus') },
      { expect: 'aperture', equals: 20 },
      { expect: 'lightStops', equals: -3.6666666666666665 },
      // 快门从 1/60 放慢到最慢一挡（标着 30“，数值按 2 的幂是 32 秒；33 格）：进光量 −3⅔ 挡 + 11 挡 = 7⅓ 挡，亮度溢出
      ...times(btn('shutter', 'plus'), 35),
      { expect: 'shutter', equals: 32 },
      { expectText: '[data-role="shutter-value"]', contains: '30' },
      { expect: 'lightStops', equals: 7.333333333333333 },
      { expect: 'brightnessStops', equals: 7.333333333333333 },
      { expectCount: `${btn('shutter', 'plus')}[disabled]`, equals: 1 },
      { expectText: '[data-role="bucket-flag"]', contains: '溢出' },
      { click: btn('shutter', 'plus') },
      { expect: 'shutter', equals: 32 },
      { screenshot: 'shutter-slowest' },
      // 快门加快一格照常（30” 往回一格是 25”）
      { click: btn('shutter', 'minus') },
      { expect: 'shutter', equals: 25.398416831491197 },
      { expectText: '[data-role="shutter-value"]', contains: '25' },
      { expect: 'lightStops', equals: 7 },
      { expectCount: `${btn('shutter', 'plus')}[disabled]`, equals: 0 },
    ],
  },
];

// 组件 wb-lab 的额外调试场景（重做 R22，由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 覆盖：任务灯（回到中性；和现场相差不到 100 K；阴天预设拍晴天偏暖）、新加的 absDiffK、cast 的 300 K 界线（含 300）、
// 画布上量出来的偏色方向（设定比现场高 → 红多于蓝；低 → 蓝多于红）、没有图时其余照常、滑轨合帧。
// 预设的名字和数值照 D-53：白炽灯 3000、荧光灯 4000、直射阳光 5200、闪光灯 5400、阴天 6000、背阴 8000。

const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';
const GOALS = '[data-role="goal-list"] > li';
const SLIDER = '[data-role="wb-slider"]';
const CAST = '[data-role="wb-cast"]';
const PRESET = (id) => `[data-role="wb-preset"][data-id="${id}"]`;
const RESULTS = 'window.__results.debug';
const RESULTS_TEXT = 'JSON.stringify(window.__results)';

// 等底图加载并画到画布上（画之前画布是透明的），最多等 3 秒；等不到返回 false
const WAIT_DRAWN = `new Promise((resolve) => {
  const tick = (n) => {
    const c = root.querySelector('[data-role="wb-view"]');
    if (c && c.getContext('2d').getImageData(0, 0, 1, 1).data[3] === 255) return resolve(true);
    if (n <= 0) return resolve(false);
    setTimeout(() => tick(n - 1), 50);
  };
  tick(60);
})`;

// 画布中间一行“红减蓝”的平均值：偏暖时更大，偏冷时更小
const RB_DIFF = `(() => {
  const c = root.querySelector('[data-role="wb-view"]');
  const d = c.getContext('2d').getImageData(0, 160, c.width, 1).data;
  let r = 0;
  let b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; b += d[i + 2]; }
  return r - b;
})()`;
// 把当前的红蓝差记到 window.__rb<名> 下，给后面比方向用
const keepRb = (name) => `(() => { window.__rb${name} = ${RB_DIFF}; return 0; })()`;

// 数偏色那一句被改写了几次：每次重画都会把它重写一遍
const COUNT_CAST =
  "(() => { window.__mut = 0; new MutationObserver((m) => { window.__mut += m.length; })" +
  ".observe(root.querySelector('[data-role=\"wb-cast\"]'), { childList: true }); return 0; })()";
// 一次性往滑杆上打 n 个 input 事件（值从 from 起一个个加 100），返回滑杆最后的值
const burst = (from, n) =>
  `(() => { const s = root.querySelector('${SLIDER}');` +
  ` for (let i = 0; i < ${n}; i++) { s.value = String(${from} + i * 100); s.dispatchEvent(new Event('input')); }` +
  ` return Number(s.value); })()`;

export const samples = [
  {
    name: '任务灯：让画面回到中性，并和现场色温相差不到 100 K',
    lessonId: '3-4-white-balance',
    config: {
      prompt: '调一调白平衡设定，看画面偏暖还是偏冷',
      src: 'scenes/street-noon.jpg',
      alt: '正午街头',
      sceneKelvin: 5200,
      initialWbKelvin: 3000,
      presets: [
        { id: 'tungsten', label: '白炽灯', kelvin: 3000 },
        { id: 'fluorescent', label: '荧光灯', kelvin: 4000 },
        { id: 'daylight', label: '直射阳光', kelvin: 5200 },
        { id: 'flash', label: '闪光灯', kelvin: 5400 },
        { id: 'cloudy', label: '阴天', kelvin: 6000 },
        { id: 'shade', label: '背阴', kelvin: 8000 },
      ],
      goals: [
        { id: 'neutral', title: '让白墙变回中性', hint: '看下面那句偏暖还是偏冷。', checks: [{ key: 'cast', label: '画面', eq: 'neutral' }] },
        {
          id: 'within-100',
          title: '和现场色温相差不到 100 K',
          checks: [
            { key: 'cast', label: '画面', eq: 'neutral' },
            { key: 'absDiffK', label: '和现场相差（K）', max: 100 },
          ],
        },
      ],
    },
    steps: [
      { eval: WAIT_DRAWN, equals: true },
      { expect: 'wbKelvin', equals: 3000 },
      { expect: 'sceneKelvin', equals: 5200 },
      { expect: 'preset', equals: 'tungsten' },
      // 设定比现场低 2200 K：偏冷
      { expect: 'cast', equals: 'cool' },
      { expect: 'absDiffK', equals: 2200 },
      { expectText: CAST, contains: '偏冷' },
      { eval: `root.querySelector('${CAST}').dataset.cast`, equals: 'cool' },
      { eval: keepRb('Cool'), equals: 0 },
      { expectCount: '[data-role="goal-panel"]', equals: 1 },
      { expectCount: GOALS, equals: 2 },
      { expectCount: PASSED, equals: 0 },
      { expectText: '[data-goal="within-100"]', contains: '和现场相差（K）：2200 · 未通过' },
      { eval: RESULTS_TEXT, notContains: 'neutral' },
      // 课文里的第二件事：阴天预设拍晴天，设定高 800 K，偏暖
      { click: PRESET('cloudy') },
      { expect: 'wbKelvin', equals: 6000 },
      { expect: 'preset', equals: 'cloudy' },
      { expect: 'cast', equals: 'warm' },
      { expect: 'absDiffK', equals: 800 },
      { expectText: CAST, contains: '偏暖' },
      { eval: keepRb('Warm'), equals: 0 },
      { expectCount: PASSED, equals: 0 },
      { screenshot: 'goals-warm' },
      // 闪光灯 5400 K：只差 200 K，算中性，第一盏灯亮；第二盏要 100 K 以内，还不亮
      { click: PRESET('flash') },
      { expect: 'cast', equals: 'neutral' },
      { expect: 'absDiffK', equals: 200 },
      { expectText: CAST, contains: '接近中性' },
      { expectCount: PASSED, equals: 1 },
      { eval: RESULTS, equals: { passed: ['neutral'] } },
      // 直射阳光 5200 K：相差 0，两盏灯都亮
      { click: PRESET('daylight') },
      { expect: 'wbKelvin', equals: 5200 },
      { expect: 'preset', equals: 'daylight' },
      { expect: 'absDiffK', equals: 0 },
      { expect: 'cast', equals: 'neutral' },
      { expectCount: PASSED, equals: 2 },
      { expectText: '[data-role="goal-progress"]', contains: '2 / 2' },
      { eval: RESULTS, equals: { passed: ['within-100'] } },
      { eval: `root.querySelector('${PRESET('daylight')}').dataset.current`, equals: 'true' },
      // 画布上的方向：偏暖时画布里的红比中性时多，偏冷时比中性时少（和文件头的方向约定对得上）
      { eval: '(() => { window.__rbNeutral = ' + RB_DIFF + '; return window.__rbWarm > window.__rbNeutral; })()', equals: true },
      { eval: 'window.__rbCool < window.__rbNeutral', equals: true },
      { screenshot: 'goals-neutral' },
      // 滑轨手动调到 5300 K：还是中性、相差 100 K（含），两盏灯还亮，预设变成 manual
      { set: { target: SLIDER, value: 5300 } },
      { expect: 'wbKelvin', equals: 5300 },
      { expect: 'preset', equals: 'manual' },
      { expect: 'absDiffK', equals: 100 },
      { expect: 'cast', equals: 'neutral' },
      { expectCount: PASSED, equals: 2 },
      { eval: RESULTS, equals: { passed: ['within-100'] } },
      { eval: "root.querySelectorAll('[data-role=\"wb-preset\"][data-current=\"true\"]').length", equals: 0 },
      // 5600 K：高 400 K，偏暖，灯灭；结果不重复记
      { set: { target: SLIDER, value: 5600 } },
      { expect: 'cast', equals: 'warm' },
      { expect: 'absDiffK', equals: 400 },
      { expectText: '[data-role="wb-value"]', contains: '5600 K' },
      { expectCount: PASSED, equals: 0 },
      { eval: RESULTS, equals: { passed: ['within-100'] } },
      { eval: `${RB_DIFF} > window.__rbNeutral`, equals: true },
      // 4900 K：低 300 K（含），偏冷
      { set: { target: SLIDER, value: 4900 } },
      { expect: 'cast', equals: 'cool' },
      { expect: 'absDiffK', equals: 300 },
      { expectText: '[data-role="wb-value"]', contains: '4900 K' },
      { eval: `${RB_DIFF} < window.__rbNeutral`, equals: true },
      // 5000 K：低 200 K，中性，只有第一盏灯亮
      { set: { target: SLIDER, value: 5000 } },
      { expect: 'cast', equals: 'neutral' },
      { expect: 'absDiffK', equals: 200 },
      { expectCount: PASSED, equals: 1 },
    ],
  },
  {
    name: '没有图也能用：占位框照常，300 K 的界线，滑轨合帧',
    lessonId: '3-4-white-balance',
    config: {
      sceneKelvin: 3000,
      initialWbKelvin: 3000,
      presets: [{ id: 'tungsten', label: '白炽灯', kelvin: 3000 }],
    },
    steps: [
      { wait: 200 },
      { expectCount: '[data-role="wb-placeholder"]', equals: 1 },
      { expect: 'cast', equals: 'neutral' },
      { expect: 'absDiffK', equals: 0 },
      { expect: 'preset', equals: 'tungsten' },
      { expectText: '.wb-lab', contains: '现场光约 3000 K' },
      { eval: "Object.values(window.__widget.getState()).some((v) => typeof v === 'number' && !Number.isFinite(v))", equals: false },
      { expectCount: '[data-role="goal-panel"]', equals: 0 },
      { screenshot: 'no-src' },
      // 界线：高 300 K（含）偏暖，高 200 K 中性
      { set: { target: SLIDER, value: 3300 } },
      { expect: 'cast', equals: 'warm' },
      { expect: 'absDiffK', equals: 300 },
      { expect: 'preset', equals: 'manual' },
      { expectText: CAST, contains: '偏暖' },
      { set: { target: SLIDER, value: 3200 } },
      { expect: 'cast', equals: 'neutral' },
      { expect: 'absDiffK', equals: 200 },
      // 低 300 K（含）偏冷，低 200 K 中性
      { set: { target: SLIDER, value: 2700 } },
      { expect: 'cast', equals: 'cool' },
      { expect: 'absDiffK', equals: 300 },
      { expectText: CAST, contains: '偏冷' },
      { set: { target: SLIDER, value: 2800 } },
      { expect: 'cast', equals: 'neutral' },
      { expect: 'absDiffK', equals: 200 },
      // 滑轨两头
      { set: { target: SLIDER, value: 2500 } },
      { expect: 'wbKelvin', equals: 2500 },
      { expect: 'cast', equals: 'cool' },
      { expect: 'absDiffK', equals: 500 },
      { set: { target: SLIDER, value: 10000 } },
      { expect: 'wbKelvin', equals: 10000 },
      { expect: 'cast', equals: 'warm' },
      { expect: 'absDiffK', equals: 7000 },
      { eval: `root.querySelector('${SLIDER}').value`, equals: '10000' },
      { click: PRESET('tungsten') },
      { expect: 'wbKelvin', equals: 3000 },
      { expect: 'cast', equals: 'neutral' },
      { expect: 'absDiffK', equals: 0 },
      { expect: 'preset', equals: 'tungsten' },
      { expectCount: '[data-role="wb-placeholder"]', equals: 1 },
      // 合帧：一口气打 5 个 input，偏色那一句只重写一次
      { eval: COUNT_CAST, equals: 0 },
      { eval: burst(5300, 5), equals: 5700 },
      { wait: 150 },
      { eval: 'window.__mut', equals: 1 },
      { expect: 'wbKelvin', equals: 5700 },
      { expect: 'cast', equals: 'warm' },
      { expect: 'absDiffK', equals: 2700 },
      { eval: `root.querySelector('[data-role="wb-value"]').textContent`, equals: '5700 K' },
    ],
  },
];

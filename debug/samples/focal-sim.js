// 组件 focal-sim 的额外调试场景（重做 R22，由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 覆盖：任务灯（课文 2.1 的三个任务：24 mm、72 mm、72 mm，后两盏在同一次刷新里一起亮；第一盏灭了结果不重复记）、
// getState 新加的 label、缺图的那一档也有焦段、任务灯全亮、滑轨、空系列带任务灯。
// 焦段是单选：课文里“选 24”和“选 72”两盏灯不会同时亮，过关靠的是第一次通过时记的结果。

const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';
const GOALS = '[data-role="goal-list"] > li';
const HELD = (id) => `root.querySelector('[data-goal="${id}"]').dataset.held`;
const SLIDER = '[data-role="focal-slider"]';
const PLACEHOLDER = '[data-role="focal-placeholder"]';
const PRESET = (f) => `[data-role="focal-preset"][data-focal="${f}"]`;
const CURRENT = '[data-role="current-focal"]';
const RESULTS = 'window.__results.debug';
const RESULTS_TEXT = 'JSON.stringify(window.__results)';
const CURRENT_TEXT = `root.querySelector('${CURRENT}').textContent`;
// 截图前把任务面板滚到视野中间（图很高，面板在屏幕外）
const SHOW_GOALS = "(() => { root.querySelector('[data-role=\"goal-panel\"]').scrollIntoView({ block: 'center' }); return 0; })()";

// 等当前这张图加载出来（load 事件以后组件会标上），最多等 3 秒；等不到返回 false
const WAIT_LOADED = `new Promise((resolve) => {
  const tick = (n) => {
    const img = root.querySelector('.fs-image');
    if (img && img.dataset.loaded === 'true') return resolve(true);
    if (n <= 0) return resolve(false);
    setTimeout(() => tick(n - 1), 50);
  };
  tick(60);
})`;

const SERIES = [
  { focal: 24, src: 'figures/focal-24.jpg', alt: '伦敦眼，24mm' },
  { focal: 28, src: 'figures/focal-28.jpg', alt: '伦敦眼，28mm' },
  { focal: 35, src: 'figures/focal-35.jpg', alt: '伦敦眼，35mm' },
  { focal: 50, src: 'figures/focal-50.jpg', alt: '伦敦眼，50mm' },
  { focal: 72, src: 'figures/focal-72.jpg', alt: '伦敦眼，72mm' },
];

export const samples = [
  {
    name: '任务灯：先选最广的 24 mm，再选远处的楼显得最近的 72 mm',
    lessonId: '2-1-focal-length',
    config: {
      prompt: '同一位置，换不同焦段拍同样大小的画面',
      initial: 24,
      series: SERIES,
      holdGoals: true,   // 单选的组件：亮过的灯保持亮
      goals: [
        {
          id: 'widest',
          title: '选出窗框看得最广的一档',
          hint: '数字最小的那一档。',
          checks: [
            { key: 'focal', label: '焦段（毫米）', eq: 24 },
            { key: 'label', label: '读数', eq: '24 mm' },
          ],
        },
        { id: 'nearest', title: '选出远处的楼显得最近的一档', checks: [{ key: 'focal', label: '焦段（毫米）', eq: 72 }] },
        { id: 'largest', title: '同一位置，哪一档里人占画面最大', checks: [{ key: 'focal', label: '焦段（毫米）', eq: 72 }] },
      ],
    },
    steps: [
      { eval: WAIT_LOADED, equals: true },
      { expect: 'focal', equals: 24 },
      { expect: 'label', equals: '24 mm' },
      { expect: 'index', equals: 0 },
      { expect: 'total', equals: 5 },
      { expectCount: '[data-role="goal-panel"]', equals: 1 },
      { expectCount: GOALS, equals: 3 },
      // 一开始就在 24 mm：第一盏灯已经亮了，结果也记了
      { expectCount: PASSED, equals: 1 },
      { expectText: '[data-goal="widest"]', contains: '读数：24 mm · 通过' },
      { eval: RESULTS, equals: { passed: ['widest'] } },
      { expectCount: PLACEHOLDER, equals: 0 },
      { screenshot: 'goals-24' },
      { click: PRESET(35) },
      { expect: 'focal', equals: 35 },
      { expect: 'label', equals: '35 mm' },
      // 24、28、35、50、72：35 mm 是第三档
      { expect: 'index', equals: 2 },
      { eval: CURRENT_TEXT, equals: '35 mm' },
      { eval: `root.querySelector('${PRESET(35)}').dataset.current`, equals: 'true' },
      // 亮过的灯保持亮：widest 那一行留着达成时的读数，并标 data-held
      { expectCount: PASSED, equals: 1 },
      { expectText: '[data-goal="widest"]', contains: '焦段（毫米）：24 · 通过' },
      { eval: HELD('widest'), equals: 'true' },
      { eval: RESULTS, equals: { passed: ['widest'] } },
      // 72 mm：后两盏灯要的都是它，同一次刷新里一起亮；调试台只留最后一次记的结果
      { click: PRESET(72) },
      { expect: 'focal', equals: 72 },
      { expect: 'label', equals: '72 mm' },
      { expect: 'index', equals: 4 },
      { expectCount: PASSED, equals: 3 },
      { expectText: '[data-goal="nearest"]', contains: '焦段（毫米）：72 · 通过' },
      { eval: HELD('nearest'), equals: 'false' },
      { expectText: '[data-goal="widest"]', contains: '焦段（毫米）：24 · 通过' },
      { eval: HELD('widest'), equals: 'true' },
      { eval: RESULTS, equals: { passed: ['largest'] } },
      { eval: WAIT_LOADED, equals: true },
      { screenshot: 'goals-72' },
      // 滑轨拖回 24 mm：第一盏灯又亮，结果不重复记
      { set: { target: SLIDER, value: 0 } },
      { expect: 'focal', equals: 24 },
      { expect: 'label', equals: '24 mm' },
      { eval: CURRENT_TEXT, equals: '24 mm' },
      { eval: HELD('widest'), equals: 'false' },
      { eval: HELD('largest'), equals: 'true' },
      { expectCount: PASSED, equals: 3 },
      { eval: RESULTS, equals: { passed: ['largest'] } },
    ],
  },
  {
    name: '任务灯全亮：缺图的那一档也有焦段，选到 50 mm 时三盏灯一起亮',
    lessonId: '2-1-focal-length',
    config: {
      initial: 35,
      series: [
        { focal: 24, src: 'figures/focal-24.jpg', alt: '伦敦眼，24mm' },
        { focal: 35, src: 'manifest.json', alt: '加载不出来的图' },
        { focal: 50, src: 'figures/focal-50.jpg', alt: '伦敦眼，50mm' },
      ],
      goals: [
        { id: 'pick-50', title: '选到 50 mm', checks: [{ key: 'focal', label: '焦段（毫米）', eq: 50 }] },
        { id: 'read-50', title: '读数是 50 mm', checks: [{ key: 'label', label: '读数', eq: '50 mm' }] },
        { id: 'third', title: '停在第三档', checks: [{ key: 'index', label: '第几档（从 0 数）', eq: 2 }] },
      ],
    },
    steps: [
      // 图加载不到：占位框，焦段照常有
      { wait: 350 },
      { expect: 'focal', equals: 35 },
      { expect: 'label', equals: '35 mm' },
      { expect: 'index', equals: 1 },
      { expectCount: PLACEHOLDER, equals: 1 },
      { expectText: PLACEHOLDER, contains: '图片暂缺：加载不出来的图' },
      { expectCount: '[data-role="focal-preset"]', equals: 3 },
      { expectCount: GOALS, equals: 3 },
      { expectCount: PASSED, equals: 0 },
      { eval: RESULTS_TEXT, notContains: 'pick-50' },
      { screenshot: 'goals-missing-start' },
      { click: PRESET(50) },
      { expect: 'focal', equals: 50 },
      { expect: 'label', equals: '50 mm' },
      { expect: 'index', equals: 2 },
      { expectCount: PASSED, equals: 3 },
      { expectText: '[data-role="goal-progress"]', contains: '3 / 3' },
      { eval: RESULTS, equals: { passed: ['third'] } },
      { eval: WAIT_LOADED, equals: true },
      { expectCount: PLACEHOLDER, equals: 0 },
      { eval: SHOW_GOALS, equals: 0 },
      { screenshot: 'goals-all-lit' },
      { click: PRESET(24) },
      { expect: 'label', equals: '24 mm' },
      { expectCount: PASSED, equals: 0 },
      { eval: RESULTS, equals: { passed: ['third'] } },
      { set: { target: SLIDER, value: 2 } },
      { expect: 'focal', equals: 50 },
      { eval: CURRENT_TEXT, equals: '50 mm' },
      { expectCount: PASSED, equals: 3 },
    ],
  },
  {
    name: '空系列带任务灯：不报错，灯不亮，label 是 null',
    lessonId: '2-1-focal-length',
    config: {
      series: [],
      goals: [{ id: 'any', title: '随便选一档', checks: [{ key: 'label', label: '读数', eq: '24 mm' }] }],
    },
    steps: [
      { expect: 'total', equals: 0 },
      { expect: 'focal', equals: null },
      { expect: 'label', equals: null },
      { expect: 'index', equals: -1 },
      { expectCount: GOALS, equals: 1 },
      { expectCount: PASSED, equals: 0 },
      { expectText: '[data-goal="any"]', contains: '读数：— · 未通过' },
      { eval: 'JSON.stringify(window.__results)', equals: '{}' },
      { expectText: '.focal-sim', contains: '没有可用的焦段图片' },
    ],
  },
];

// 组件 time-slider 的额外调试场景（重做 R22，由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 覆盖：任务灯（课文 3.2 的“按描述找时刻”三个任务，一次只能亮一盏，每找到一格记一次结果）、任务灯全亮、
// 新加的 ev100 / settings 显示（图下面一行小字；没给就不显示；缺图时照常显示）、滑轨。
// 亮度和参数照 data/ev-table.js 取，参数和亮度自洽（用 src/sim/exposure.js 的 ev100OfSetting 核对过，差在三分之一挡以内）。
// 时刻是单选：课文里三个任务不会同时亮，过关靠的是第一次通过时记的结果。

const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';
const GOALS = '[data-role="goal-list"] > li';
// 滑轨。组件根节点也叫 time-slider，光写 [data-role="time-slider"] 会先匹配到根节点，所以要带上 input
const RANGE = 'input[data-role="time-slider"]';
const META = '[data-role="time-meta"]';
const META_TEXT = `root.querySelector('${META}').textContent`;
const META_HIDDEN = `root.querySelector('${META}').hidden`;
const PLACEHOLDER = '[data-role="time-placeholder"]';
const PRESET = (id) => `[data-role="time-preset"][data-id="${id}"]`;
// 截图前把图滚到视野顶上，下面的参数行和任务面板才拍得到
const SHOW_STAGE = "(() => { root.querySelector('.ts-stage').scrollIntoView({ block: 'start' }); return 0; })()";
const RESULTS = 'window.__results.debug';
const RESULTS_TEXT = 'JSON.stringify(window.__results)';

// 等当前这张图加载出来，最多等 3 秒；等不到返回 false
const WAIT_LOADED = `new Promise((resolve) => {
  const tick = (n) => {
    const img = root.querySelector('[data-role="time-image"]');
    if (img && img.complete && img.naturalWidth > 0) return resolve(true);
    if (n <= 0) return resolve(false);
    setTimeout(() => tick(n - 1), 50);
  };
  tick(60);
})`;

const STOPS = [
  { id: 'dawn', label: '清晨', time: '7:00', src: 'figures/time-dawn.jpg', alt: '清晨的城市朝霞', note: '太阳贴着地平线，光低而暖，影子很长。',
    ev100: 11, settings: { apertureLabel: 'f/4', shutterLabel: '1/125', isoLabel: '100' } },
  { id: 'overcast', label: '上午（阴天）', time: '10:00', src: 'scenes/street-overcast.jpg', alt: '阴天的街头', note: '云层均匀，光从四面来，地上没有影子。',
    ev100: 12, settings: { apertureLabel: 'f/5.6', shutterLabel: '1/125', isoLabel: '100' } },
  { id: 'noon', label: '正午', time: '12:00', src: 'scenes/street-noon.jpg', alt: '正午街头', note: '太阳最高，光硬，影子边缘清楚。',
    ev100: 15, settings: { apertureLabel: 'f/8', shutterLabel: '1/500', isoLabel: '100' } },
  { id: 'golden', label: '黄金时刻', time: '16:30', src: 'scenes/backlit-subject.jpg', alt: '日落前的逆光', note: '太阳角度低，光又暖又软，影子很长。',
    ev100: 11, settings: { apertureLabel: 'f/4', shutterLabel: '1/125', isoLabel: '100' } },
  { id: 'blue', label: '蓝调时刻', time: '17:20', src: 'figures/time-blue.jpg', alt: '蓝调时刻的雪中城堡', note: '天没黑透、路灯已亮，整幅画面偏蓝紫。',
    ev100: 8, settings: { apertureLabel: 'f/4', shutterLabel: '1/30', isoLabel: '200' } },
  { id: 'night', label: '夜晚', time: '20:00', src: 'scenes/night-street.jpg', alt: '夜晚街头', note: '只剩路灯和店灯，光弱、方向杂，颜色偏暖。',
    ev100: 4, settings: { apertureLabel: 'f/4', shutterLabel: '1/60', isoLabel: '6400' } },
];

export const samples = [
  {
    name: '任务灯：按描述找时刻——影子最长的、天没黑透灯已亮的、光最硬的',
    lessonId: '3-2-time-of-day',
    config: {
      prompt: '拖动时刻，看看光的方向、颜色和硬软怎么变',
      initial: 'overcast',
      stops: STOPS,
      goals: [
        { id: 'dawn', title: '找出影子最长、颜色最暖的一格', checks: [{ key: 'id', label: '选中的时刻', eq: 'dawn' }] },
        { id: 'blue', title: '找出天没黑透、灯已经亮的一格', checks: [{ key: 'id', label: '选中的时刻', eq: 'blue' }] },
        { id: 'noon', title: '找出光最硬、影子边缘最清楚的一格', checks: [{ key: 'id', label: '选中的时刻', eq: 'noon' }] },
      ],
    },
    steps: [
      { eval: WAIT_LOADED, equals: true },
      { expect: 'index', equals: 1 },
      { expect: 'id', equals: 'overcast' },
      { expect: 'label', equals: '上午（阴天）' },
      { expect: 'total', equals: 6 },
      { eval: META_TEXT, equals: 'EV 12 · f/5.6 · 1/125 · ISO 100' },
      { eval: META_HIDDEN, equals: false },
      { expectCount: '[data-role="goal-panel"]', equals: 1 },
      { expectCount: GOALS, equals: 3 },
      { expectCount: PASSED, equals: 0 },
      { eval: RESULTS_TEXT, notContains: 'dawn' },
      { screenshot: 'goals-start' },
      { click: PRESET('dawn') },
      { expect: 'id', equals: 'dawn' },
      { expect: 'index', equals: 0 },
      { expectCount: PASSED, equals: 1 },
      { expectText: '[data-goal="dawn"]', contains: '选中的时刻：dawn · 通过' },
      { eval: RESULTS, equals: { passed: ['dawn'] } },
      { eval: META_TEXT, equals: 'EV 11 · f/4 · 1/125 · ISO 100' },
      { eval: WAIT_LOADED, equals: true },
      { screenshot: 'goals-dawn' },
      { click: PRESET('blue') },
      { expect: 'id', equals: 'blue' },
      { expect: 'index', equals: 4 },
      // 单选：清晨那盏灯灭了，蓝调这盏亮；结果各记一次
      { expectCount: PASSED, equals: 1 },
      { expectText: '[data-goal="dawn"]', contains: '选中的时刻：blue · 未通过' },
      { eval: RESULTS, equals: { passed: ['blue'] } },
      { eval: META_TEXT, equals: 'EV 8 · f/4 · 1/30 · ISO 200' },
      { click: PRESET('noon') },
      { expect: 'id', equals: 'noon' },
      { expect: 'index', equals: 2 },
      { expectCount: PASSED, equals: 1 },
      { eval: RESULTS, equals: { passed: ['noon'] } },
      { eval: META_TEXT, equals: 'EV 15 · f/8 · 1/500 · ISO 100' },
      { eval: WAIT_LOADED, equals: true },
      { screenshot: 'goals-noon' },
      // 滑轨拖回清晨：结果不重复记
      { set: { target: RANGE, value: 0 } },
      { expect: 'id', equals: 'dawn' },
      { expectCount: PASSED, equals: 1 },
      { eval: RESULTS, equals: { passed: ['noon'] } },
      { expectText: '[data-role="time-note"]', contains: '影子很长' },
    ],
  },
  {
    name: '亮度和参数的显示：没给就不显示、只给亮度、都给、缺图时也显示；三盏灯一起亮',
    lessonId: '3-2-time-of-day',
    config: {
      stops: [
        { id: 'plain', label: '没给亮度', time: '--', src: 'figures/time-dawn.jpg', alt: '清晨', note: '这一格没有亮度和参数。' },
        { id: 'ev-only', label: '只给了亮度', time: '17:30', src: 'figures/time-blue.jpg', alt: '蓝调', ev100: 8 },
        { id: 'full', label: '亮度和参数都有', time: '12:00', src: 'scenes/street-noon.jpg', alt: '正午', ev100: 15,
          settings: { apertureLabel: 'f/8', shutterLabel: '1/500', isoLabel: '100' } },
        { id: 'missing', label: '缺图但参数齐全', time: '20:00', src: 'manifest.json', alt: '加载不到的图', ev100: 4,
          settings: { modeLabel: 'A', apertureLabel: 'f/4', shutterLabel: '1/60', isoLabel: '6400' } },
      ],
      goals: [
        { id: 'find-full', title: '选到正午那一格', checks: [{ key: 'id', label: '选中的时刻', eq: 'full' }] },
        { id: 'read-label', title: '读数是它的名字', checks: [{ key: 'label', label: '时刻名', eq: '亮度和参数都有' }] },
        { id: 'third-slot', title: '停在第三格', checks: [{ key: 'index', label: '第几格（从 0 数）', eq: 2 }] },
      ],
    },
    steps: [
      { eval: WAIT_LOADED, equals: true },
      { expect: 'id', equals: 'plain' },
      { eval: META_HIDDEN, equals: true },
      { eval: META_TEXT, equals: '' },
      { expectCount: GOALS, equals: 3 },
      { expectCount: PASSED, equals: 0 },
      { expectText: '[data-role="time-time"]', contains: '--' },
      // 只给了亮度
      { click: PRESET('ev-only') },
      { expect: 'id', equals: 'ev-only' },
      { eval: META_HIDDEN, equals: false },
      { eval: META_TEXT, equals: 'EV 8' },
      // 都给了：三盏灯一起亮
      { click: PRESET('full') },
      { expect: 'index', equals: 2 },
      { eval: META_TEXT, equals: 'EV 15 · f/8 · 1/500 · ISO 100' },
      { expectCount: PASSED, equals: 3 },
      { expectText: '[data-role="goal-progress"]', contains: '3 / 3' },
      { eval: RESULTS, equals: { passed: ['third-slot'] } },
      { eval: WAIT_LOADED, equals: true },
      { screenshot: 'meta-and-goals' },
      // 缺图：占位框，参数照常显示；settings 里多出来的键按原顺序接在后面
      { click: PRESET('missing') },
      { wait: 350 },
      { expectCount: PLACEHOLDER, equals: 1 },
      { eval: META_HIDDEN, equals: false },
      { eval: META_TEXT, equals: 'EV 4 · A · f/4 · 1/60 · ISO 6400' },
      { expectCount: PASSED, equals: 0 },
      { eval: SHOW_STAGE, equals: 0 },
      { screenshot: 'meta-missing-image' },
      // 滑轨
      { set: { target: RANGE, value: 2 } },
      { expect: 'id', equals: 'full' },
      { expect: 'label', equals: '亮度和参数都有' },
      { eval: META_TEXT, equals: 'EV 15 · f/8 · 1/500 · ISO 100' },
      { expectCount: PASSED, equals: 3 },
      { eval: RESULTS, equals: { passed: ['third-slot'] } },
    ],
  },
];

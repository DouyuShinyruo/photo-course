// 组件 histogram-lab 的额外调试场景（重做期间由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 重做 R22：曝光滑轨的输入合帧（input 事件只记下有变化，下一个动画帧画一次），getState 加 renders（画面重画了几次）。
// 合成场景（synth）下亮度挡数 = 曝光补偿的三分之一挡步数 ÷ 3，这里的预期值都在无头浏览器里实测过。

const SLIDER = '[data-role="ec-slider"]';
const PLUS = '[data-role="ec-plus"]';
const MINUS = '[data-role="ec-minus"]';
const TOGGLE = '[data-role="highlight-toggle"]';
const LABEL = '[data-role="ec-value"]';
const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';
const RESULTS = 'JSON.stringify(window.__results)';

// 一次性往滑轨上打一串 input 事件（值按顺序一个一个设），返回滑杆最后的值
const burst = (values) =>
  `(() => { const s = root.querySelector('${SLIDER}');` +
  ` for (const v of ${JSON.stringify(values)}) { s.value = String(v); s.dispatchEvent(new Event('input', { bubbles: true })); }` +
  ` return Number(s.value); })()`;
const UP10 = burst([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
const DOWN10 = burst([9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
// 记下当前的重画次数，写成 window.__r
const MARK = 'window.__r = window.__widget.getState().renders';
const SINCE = 'window.__widget.getState().renders - window.__r';

export const samples = [
  {
    name: '任务灯：曝光补偿加一挡以上，并且调过曝光',
    lessonId: '1-8-histogram',
    config: {
      sceneId: 'synth',
      initialEcSteps: 0,
      goals: [
        {
          id: 'plus-one',
          title: '曝光补偿至少加一挡',
          hint: '把滑轨往“+”推。',
          checks: [{ key: 'ecSteps', label: '曝光补偿', min: 3 }],
        },
        {
          id: 'adjusted',
          title: '调过曝光：场景加载以后画面重画过',
          checks: [
            { key: 'sceneId', label: '场景', eq: 'synth' },
            { key: 'renders', label: '重画次数', min: 2 },
          ],
        },
      ],
    },
    steps: [
      { wait: 250 },
      { expectCount: '[data-role="goal-panel"]', equals: 1 },
      { expectCount: '[data-role="goal-list"] > li', equals: 2 },
      { expect: 'ecSteps', equals: 0 },
      // 场景加载后只画了第一次：还不算“调过”
      { expect: 'renders', equals: 1 },
      { expectCount: PASSED, equals: 0 },
      { expectCount: '[data-role="goal-list"] > li[data-goal="adjusted"][data-passed="false"]', equals: 1 },
      { eval: RESULTS, notContains: 'plus-one' },
      { screenshot: 'histogram-goals-start' },
      // 按钮点两下：只加了 2 格（不到一挡），第一个任务还不通过；画面重画过两次，第二个亮了
      { click: PLUS },
      { click: PLUS },
      { expect: 'ecSteps', equals: 2 },
      { expect: 'renders', equals: 3 },
      { expectCount: PASSED, equals: 1 },
      { expectCount: '[data-role="goal-list"] > li[data-goal="plus-one"][data-passed="false"]', equals: 1 },
      { expectCount: '[data-role="goal-list"] > li[data-goal="adjusted"][data-passed="true"]', equals: 1 },
      { eval: RESULTS, contains: 'adjusted' },
      { eval: RESULTS, notContains: 'plus-one' },
      // 滑轨推到 4 格（+1.3 挡）：第一个也亮了。读状态会先把排队的那一帧画掉
      { set: { target: SLIDER, value: 4 } },
      { expect: 'ecSteps', equals: 4 },
      { expect: 'renders', equals: 4 },
      { expect: 'frame.brightnessStops', gte: 1.32, lte: 1.35 },
      { expectText: LABEL, contains: '+1.3 挡' },
      { expectCount: PASSED, equals: 2 },
      { expectCount: '[data-role="goal-list"] [data-check="ecSteps"][data-passed="true"]', equals: 1 },
      { eval: RESULTS, contains: 'plus-one' },
      { screenshot: 'histogram-goals-done' },
      // 退回 0：第一个任务灭，第二个还亮着（画过的次数不会少）；成绩已经记下了
      { set: { target: SLIDER, value: 0 } },
      { expect: 'ecSteps', equals: 0 },
      { expectCount: PASSED, equals: 1 },
      { expectCount: '[data-role="goal-list"] > li[data-goal="adjusted"][data-passed="true"]', equals: 1 },
      { eval: RESULTS, contains: 'plus-one' },
    ],
  },
  {
    name: '滑轨合帧：连打 10 次 input，一个动画帧只画一次',
    lessonId: '1-8-histogram',
    config: { sceneId: 'synth', initialEcSteps: 0 },
    steps: [
      // 没给 goals：没有任务面板
      { expectCount: '[data-role="goal-panel"]', equals: 0 },
      { wait: 250 },
      { expect: 'sceneId', equals: 'synth' },
      { expect: 'ecSteps', equals: 0 },
      { expect: 'renders', equals: 1 },
      { expect: 'frame.brightnessStops', gte: -0.01, lte: 0.01 },
      // 一次性派发 10 个 input 事件
      { eval: MARK, equals: 1 },
      { eval: UP10, equals: 10 },
      { wait: 100 },
      // 10 次输入只画了 1 次（要求是不超过 3 次）
      { eval: SINCE, equals: 1 },
      { eval: SINCE, lte: 3 },
      { expect: 'renders', equals: 2 },
      { expect: 'ecSteps', equals: 10 },
      { expect: 'frame.brightnessStops', gte: 3.32, lte: 3.34 },
      { expectText: LABEL, contains: '+3.3 挡' },
      { expectText: '[data-role="stats-text"]', contains: '高光裁切' },
      { screenshot: 'histogram-burst-up' },
      // 再连打 10 次退回 0：也只画 1 次
      { eval: MARK, equals: 2 },
      { eval: DOWN10, equals: 0 },
      { wait: 100 },
      { eval: SINCE, lte: 3 },
      { expect: 'renders', equals: 3 },
      { expect: 'ecSteps', equals: 0 },
      { expect: 'frame.brightnessStops', gte: -0.01, lte: 0.01 },
      // 单独一次输入：读状态时先把等着的那一帧画掉，不用等
      { set: { target: SLIDER, value: 3 } },
      { expect: 'ecSteps', equals: 3 },
      { expect: 'renders', equals: 4 },
      { expect: 'frame.brightnessStops', gte: 0.99, lte: 1.01 },
      { expectText: LABEL, contains: '+1 挡' },
      // 排队的那一帧已经作废，不会再画第二遍
      { wait: 100 },
      { expect: 'renders', equals: 4 },
      // 值没变的输入不算变化，不重画
      { set: { target: SLIDER, value: 3 } },
      { wait: 100 },
      { expect: 'renders', equals: 4 },
      // 按钮点一下画一下，当场就画
      { click: PLUS },
      { click: PLUS },
      { click: PLUS },
      { expect: 'ecSteps', equals: 6 },
      { expect: 'renders', equals: 7 },
      { expect: 'frame.brightnessStops', gte: 1.99, lte: 2.01 },
      { expectText: LABEL, contains: '+2 挡' },
      // 推到头再按：值不变，不重画
      { set: { target: SLIDER, value: 15 } },
      { expect: 'renders', equals: 8 },
      { click: PLUS },
      { expect: 'ecSteps', equals: 15 },
      { expect: 'renders', equals: 8 },
      { expectText: LABEL, contains: '+5 挡' },
      { click: MINUS },
      { expect: 'ecSteps', equals: 14 },
      { expect: 'renders', equals: 9 },
      // 高光警告闪烁只是换两张现成的图，不算重画
      { click: TOGGLE },
      { expectCount: TOGGLE + '[data-on="true"]', equals: 1 },
      { wait: 550 },
      { expect: 'renders', equals: 9 },
      { screenshot: 'histogram-burst-highlight' },
      { click: TOGGLE },
      { expect: 'renders', equals: 9 },
    ],
  },
  {
    name: '空配置：场景和曝光补偿都取默认值',
    lessonId: '1-8-histogram',
    config: {},
    steps: [
      { wait: 250 },
      { expect: 'sceneId', equals: 'synth' },
      { expect: 'ecSteps', equals: 0 },
      { expect: 'renders', equals: 1 },
      { expect: 'stats.clippedHigh', lte: 0.05 },
      { expectText: LABEL, contains: '曝光补偿 0 挡' },
      // 错误那一行一直在页面里，只是藏着
      { eval: "root.querySelector('[data-role=\"error\"]').hidden", equals: true },
      { screenshot: 'histogram-empty-config' },
    ],
  },
];

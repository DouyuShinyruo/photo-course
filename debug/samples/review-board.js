// 组件 review-board 的额外调试场景（重做期间由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 预期值是照 data/lessons 里现在的课文实跑出来的（2026-12-27）：
//   阶段 1 有 10 课，其中 8 课带作业（1.1、1.10 没有作业段）；阶段 2 有 6 课，都带作业。
//   课文数据改了（比如给某一课加了作业或去掉作业）要同步改这里写死的数。
// 打分的钩子：[data-role="rb-rate"][data-lesson="课文 id"][data-score="1 到 5"]；评语：[data-role="rb-note"][data-lesson="课文 id"]。

// 读草稿里的某一项。草稿键是 `<课文 id>/review-board`，这里都是挂在 1.10 上的那一份
const DRAFT = 'JSON.parse(localStorage.getItem("photo-course.drafts.v1"))["1-10-review/review-board"]';

// 往评语框里派发一次 input（不打字、不离开输入框）：用来验证“停笔 300 毫秒才存”和“卸载时把没存的存下来”
const inputNote = (lesson, text) =>
  `(() => { const n = root.querySelector('[data-role="rb-note"][data-lesson="${lesson}"]'); n.value = ${JSON.stringify(text)}; n.dispatchEvent(new Event("input", { bubbles: true })); return window.__widget.getState().notes; })()`;

const rate = (lesson, score) => `[data-role="rb-rate"][data-lesson="${lesson}"][data-score="${score}"]`;
const note = (lesson) => `[data-role="rb-note"][data-lesson="${lesson}"]`;
const PROGRESS_1 = '[data-role="rb-progress"][data-stage="1"]';

export const samples = [
  {
    name: '阶段 1：评三项、写一句，再把剩下的评完（带任务灯）',
    config: {
      stages: [1],
      goals: [
        { id: 'rate-three', title: '先评三次作业', hint: '每一项点一个分数就行', checks: [{ key: 'rated', label: '已评的作业', min: 3 }] },
        {
          id: 'rate-all',
          title: '阶段 1 全部评过，至少一次写了现在会怎么改',
          hint: '还差哪几项看进度条',
          checks: [
            { key: 'done', label: '全部评过', eq: true },
            { key: 'notes', label: '写了评语的作业', min: 1 },
          ],
        },
      ],
    },
    lessonId: '1-10-review',
    steps: [
      // 刚挂载：一项都没评
      { expect: 'total', equals: 8 },
      { expect: 'rated', equals: 0 },
      { expect: 'notes', equals: 0 },
      { expect: 'done', equals: false },
      { expect: 'byStage', equals: { 1: { total: 8, rated: 0 } } },
      { expectCount: '[data-role="rb-stage"]', equals: 1 },
      { expectCount: '[data-role="rb-progress"]', equals: 1 },
      { expectCount: '[data-role="rb-item"]', equals: 8 },
      { expectCount: '[data-role="rb-rate"]', equals: 40 },
      { expectCount: '[data-role="rb-note"]', equals: 8 },
      { expectCount: '[data-role="rb-item"][data-rated="true"]', equals: 0 },
      { expectCount: '[data-role="rb-rate"][data-on="true"]', equals: 0 },
      { expectText: PROGRESS_1, contains: '已评 0 / 共 8' },
      { expectText: '.rb-stage-title', contains: '阶段 1' },
      // 列的是这一阶段有作业的课，按课次排；标题和作业目标都在
      {
        eval: "[...root.querySelectorAll('[data-role=\"rb-item\"]')].map((n) => n.dataset.lesson)",
        equals: ['1-2-aperture', '1-3-shutter', '1-4-iso', '1-5-equivalence', '1-6-modes', '1-7-metering', '1-8-histogram', '1-9-manual-auto-iso'],
      },
      { expectText: '[data-role="rb-item"][data-lesson="1-2-aperture"]', contains: '光圈：进光的第二扇门' },
      { expectText: '[data-role="rb-item"][data-lesson="1-2-aperture"]', contains: '同一主体拍两张：f/4 和 f/16' },
      { expectCount: '[data-role="rb-item"][data-lesson="1-1-exposure"]', equals: 0 },
      { expectCount: '[data-role="rb-item"][data-lesson="1-10-review"]', equals: 0 },
      // 默认的按钮文字和提示语
      { eval: "[...root.querySelectorAll('[data-role=\"rb-rate\"][data-lesson=\"1-2-aperture\"]')].map((n) => n.textContent)", equals: ['不行', '将就', '可以', '满意', '自豪'] },
      { eval: "[...root.querySelectorAll('[data-role=\"rb-rate\"][data-lesson=\"1-2-aperture\"]')].map((n) => n.dataset.score)", equals: ['1', '2', '3', '4', '5'] },
      { eval: `root.querySelector('${note('1-2-aperture')}').placeholder`, equals: '现在会怎么改' },

      // 评三项
      { click: rate('1-2-aperture', 4) },
      { expect: 'rated', equals: 1 },
      { expect: 'done', equals: false },
      { click: rate('1-3-shutter', 5) },
      { click: rate('1-4-iso', 3) },
      { expect: 'rated', equals: 3 },
      { expect: 'notes', equals: 0 },
      { expect: 'done', equals: false },
      { expect: 'byStage', equals: { 1: { total: 8, rated: 3 } } },
      { expectCount: '[data-role="rb-item"][data-rated="true"]', equals: 3 },
      { expectCount: '[data-role="rb-rate"][data-on="true"]', equals: 3 },
      { expectText: PROGRESS_1, contains: '已评 3 / 共 8' },
      { eval: `root.querySelector('${rate('1-2-aperture', 4)}').getAttribute('aria-pressed')`, equals: 'true' },
      { eval: `root.querySelector('${rate('1-2-aperture', 4)}').dataset.on`, equals: 'true' },
      { eval: `root.querySelector('${rate('1-2-aperture', 3)}').getAttribute('aria-pressed')`, equals: 'false' },
      { eval: `root.querySelector('${rate('1-2-aperture', 3)}').dataset.on`, equals: 'false' },
      // 打分立刻进草稿
      { eval: `${DRAFT}["1-2-aperture"].score`, equals: 4 },
      { eval: `${DRAFT}["1-4-iso"].score`, equals: 3 },
      // 第一个任务（评三次）这时候亮了，第二个还没有
      { expectCount: '[data-role="goal-list"] > li[data-goal="rate-three"][data-passed="true"]', equals: 1 },
      { expectCount: '[data-role="goal-list"] > li[data-goal="rate-all"][data-passed="true"]', equals: 0 },
      { eval: 'window.__results.debug.passed', equals: ['rate-three'] },

      // 在一项里写一句
      { type: { target: note('1-3-shutter'), text: '先对焦，再等红绿灯变灯' } },
      { expect: 'notes', equals: 1 },
      { expect: 'rated', equals: 3 },
      { expectCount: '[data-role="rb-item"][data-rated="true"]', equals: 3 },
      { expectText: PROGRESS_1, contains: '已评 3 / 共 8' },
      { screenshot: 'stage-1' },

      // 同一项改分：已评数不变，草稿跟着改
      { click: rate('1-2-aperture', 2) },
      { expect: 'rated', equals: 3 },
      { eval: "[...root.querySelectorAll('[data-role=\"rb-rate\"][data-lesson=\"1-2-aperture\"][data-on=\"true\"]')].map((n) => n.dataset.score)", equals: ['2'] },
      { eval: `${DRAFT}["1-2-aperture"].score`, equals: 2 },

      // 剩下的五项都评过：第二个任务也亮
      { click: rate('1-5-equivalence', 4) },
      { click: rate('1-6-modes', 3) },
      { click: rate('1-7-metering', 2) },
      { click: rate('1-8-histogram', 1) },
      { click: rate('1-9-manual-auto-iso', 5) },
      { wait: 400 },
      { expect: 'rated', equals: 8 },
      { expect: 'notes', equals: 1 },
      { expect: 'done', equals: true },
      { expect: 'byStage', equals: { 1: { total: 8, rated: 8 } } },
      { expectText: PROGRESS_1, contains: '已评 8 / 共 8' },
      { expectCount: '[data-role="rb-item"][data-rated="true"]', equals: 8 },
      { expectCount: '[data-role="rb-rate"][data-on="true"]', equals: 8 },
      { expectCount: '[data-role="goal-list"] > li[data-passed="true"]', equals: 2 },
      { eval: 'window.__results.debug.passed', equals: ['rate-all'] },
      { eval: `${DRAFT}["1-3-shutter"].note`, equals: '先对焦，再等红绿灯变灯' },
      { screenshot: 'stage-1-done' },
    ],
  },
  {
    name: '草稿：打分加评语，重新挂载还在',
    config: { stages: [1] },
    lessonId: '1-10-review',
    steps: [
      { click: rate('1-2-aperture', 4) },
      { type: { target: note('1-2-aperture'), text: '背景再退远两米' } },
      { expect: 'rated', equals: 1 },
      { expect: 'notes', equals: 1 },
      // 停笔 300 毫秒才存：只派发 input、不离开输入框，等一会儿再读草稿
      { eval: inputNote('1-4-iso', '三张都从 RAW 开始'), equals: 2 },
      { wait: 400 },
      { eval: `${DRAFT}["1-4-iso"].note`, equals: '三张都从 RAW 开始' },
      // 只写了评语、没打分：score 是 null，这一项不算已评
      { eval: `${DRAFT}["1-4-iso"].score`, equals: null },
      { expectCount: '[data-role="rb-item"][data-lesson="1-4-iso"][data-rated="true"]', equals: 0 },
      { eval: `${DRAFT}["1-2-aperture"].score`, equals: 4 },
      { eval: `${DRAFT}["1-2-aperture"].note`, equals: '背景再退远两米' },
      { eval: `Object.keys(${DRAFT})`, equals: ['1-2-aperture', '1-4-iso'] },
      { expect: 'notes', equals: 2 },
      { expect: 'rated', equals: 1 },

      // 刚写完（还不到 300 毫秒）就切走：卸载时先把这句存下来
      { eval: inputNote('1-6-modes', '先定快门，再看光圈'), equals: 3 },
      { remount: true },
      { expect: 'rated', equals: 1 },
      { expect: 'notes', equals: 3 },
      { expectCount: '[data-role="rb-item"][data-rated="true"]', equals: 1 },
      { expectCount: '[data-role="rb-item"][data-lesson="1-2-aperture"][data-rated="true"]', equals: 1 },
      { eval: `root.querySelector('${note('1-2-aperture')}').value`, equals: '背景再退远两米' },
      { eval: `root.querySelector('${note('1-4-iso')}').value`, equals: '三张都从 RAW 开始' },
      { eval: `root.querySelector('${note('1-6-modes')}').value`, equals: '先定快门，再看光圈' },
      { eval: `root.querySelector('${rate('1-2-aperture', 4)}').dataset.on`, equals: 'true' },
      { eval: `root.querySelector('${rate('1-2-aperture', 4)}').getAttribute('aria-pressed')`, equals: 'true' },
      { expectText: PROGRESS_1, contains: '已评 1 / 共 8' },

      // 把一条评语删干净：评语数跟着少，分数不受影响
      { type: { target: note('1-2-aperture'), text: '', clear: true } },
      { expect: 'notes', equals: 2 },
      { expect: 'rated', equals: 1 },
      { eval: `${DRAFT}["1-2-aperture"]`, equals: { score: 4, note: '' } },
      { screenshot: 'draft-restored' },
    ],
  },
  {
    name: '只看阶段 2：只有一块',
    config: { stages: [2] },
    lessonId: '2-6-stability',
    steps: [
      { expectCount: '[data-role="rb-stage"]', equals: 1 },
      { eval: "root.querySelector('[data-role=\"rb-stage\"]').dataset.stage", equals: '2' },
      { expectCount: '[data-role="rb-progress"]', equals: 1 },
      { expectCount: '[data-role="rb-empty"]', equals: 0 },
      {
        eval: "[...root.querySelectorAll('[data-role=\"rb-item\"]')].map((n) => n.dataset.lesson)",
        equals: ['2-1-focal-length', '2-2-dof', '2-3-autofocus', '2-4-macro', '2-5-lens-character', '2-6-stability'],
      },
      { expect: 'total', equals: 6 },
      { expect: 'done', equals: false },
      { expect: 'byStage', equals: { 2: { total: 6, rated: 0 } } },
      { expectText: '[data-role="rb-progress"][data-stage="2"]', contains: '已评 0 / 共 6' },
      { click: rate('2-4-macro', 3) },
      { expect: 'rated', equals: 1 },
      { expect: 'byStage', equals: { 2: { total: 6, rated: 1 } } },
      { expectText: '[data-role="rb-progress"][data-stage="2"]', contains: '已评 1 / 共 6' },
      { screenshot: 'stage-2' },
    ],
  },
  {
    name: '空范围：阶段 9 一项都没有，带任务灯也不报错',
    config: {
      stages: [9],
      goals: [{ id: 'all', title: '全部评过', checks: [{ key: 'done', label: '全部评过', eq: true }] }],
    },
    lessonId: '1-10-review',
    steps: [
      { expect: 'total', equals: 0 },
      { expect: 'rated', equals: 0 },
      { expect: 'notes', equals: 0 },
      { expect: 'done', equals: false },
      { expect: 'byStage', equals: {} },
      { expectText: '[data-role="rb-empty"]', contains: '这个范围里还没有带作业的课' },
      { expectCount: '[data-role="rb-stage"]', equals: 0 },
      { expectCount: '[data-role="rb-item"]', equals: 0 },
      { expectCount: '[data-role="rb-rate"]', equals: 0 },
      { expectCount: '[data-role="rb-note"]', equals: 0 },
      // 任务面板照常画出来，但一项都没有不算完成：没有任务通过，也不上报
      { expectCount: '[data-role="goal-list"] > li', equals: 1 },
      { expectCount: '[data-role="goal-list"] > li[data-passed="true"]', equals: 0 },
      { eval: 'Object.keys(window.__results)', equals: [] },
      { screenshot: 'empty' },
    ],
  },
  {
    name: '全部阶段，自定义按钮文字和提示语',
    config: {
      labels: ['重拍', '勉强', '还行', '不错', '拿得出手'],
      notePlaceholder: '重拍的话先改哪一处',
    },
    lessonId: '6-5-review',
    steps: [
      // 省略 stages 是全部阶段：七个阶段各一块，从阶段 0 到阶段 6
      { expectCount: '[data-role="rb-stage"]', equals: 7 },
      { eval: "[...root.querySelectorAll('[data-role=\"rb-stage\"]')].map((n) => Number(n.dataset.stage))", equals: [0, 1, 2, 3, 4, 5, 6] },
      // 页面上的项数、每块的项数，和状态里的 total、byStage 对得上
      { eval: "root.querySelectorAll('[data-role=\"rb-item\"]').length === window.__widget.getState().total", equals: true },
      {
        eval:
          "[...root.querySelectorAll('[data-role=\"rb-stage\"]')].every((n) => n.querySelectorAll('[data-role=\"rb-item\"]').length === window.__widget.getState().byStage[n.dataset.stage].total)",
        equals: true,
      },
      { eval: 'Object.keys(window.__widget.getState().byStage)', equals: ['0', '1', '2', '3', '4', '5', '6'] },
      { eval: 'window.__widget.getState().done', equals: false },
      // 每一块一条进度
      { expectCount: '[data-role="rb-progress"]', equals: 7 },
      { expectText: '[data-role="rb-progress"][data-stage="0"]', contains: '已评 0 / 共 4' },
      { expectText: '[data-role="rb-progress"][data-stage="6"]', contains: '已评 0 / 共 5' },
      // 按钮文字和提示语换成了 config 里的
      { eval: "[...root.querySelectorAll('[data-role=\"rb-rate\"][data-lesson=\"6-2-contact-sheet\"]')].map((n) => n.textContent)", equals: ['重拍', '勉强', '还行', '不错', '拿得出手'] },
      { eval: `root.querySelector('${note('6-2-contact-sheet')}').placeholder`, equals: '重拍的话先改哪一处' },
      { eval: `root.querySelector('${note('6-2-contact-sheet')}').getAttribute('aria-label')`, equals: '重拍的话先改哪一处' },
      // 两个阶段各评一项：进度各算各的
      { click: rate('0-4-files', 1) },
      { click: rate('6-4-statement-export', 5) },
      { expect: 'rated', equals: 2 },
      { expect: 'done', equals: false },
      { expectText: '[data-role="rb-progress"][data-stage="0"]', contains: '已评 1 / 共 4' },
      { expectText: '[data-role="rb-progress"][data-stage="1"]', contains: '已评 0 / 共 8' },
      { expectText: '[data-role="rb-progress"][data-stage="6"]', contains: '已评 1 / 共 5' },
      { eval: `root.querySelector('${rate('0-4-files', 1)}').dataset.on`, equals: 'true' },
      { eval: `root.querySelector('${rate('6-4-statement-export', 4)}').dataset.on`, equals: 'false' },
      { screenshot: 'all-stages' },
    ],
  },
];

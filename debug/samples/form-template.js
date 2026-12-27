// 组件 form-template 的额外调试场景（重做期间由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 草稿都在 localStorage 的 photo-course.drafts.v1 里：键是 draftKey（省略时是 `<课文 id>/<组件 id>`），
// 值是 { values: { 栏目 id: 文字 } }。草稿要在挂载以前就写好，所以用到草稿的场景都先 eval 写、再 remount。
// 文字都是测试数据，不是课文。预期值都是实跑出来的。

const DRAFTS = 'photo-course.drafts.v1';
const LESSON_61 = '6-1-proposal';
const LESSON_64 = '6-4-statement-export';
const PROPOSAL_KEY = '6-1-proposal/proposal';

const FIELD = (id) => `[data-role="form-field"][data-field="${id}"]`;
const SAVE = '[data-role="form-save"]';
const COPY_STATUS = '[data-role="form-copy-status"]';
const COPY_TEXT = '[data-role="form-copy-text"]';
const RELATED = '[data-role="form-related"]';
const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';

/** 读一份草稿。 */
const getDraft = (key) => `JSON.parse(localStorage.getItem('${DRAFTS}') || '{}')[${JSON.stringify(key)}]`;
/** 存储的原始内容（没写过草稿时是 null）。 */
const raw = () => `localStorage.getItem('${DRAFTS}')`;
/** 只派发一次 input（不打完字、不离开输入框），返回此刻的 saved：用来验证“停笔 300 毫秒才存”。 */
const typeQuiet = (field, text) =>
  `(() => { const n = root.querySelector('${FIELD(field)}'); n.value = ${JSON.stringify(text)}; n.dispatchEvent(new Event('input', { bubbles: true })); return window.__widget.getState().saved; })()`;

const WHY = '我想记录冬天苏州河边清晨还安静着的那一个小时';
const WHAT = '河上的桥和晨练的人';
const HOW = '低对比的灰蓝色调';

const FORM_3 = {
  title: '一页提案',
  prompt: '每栏写一两句。',
  fields: [
    { id: 'why', label: '为什么拍', placeholder: '我想记录……', multiline: true },
    { id: 'what', label: '拍什么', placeholder: '具体的场景、人物、时间' },
    { id: 'how', label: '拍成什么样', placeholder: '光线、色调、情绪' },
  ],
  example: {
    why: WHY,
    what: '河上的桥、晨雾里锻炼的人和路面的反光',
    how: '安静的、低对比的灰蓝色调，慢一点',
  },
  minChars: 20,
};

// 提案草稿：第一栏比 40 个字长，最后一栏空着
const LONG = `${Array.from('我想记录冬天苏州河边清晨还安静着的那一个小时，桥上已经有人慢跑、打太极、遛狗，河面把灰蓝色的天光拉得很长').slice(0, 40).join('')}尾巴甲乙丙`;
const PROPOSAL = { values: { why: LONG, what: '苏州河从长寿路桥到外白渡桥，清晨 6–8 点', how: '低对比的灰蓝色调，慢一点', plan: '' } };
const SUMMARY_40 = Array.from(LONG).slice(0, 40).join('');

// 180 字的陈述（标点也算字，所以从一段长文字里截）
const STATEMENT_180 = Array.from(
  '这个冬天，我每周有两天清晨六点走到苏州河边，从长寿路桥一直走到外白渡桥。天还没大亮，桥上已经有人慢跑、打太极、遛狗，河面把灰蓝色的天光拉得很长。我想记录的不是地标，而是城市醒来之前那些安静却持续发生的生活。整组照片保持低对比的灰蓝色调，用中远景让人物小一点，把桥、雾和水面留给呼吸。拍得久了，我发现最先到桥上的永远是同一批人：扫桥面的环卫工、支起早点摊的夫妻、把鸟笼挂在栏杆上的老人。',
).slice(0, 180).join('');

// 6.1 的示例提案：四栏合计 270 个字（任务要求不少于 240）
const EXAMPLE_4 = {
  why: '我想弄清楚冬天清晨六点的苏州河边都有谁在活动，他们各自的节奏是怎样的，这个城市醒来之前的样子和我记忆里有什么不一样，为什么我一直没有停下来看过。',
  what: '苏州河从长寿路桥到外白渡桥这一段，清晨六点到八点，桥上慢跑的人、打太极的老人、遛狗的住户、扫桥面的环卫工，雨天和晴天各去两次，一共出门四次。',
  how: '低对比的灰蓝色调，横画幅为主，人物在画面里小一点，把桥、雾和水面留出足够的空间，全部用三十五毫米和八十五毫米两个焦段拍摄，不裁切。',
  plan: '两周之内出门四次，每次早上五点半到七点半，两个小时，当天回来导出并写三行笔记，第一个周末回看一次，决定最后一周补拍哪几个场景。',
};
// 任务灯场景里用来替换“时间安排”一栏的文字（46 个字：换上去以后总字数 253，第一个任务还亮着）
const PLAN_EDIT = '两周之内出门四次，每次早上两个小时，当天回来导出并写三行笔记，第一个周末回看一次再决定补拍。';

export const samples = [
  {
    name: '草稿：停笔 300 毫秒才存，切课回来还在，卸载时把没存的写下去（默认草稿键）',
    lessonId: LESSON_61,
    widgetId: 'proposal-form',
    config: FORM_3,
    steps: [
      // 刚挂载：什么都没写，没有东西要存，也没有写过草稿
      { expect: 'saved', equals: true },
      { expect: 'copied', equals: false },
      { eval: `root.querySelector('${SAVE}').textContent`, equals: '' },
      { eval: raw(), equals: null },
      // 打了字、还没离开输入框：改动在等 300 毫秒
      { eval: typeQuiet('why', WHY), equals: false },
      { expect: 'saved', equals: false },
      { expect: 'copied', equals: false },
      { eval: `root.querySelector('${SAVE}').textContent`, equals: '正在存草稿…' },
      { eval: raw(), equals: null },
      { expect: 'filled', equals: 1 },
      { expect: 'chars', equals: 22 },
      { wait: 400 },
      { expect: 'saved', equals: true },
      { eval: `root.querySelector('${SAVE}').textContent`, equals: '已存草稿。' },
      // 键是 `<课文 id>/<组件 id>`，值的形状是 { values }
      { eval: getDraft('6-1-proposal/proposal-form'), equals: { values: { why: WHY, what: '', how: '' } } },
      { screenshot: 'draft-saved' },
      // type 步骤最后会派发 change（相当于离开输入框）：不用等，立刻写
      { type: { target: FIELD('what'), text: WHAT } },
      { expect: 'saved', equals: true },
      { expect: 'filled', equals: 2 },
      { expect: 'chars', equals: 31 },
      { eval: getDraft('6-1-proposal/proposal-form'), equals: { values: { why: WHY, what: WHAT, how: '' } } },
      // 卸掉再装上：输入框里和状态里都是刚才的字
      { remount: true },
      { expect: 'values.why', equals: WHY },
      { expect: 'values.what', equals: WHAT },
      { expect: 'filled', equals: 2 },
      { expect: 'chars', equals: 31 },
      { expect: 'saved', equals: true },
      { expect: 'copied', equals: false },
      { eval: `root.querySelector('${FIELD('why')}').value`, equals: WHY },
      { expectText: '[data-role="form-count"]', contains: '已填 2 / 3 项' },
      // 停笔不到 300 毫秒就切课：卸载时把没存的写下去
      { eval: typeQuiet('how', HOW), equals: false },
      { remount: true },
      { expect: 'values.how', equals: HOW },
      { expect: 'filled', equals: 3 },
      { expect: 'chars', equals: 39 },
      { expect: 'ok', equals: true },
      { expectText: '[data-role="form-status"]', contains: '可以了' },
      { eval: getDraft('6-1-proposal/proposal-form'), equals: { values: { why: WHY, what: WHAT, how: HOW } } },
      // 清空点了立刻写：存的是每一栏都空的草稿，回来也不会冒出旧字
      { click: '[data-role="form-clear"]' },
      { expect: 'saved', equals: true },
      { expect: 'filled', equals: 0 },
      { eval: getDraft('6-1-proposal/proposal-form'), equals: { values: { why: '', what: '', how: '' } } },
      { remount: true },
      { expect: 'filled', equals: 0 },
      { expect: 'values.why', equals: '' },
    ],
  },
  {
    name: '复制文字：剪贴板换成假的；空栏写“（还没写）”；改了字 copied 回到 false',
    lessonId: LESSON_61,
    widgetId: 'proposal-form',
    config: {
      title: '一页提案',
      fields: [
        { id: 'why', label: '为什么拍', multiline: true },
        { id: 'what', label: '拍什么' },
      ],
      example: { why: WHY, what: '河上的桥、晨雾里锻炼的人和路面的反光' },
      minChars: 20,
    },
    steps: [
      { clipboard: 'stub' },
      // “填入示例”点了立刻写草稿
      { click: '[data-role="form-example"]' },
      { expect: 'saved', equals: true },
      { expect: 'copied', equals: false },
      { eval: getDraft('6-1-proposal/proposal-form'), equals: { values: { why: WHY, what: '河上的桥、晨雾里锻炼的人和路面的反光' } } },
      { eval: `root.querySelector('${COPY_STATUS}').textContent`, equals: '' },
      { click: '[data-role="form-copy"]' },
      { expect: 'copied', equals: true },
      // 一栏一行，“栏名：内容”
      { eval: 'window.__copiedText', equals: `为什么拍：${WHY}\n拍什么：河上的桥、晨雾里锻炼的人和路面的反光` },
      { eval: 'window.__copiedText', contains: '为什么拍：' },
      { eval: 'window.__copiedText', contains: '拍什么：' },
      { expectText: COPY_STATUS, contains: '已复制' },
      { eval: `root.querySelector('${COPY_STATUS}').dataset.ok`, equals: 'true' },
      // 复制成了：不摆手动复制的框
      { eval: `root.querySelector('${COPY_TEXT}').hidden`, equals: true },
      { eval: `root.querySelector('${COPY_TEXT}').value`, equals: '' },
      { screenshot: 'copied' },
      // 之后再改动文字：copied 回到 false，提示也清掉
      { type: { target: FIELD('why'), text: '改了一句', clear: true } },
      { expect: 'copied', equals: false },
      { eval: `root.querySelector('${COPY_STATUS}').textContent`, equals: '' },
      { eval: `root.querySelector('${COPY_STATUS}').dataset.ok`, equals: 'false' },
      // 全部空着时复制：空栏写“（还没写）”
      { click: '[data-role="form-clear"]' },
      { click: '[data-role="form-copy"]' },
      { expect: 'copied', equals: true },
      { eval: 'window.__copiedText', equals: '为什么拍：（还没写）\n拍什么：（还没写）' },
      // 复制以后只是卸载再装上：copied 不存草稿，回来是 false
      { remount: true },
      { expect: 'copied', equals: false },
      { eval: `root.querySelector('${COPY_STATUS}').textContent`, equals: '' },
    ],
  },
  {
    name: '复制不成：Clipboard API 和老办法都不行时提示手动复制，状态记成没复制成',
    lessonId: LESSON_61,
    widgetId: 'proposal-form',
    config: {
      fields: [{ id: 'why', label: '为什么拍' }],
      example: { why: WHY },
      minChars: 20,
    },
    steps: [
      { click: '[data-role="form-example"]' },
      // 剪贴板拒绝写入，execCommand 也返回 false：两条路都走不通
      {
        eval:
          "(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('不许写'); } } }); document.execCommand = () => false; return true; })()",
        equals: true,
      },
      { click: '[data-role="form-copy"]' },
      { wait: 100 },
      { expect: 'copied', equals: false },
      { expectText: COPY_STATUS, contains: '请手动全选复制' },
      { eval: `root.querySelector('${COPY_STATUS}').dataset.ok`, equals: 'false' },
      // 文字摆在一个只读的框里，已经全选好
      { eval: `root.querySelector('${COPY_TEXT}').hidden`, equals: false },
      { eval: `root.querySelector('${COPY_TEXT}').value`, equals: `为什么拍：${WHY}` },
      { eval: `root.querySelector('${COPY_TEXT}').readOnly`, equals: true },
      { eval: `root.querySelector('${COPY_TEXT}').selectionEnd`, equals: Array.from(`为什么拍：${WHY}`).length },
      { expectCount: '.ft-copy-tmp', equals: 0 },
      { screenshot: 'copy-failed' },
    ],
  },
  {
    name: '带 related：表单上方只读显示另一份草稿每一栏的前 40 个字',
    lessonId: LESSON_64,
    widgetId: 'statement-form',
    config: {
      title: '陈述草稿',
      draftKey: '6-4-statement-export/statement',
      fields: [{ id: 'statement', label: '陈述', multiline: true, rows: 4 }],
      minChars: 150,
      maxChars: 250,
      related: {
        key: PROPOSAL_KEY,
        title: '你在 6.1 写的提案',
        labels: { why: '为什么拍', what: '拍什么', how: '拍成什么样', plan: '时间安排' },
      },
    },
    steps: [
      // 两份草稿都要在挂载以前写好
      {
        eval: `(() => { localStorage.setItem('${DRAFTS}', ${JSON.stringify(JSON.stringify({ [PROPOSAL_KEY]: PROPOSAL, '6-4-statement-export/statement': { values: { statement: STATEMENT_180 } } }))}); return true; })()`,
        equals: true,
      },
      { remount: true },
      { expectCount: RELATED, equals: 1 },
      { expectText: RELATED, contains: '你在 6.1 写的提案' },
      { expectCount: `${RELATED} li`, equals: 4 },
      { eval: `[...root.querySelectorAll('${RELATED} li .ft-related-label')].map((n) => n.textContent)`, equals: ['为什么拍：', '拍什么：', '拍成什么样：', '时间安排：'] },
      // 第一栏 45 个字：只显示前 40 个字加省略号
      { expectText: RELATED, contains: `为什么拍：${SUMMARY_40}…` },
      { eval: `root.querySelector('${RELATED}').textContent`, notContains: '尾巴甲乙丙' },
      { expectText: RELATED, contains: '拍什么：苏州河从长寿路桥到外白渡桥，清晨 6–8 点' },
      { expectText: RELATED, contains: '拍成什么样：低对比的灰蓝色调，慢一点' },
      { expectText: RELATED, contains: '时间安排：（还没写）' },
      { eval: `root.querySelector('${RELATED}').textContent`, equals: `你在 6.1 写的提案为什么拍：${SUMMARY_40}…拍什么：苏州河从长寿路桥到外白渡桥，清晨 6–8 点拍成什么样：低对比的灰蓝色调，慢一点时间安排：（还没写）` },
      // 只能看：里面没有任何输入框
      { expectCount: `${RELATED} input, ${RELATED} textarea`, equals: 0 },
      // 摘要排在表单上方；本表单自己的草稿照常回填
      { eval: `root.querySelector('${RELATED}').compareDocumentPosition(root.querySelector('${FIELD('statement')}')) & Node.DOCUMENT_POSITION_FOLLOWING`, notEquals: 0 },
      { expect: 'values.statement', equals: STATEMENT_180 },
      { expect: 'chars', equals: 180 },
      { expect: 'ok', equals: true },
      { expect: 'saved', equals: true },
      { expectText: '[data-role="form-status"]', contains: '可以了' },
      { screenshot: 'related' },
    ],
  },
  {
    name: 'related 的草稿还没有：显示“（还没写）”；本表单也没有草稿时从空的开始',
    lessonId: LESSON_64,
    widgetId: 'statement-form',
    config: {
      fields: [{ id: 'statement', label: '陈述', multiline: true }],
      minChars: 150,
      related: { key: PROPOSAL_KEY, title: '你在 6.1 写的提案', labels: { why: '为什么拍' } },
    },
    steps: [
      { expectCount: RELATED, equals: 1 },
      { expectText: RELATED, contains: '（还没写）' },
      { expectCount: `${RELATED} li`, equals: 0 },
      { expect: 'filled', equals: 0 },
      { expect: 'saved', equals: true },
      { expectText: '[data-role="form-status"]', contains: '还差 1 项没填' },
      // 每一栏都是空的草稿，和没有草稿一样
      { eval: `(() => { localStorage.setItem('${DRAFTS}', ${JSON.stringify(JSON.stringify({ [PROPOSAL_KEY]: { values: { why: '   ', what: '' } } }))}); return true; })()`, equals: true },
      { remount: true },
      { expectText: RELATED, contains: '（还没写）' },
      { expectCount: `${RELATED} li`, equals: 0 },
      { eval: `root.querySelector('${RELATED}').textContent`, equals: '你在 6.1 写的提案（还没写）' },
    ],
  },
  {
    name: '带任务灯（6.1 的任务）：四栏都写好、复制一份；自定义 draftKey 给别的课读',
    lessonId: LESSON_61,
    widgetId: 'proposal-form',
    config: {
      title: '一页提案',
      draftKey: PROPOSAL_KEY,
      fields: [
        { id: 'why', label: '为什么拍', multiline: true, rows: 2 },
        { id: 'what', label: '拍什么', multiline: true, rows: 2 },
        { id: 'how', label: '拍成什么样', multiline: true, rows: 2 },
        { id: 'plan', label: '时间安排', multiline: true, rows: 2 },
      ],
      example: EXAMPLE_4,
      minChars: 240,
      goals: [
        {
          id: 'write-all',
          title: '四栏都写好',
          hint: '每一栏都要写，合计不少于 240 字',
          checks: [
            { key: 'filled', label: '写了的栏', eq: 4 },
            { key: 'chars', label: '总字数', min: 240 },
          ],
        },
        { id: 'copy-it', title: '复制一份提案留着', checks: [{ key: 'copied', label: '复制文字', eq: true }] },
      ],
    },
    steps: [
      { expectCount: PASSED, equals: 0 },
      { expect: 'filled', equals: 0 },
      { eval: 'window.__results', equals: {} },
      // 自己打字：三栏
      { type: { target: FIELD('why'), text: WHY } },
      { type: { target: FIELD('what'), text: WHAT } },
      { type: { target: FIELD('how'), text: HOW } },
      { expect: 'filled', equals: 3 },
      { expect: 'chars', equals: 39 },
      { expectCount: PASSED, equals: 0 },
      { eval: 'window.__results', equals: {} },
      // 填入示例：四栏 270 个字，第一个任务亮，markResult 记下它
      { click: '[data-role="form-example"]' },
      { expect: 'filled', equals: 4 },
      { expect: 'chars', equals: 270 },
      { expect: 'ok', equals: true },
      { expect: 'saved', equals: true },
      { expect: 'copied', equals: false },
      { eval: getDraft(PROPOSAL_KEY), equals: { values: EXAMPLE_4 } },
      { expectCount: PASSED, equals: 1 },
      { eval: "root.querySelector('[data-role=\"goal-list\"] > li[data-goal=\"write-all\"]').dataset.passed", equals: 'true' },
      { eval: "root.querySelector('[data-role=\"goal-list\"] > li[data-goal=\"copy-it\"]').dataset.passed", equals: 'false' },
      { eval: 'window.__results', equals: { 'proposal-form': { passed: ['write-all'] } } },
      { screenshot: 'goals-one' },
      // 复制：第二个任务也亮
      { clipboard: 'stub' },
      { click: '[data-role="form-copy"]' },
      { expect: 'copied', equals: true },
      { eval: 'window.__copiedText', contains: '时间安排：' },
      { eval: 'window.__copiedText', contains: EXAMPLE_4.plan },
      { expectCount: PASSED, equals: 2 },
      { eval: 'window.__results', equals: { 'proposal-form': { passed: ['copy-it'] } } },
      { expectText: '[data-role="goal-progress"]', contains: '2 / 2' },
      { screenshot: 'goals-all' },
      // 改了字（换成一栏 46 个字，总字数 253 还在 240 以上）：只有复制的任务灭回去，markResult 不会再为它调一次
      { type: { target: FIELD('plan'), text: PLAN_EDIT, clear: true } },
      { expect: 'copied', equals: false },
      { expect: 'filled', equals: 4 },
      { expect: 'chars', equals: 253 },
      { expectCount: PASSED, equals: 1 },
      { eval: "root.querySelector('[data-role=\"goal-list\"] > li[data-goal=\"write-all\"]').dataset.passed", equals: 'true' },
      { eval: "root.querySelector('[data-role=\"goal-list\"] > li[data-goal=\"copy-it\"]').dataset.passed", equals: 'false' },
      { eval: 'window.__results', equals: { 'proposal-form': { passed: ['copy-it'] } } },
      // 卸载再装上：草稿按自定义的键回填，第一个任务直接亮；copied 回到 false
      { remount: true },
      { expect: 'values.plan', equals: PLAN_EDIT },
      { expect: 'values.why', equals: EXAMPLE_4.why },
      { expect: 'copied', equals: false },
      { expectCount: PASSED, equals: 1 },
      { eval: 'window.__results', equals: { 'proposal-form': { passed: ['write-all'] } } },
    ],
  },
];

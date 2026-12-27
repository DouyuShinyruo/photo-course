// 组件 booklet-print 的额外调试场景（重做期间由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 小册子在挂载的时候读草稿，所以每条场景都先用 eval 把草稿写进 localStorage 的 photo-course.drafts.v1，
// 再 remount，然后才导入照片。照片只在页面的内存里，卸载就没了，所以导入以后不再 remount。
// 草稿的值都是 { values: { 栏目 id: 文字 } }：小册子只读第一栏。文字都是测试数据，不是课文。
// 陈述里的标点也算字（按去掉空白以后的字符数）。预期值都是实跑出来的。

const DRAFTS = 'photo-course.drafts.v1';
const LESSON = '6-4-statement-export';
const STATEMENT_KEY = `${LESSON}/statement`;
const PROPOSAL_KEY = '6-1-proposal/proposal';
const TITLE = '醒来之前：苏州河的清晨';

const PAGE = '[data-role="booklet-page"]';
const COVER = `${PAGE}[data-kind="cover"]`;
const PHOTO = `${PAGE}[data-kind="photo"]`;
const STATEMENT = `${PAGE}[data-kind="statement"]`;
const IMPORT = '[data-role="booklet-import"]';
const CLEAR = '[data-role="booklet-clear"]';
const PRINT = '[data-role="booklet-print"]';
const STATUS = '[data-role="booklet-status"]';
const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';

const KINDS = `[...root.querySelectorAll('${PAGE}')].map((n) => n.dataset.kind)`;
const NAMES = `[...root.querySelectorAll('${PHOTO}')].map((n) => n.dataset.name)`;
const text = (selector) => `root.querySelector('${selector}').textContent`;

/** 把若干份草稿写进草稿库（整个替换）。 */
const setDrafts = (obj) => `(() => { localStorage.setItem('${DRAFTS}', ${JSON.stringify(JSON.stringify(obj))}); return true; })()`;
/** 把 window.print 换成假的：只数次数。 */
const STUB_PRINT = "(() => { window.__printed = 0; window.print = () => { window.__printed += 1; }; return true; })()";

const cut = (n) => Array.from('这个冬天，我每周有两天清晨六点走到苏州河边，从长寿路桥一直走到外白渡桥。天还没大亮，桥上已经有人慢跑、打太极、遛狗，河面把灰蓝色的天光拉得很长。我想记录的不是地标，而是城市醒来之前那些安静却持续发生的生活。整组照片保持低对比的灰蓝色调，用中远景让人物小一点，把桥、雾和水面留给呼吸。拍得久了，我发现最先到桥上的永远是同一批人：扫桥面的环卫工、支起早点摊的夫妻、把鸟笼挂在栏杆上的老人。他们各自有一块固定的地方，像在排一出没有台词的戏。我希望观众翻这本小册子的时候能慢下来，注意到这些每天重复、却很少有人停下来看的清晨。下一组照片，我想跟着其中一个人走完他的整个清晨。').slice(0, n).join('');
const S180 = cut(180);
const S100 = cut(100);
const S260 = cut(260);

// 提案的第一栏：封面上只放前 30 个字
const PROPOSAL_WHY = '我想记录冬天苏州河边清晨还安静着的那一个小时，桥上已经有人慢跑、打太极、遛狗';
const COVER_30 = `${Array.from(PROPOSAL_WHY).slice(0, 30).join('')}…`;
const PROPOSAL = { values: { why: PROPOSAL_WHY, what: '苏州河从长寿路桥到外白渡桥', how: '低对比的灰蓝色调', plan: '两周四次' } };

const drafts = (statement) => ({ [STATEMENT_KEY]: { values: { statement } }, [PROPOSAL_KEY]: PROPOSAL });

// 9 张，故意乱着给，而且带一位数和两位数的序号：按文件名排，DSC_2 要排在 DSC_10 前面
const NAMES_9 = ['DSC_10.jpg', 'DSC_2.jpg', 'DSC_1.jpg', 'DSC_9.jpg', 'DSC_3.jpg', 'DSC_8.jpg', 'DSC_4.jpg', 'DSC_7.jpg', 'DSC_5.jpg'];
const SORTED_9 = ['DSC_1.jpg', 'DSC_2.jpg', 'DSC_3.jpg', 'DSC_4.jpg', 'DSC_5.jpg', 'DSC_7.jpg', 'DSC_8.jpg', 'DSC_9.jpg', 'DSC_10.jpg'];
const KINDS_9 = ['cover', ...Array(9).fill('photo'), 'statement'];
const NAMES_13 = Array.from({ length: 13 }, (_, i) => `p${String(i + 1).padStart(2, '0')}.jpg`);

const CONFIG = { title: TITLE, statementKey: STATEMENT_KEY, proposalKey: PROPOSAL_KEY };

export const samples = [
  {
    name: '正常：草稿里有 180 字的陈述和提案，导入 9 张（R-18-03）',
    lessonId: LESSON,
    config: CONFIG,
    steps: [
      { eval: setDrafts(drafts(S180)), equals: true },
      { remount: true },
      // 还没导入：封面和陈述两页
      { expect: 'pages', equals: 0 },
      { expect: 'statementChars', equals: 180 },
      { expect: 'hasTitle', equals: true },
      { expect: 'ready', equals: false },
      { expectCount: PAGE, equals: 2 },
      { eval: KINDS, equals: ['cover', 'statement'] },
      { expectCount: PHOTO, equals: 0 },
      { eval: `root.querySelector('${CLEAR}').disabled`, equals: true },
      { expectText: STATUS, contains: '照片 0 张，还差 8 张（要 8–12 张）' },
      { eval: text(`${COVER} .bp-cover-title`), equals: TITLE },
      { eval: text(`${COVER} .bp-cover-sub`), equals: COVER_30 },
      // 年份跟着系统时间走
      { eval: `root.querySelector('${COVER} .bp-cover-year').textContent === String(new Date().getFullYear())`, equals: true },
      { eval: text(`${STATEMENT} .bp-statement-text`), equals: S180 },
      { eval: `root.querySelector('${STATEMENT} .bp-statement-text').dataset.empty`, equals: 'false' },
      { files: { names: NAMES_9, then: IMPORT } },
      { wait: 700 },
      { expect: 'pages', equals: 9 },
      { expect: 'ready', equals: true },
      // 封面加 9 张加陈述
      { expectCount: PAGE, equals: 11 },
      { eval: KINDS, equals: KINDS_9 },
      { eval: NAMES, equals: SORTED_9 },
      { eval: text(`${COVER} .bp-cover-sub`), equals: COVER_30 },
      { eval: text(`${STATEMENT} .bp-statement-text`), equals: S180 },
      // 每张照片页都有图，用的是内存里缩略图的地址
      { eval: "[...root.querySelectorAll('.bp-photo-img')].filter((i) => i.complete && i.naturalWidth > 0).length", equals: 9 },
      { eval: "[...root.querySelectorAll('.bp-photo-img')].every((i) => i.src.startsWith('blob:'))", equals: true },
      { expectCount: '.bp-placeholder', equals: 0 },
      { eval: `root.querySelector('${CLEAR}').disabled`, equals: false },
      { eval: `root.querySelector('${IMPORT}').disabled`, equals: false },
      { eval: `root.querySelector('${STATUS}').dataset.ready`, equals: 'true' },
      { eval: text(STATUS), equals: '照片 9 张（要 8–12 张） · 陈述 180 字（要 150–250 字） · 可以打印了。' },
      { screenshot: 'booklet-ready' },
      // 打印前按最新的草稿更新一次陈述（同一课里的表单可能刚改过），然后调 window.print
      { eval: STUB_PRINT, equals: true },
      { eval: setDrafts(drafts(S100)), equals: true },
      { click: PRINT },
      { eval: 'window.__printed', equals: 1 },
      { expect: 'statementChars', equals: 100 },
      { eval: text(`${STATEMENT} .bp-statement-text`), equals: S100 },
      { expect: 'pages', equals: 9 },
      { expect: 'ready', equals: false },
      { expectText: STATUS, contains: '陈述 100 字，还差 50 字' },
      // 照片页没有重画：还是刚才那些图
      { eval: "[...root.querySelectorAll('.bp-photo-img')].filter((i) => i.complete && i.naturalWidth > 0).length", equals: 9 },
    ],
  },
  {
    name: '照片不够：导入 5 张不达标，说了还差几张（R-18-04）；再导 4 张接着往后加；清空',
    lessonId: LESSON,
    config: CONFIG,
    steps: [
      { eval: setDrafts(drafts(S180)), equals: true },
      { remount: true },
      { files: { names: ['e.jpg', 'a.jpg', 'c.jpg', 'b.jpg', 'd.jpg'], then: IMPORT } },
      { wait: 700 },
      { expect: 'pages', equals: 5 },
      { expect: 'statementChars', equals: 180 },
      { expect: 'hasTitle', equals: true },
      { expect: 'ready', equals: false },
      { expectCount: PAGE, equals: 7 },
      { eval: NAMES, equals: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg'] },
      { eval: `root.querySelector('${STATUS}').dataset.ready`, equals: 'false' },
      { expectText: STATUS, contains: '照片 5 张，还差 3 张（要 8–12 张）' },
      { eval: text(STATUS), equals: '照片 5 张，还差 3 张（要 8–12 张） · 陈述 180 字（要 150–250 字）' },
      { eval: text(STATUS), notContains: '可以打印了' },
      { screenshot: 'booklet-too-few' },
      // 再导一次是接着往后加，新旧一起按文件名重排
      { files: { names: ['i.jpg', 'g.jpg', 'f.jpg', 'h.jpg'], then: IMPORT } },
      { wait: 700 },
      { expect: 'pages', equals: 9 },
      { expect: 'ready', equals: true },
      { expectCount: PAGE, equals: 11 },
      { eval: NAMES, equals: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg', 'f.jpg', 'g.jpg', 'h.jpg', 'i.jpg'] },
      { expectText: STATUS, contains: '可以打印了' },
      // 清空：只剩封面和陈述
      { click: CLEAR },
      { expect: 'pages', equals: 0 },
      { expect: 'ready', equals: false },
      { expectCount: PAGE, equals: 2 },
      { expectCount: PHOTO, equals: 0 },
      { eval: KINDS, equals: ['cover', 'statement'] },
      { eval: `root.querySelector('${CLEAR}').disabled`, equals: true },
      { expect: 'statementChars', equals: 180 },
    ],
  },
  {
    name: '陈述太短：100 字，照片够了也不行',
    lessonId: LESSON,
    config: CONFIG,
    steps: [
      { eval: setDrafts(drafts(S100)), equals: true },
      { remount: true },
      { expect: 'statementChars', equals: 100 },
      { eval: text(`${STATEMENT} .bp-statement-text`), equals: S100 },
      { files: { names: NAMES_9, then: IMPORT } },
      { wait: 700 },
      { expect: 'pages', equals: 9 },
      { expect: 'ready', equals: false },
      { expectCount: PAGE, equals: 11 },
      { expectText: STATUS, contains: '照片 9 张（要 8–12 张）' },
      { expectText: STATUS, contains: '陈述 100 字，还差 50 字（要 150–250 字）' },
      { eval: text(STATUS), equals: '照片 9 张（要 8–12 张） · 陈述 100 字，还差 50 字（要 150–250 字）' },
      { screenshot: 'booklet-short-statement' },
    ],
  },
  {
    name: '带任务灯（6.4 的任务）：导入 9 张以后两个任务都亮',
    lessonId: LESSON,
    widgetId: 'booklet',
    config: {
      ...CONFIG,
      goals: [
        { id: 'pages-in-range', title: '照片 8–12 页', hint: '少了要补拍，多了要再挑', checks: [{ key: 'pages', label: '照片页数', min: 8, max: 12 }] },
        { id: 'cover-statement', title: '封面、陈述都齐了', checks: [{ key: 'ready', label: '可以打印', eq: true }] },
      ],
    },
    steps: [
      { eval: setDrafts(drafts(S180)), equals: true },
      { remount: true },
      { expectCount: PASSED, equals: 0 },
      { eval: 'window.__results', equals: {} },
      { expectText: '[data-role="goal-progress"]', contains: '0 / 2' },
      { expectText: '[data-role="goal-list"]', contains: '照片页数：0 · 未通过' },
      { expectText: '[data-role="goal-list"]', contains: '可以打印：false · 未通过' },
      { files: { names: NAMES_9, then: IMPORT } },
      { wait: 700 },
      { expectCount: PASSED, equals: 2 },
      { expectText: '[data-role="goal-progress"]', contains: '2 / 2' },
      { expectText: '[data-role="goal-list"]', contains: '照片页数：9 · 通过' },
      { expectText: '[data-role="goal-list"]', contains: '可以打印：true · 通过' },
      { eval: "root.querySelector('[data-role=\"goal-list\"] > li[data-goal=\"pages-in-range\"]').dataset.passed", equals: 'true' },
      { eval: "root.querySelector('[data-role=\"goal-list\"] > li[data-goal=\"cover-statement\"]').dataset.passed", equals: 'true' },
      // 两个任务同一轮亮：markResult 各调一次，留下的是后调的那一个
      { eval: 'window.__results', equals: { booklet: { passed: ['cover-statement'] } } },
      { screenshot: 'booklet-goals' },
      // 清空以后任务灭回去，markResult 不会再调
      { click: CLEAR },
      { expectCount: PASSED, equals: 0 },
      { expectText: '[data-role="goal-progress"]', contains: '0 / 2' },
      { eval: 'window.__results', equals: { booklet: { passed: ['cover-statement'] } } },
    ],
  },
  {
    name: '什么都没有：没有草稿、没有照片；文件框里点了取消',
    lessonId: LESSON,
    config: { title: TITLE, statementKey: STATEMENT_KEY, proposalKey: PROPOSAL_KEY },
    steps: [
      { eval: 'window.__widget.getState()', equals: { pages: 0, statementChars: 0, hasTitle: false, ready: false } },
      { expectCount: PAGE, equals: 2 },
      { eval: KINDS, equals: ['cover', 'statement'] },
      { expectText: STATEMENT, contains: '（还没写）' },
      { eval: `root.querySelector('${STATEMENT} .bp-statement-text').dataset.empty`, equals: 'true' },
      { eval: text(`${COVER} .bp-cover-title`), equals: TITLE },
      { eval: text(`${COVER} .bp-cover-sub`), equals: '' },
      { expectText: STATUS, contains: '照片 0 张，还差 8 张（要 8–12 张）' },
      { expectText: STATUS, contains: '陈述 0 字，还差 150 字（要 150–250 字）' },
      { expectText: STATUS, contains: '封面上还没有提案的文字' },
      { eval: text(STATUS), equals: '照片 0 张，还差 8 张（要 8–12 张） · 陈述 0 字，还差 150 字（要 150–250 字） · 封面上还没有提案的文字' },
      { eval: `root.querySelector('${STATUS}').dataset.ready`, equals: 'false' },
      { screenshot: 'booklet-empty' },
      // 文件框里点了取消：不算错误，只说一句
      { click: IMPORT },
      { wait: 300 },
      { expect: 'pages', equals: 0 },
      { expectText: STATUS, contains: '没有选择照片' },
      { eval: `root.querySelector('${IMPORT}').disabled`, equals: false },
      { eval: `root.querySelector('${IMPORT}').hasAttribute('aria-busy')`, equals: false },
      // 换一个没人写过的键，也是一样的空
      { eval: 'JSON.stringify(Object.keys(window.__widget.getState()).sort())', equals: JSON.stringify(['hasTitle', 'pages', 'ready', 'statementChars']) },
    ],
  },
  {
    name: '太多：13 张、260 字，都超了',
    lessonId: LESSON,
    config: CONFIG,
    steps: [
      { eval: setDrafts(drafts(S260)), equals: true },
      { remount: true },
      { expect: 'statementChars', equals: 260 },
      { files: { names: [...NAMES_13].reverse(), then: IMPORT } },
      { wait: 900 },
      { expect: 'pages', equals: 13 },
      { expect: 'ready', equals: false },
      { expectCount: PAGE, equals: 15 },
      { eval: NAMES, equals: Array.from({ length: 13 }, (_, i) => `p${String(i + 1).padStart(2, '0')}.jpg`) },
      { eval: text(STATUS), equals: '照片 13 张，多了 1 张（要 8–12 张） · 陈述 260 字，多了 10 字（要 150–250 字）' },
      { screenshot: 'booklet-too-many' },
    ],
  },
];

// 组件 timeline 的额外调试场景（重做期间由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 2-7-stage-review 这一课还没有，lessonId 先用 2-1-focal-length（这个组件不读课文，用哪一课都一样）。
// 条目里的文字都是测试数据，不是课文。
// 调试台默认不给清单：图只有在场景自己的 manifest 里登记了才显示。两张图的条目照抄 assets/manifest.json 里的真实登记。
// 预期值都是实跑出来的。

const LESSON = '2-1-focal-length';
const SOURCE = 'https://commons.wikimedia.org/wiki/File:24-72mm_zoom_demo_horizontal.jpg';

const FIGURE_24 = { file: 'figures/focal-24.jpg', kind: 'figure', title: '多焦段组照：伦敦眼 24mm', author: 'Patche99z', source: SOURCE, license: 'Public domain', accessed: '2026-12-26' };
const FIGURE_50 = { file: 'figures/focal-50.jpg', kind: 'figure', title: '多焦段组照：伦敦眼 50mm', author: 'Patche99z', source: SOURCE, license: 'Public domain', accessed: '2026-12-26' };

const NODE = '[data-role="timeline-node"]';
const AXIS = '[data-role="timeline-axis"]';
const CARD = '[data-role="timeline-card"]';
const IMAGE = '[data-role="timeline-image"]';
const MISSING = `${IMAGE}[data-missing="true"]`;
// 没写 src 的条目顶在图的位置上的年份牌：只在别的条目有图的时间线里出，窄屏不出
const PLATE = `${IMAGE}[data-plate="true"]`;
// 读片卡是不是两栏（图在左、文字在右）：这条时间线里有条目写了 src 才是
const TWO_COLUMN = `root.querySelector('${CARD}').classList.contains('tl-with-media')`;
const SEEN = `${NODE}[data-visited="true"]`;
const CURRENT = `${NODE}[aria-current="true"]`;
const LINK = '[data-role="timeline-link"]';
const PREV = '[data-role="timeline-prev"]';
const NEXT = '[data-role="timeline-next"]';
const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';

const YEARS = `[...root.querySelectorAll('${NODE}')].map((n) => n.dataset.year)`;
const FOCUSED = `(document.activeElement ? (document.activeElement.dataset.role || '') + ':' + (document.activeElement.dataset.index || '') : '')`;
const FOCUS_AXIS = `root.querySelector('${AXIS}').focus(), true`;
// 现在的节点是不是整个落在轴的可见范围里
const CURRENT_IN_VIEW = `(() => {
  const a = root.querySelector('${AXIS}').getBoundingClientRect();
  const n = root.querySelector('${CURRENT}').getBoundingClientRect();
  return n.left >= a.left - 1 && n.right <= a.right + 1;
})()`;
const SCROLL_LEFT = `Math.round(root.querySelector('${AXIS}').scrollLeft)`;
const CARD_HEIGHT = `Math.round(root.querySelector('${CARD}').getBoundingClientRect().height)`;
// 先记住有图时卡片的高度，换到别的节点再比：卡片的高度不随有没有图、有没有署名变。
// 不写死数字，调试页的宽度变了也不用改
const REMEMBER_HEIGHT = `window.__tlCardHeight = ${CARD_HEIGHT}, true`;
const SAME_HEIGHT = `${CARD_HEIGHT} === window.__tlCardHeight`;
// 调试执行器的 click 会把元素滚到屏幕中间，滚动位置会留到下一条场景。截图前先回到页面顶上
const TOP = 'window.scrollTo(0, 0), true';

const node = (i) => `${NODE}[data-index="${i}"]`;

export const samples = [
  {
    name: '正常：四个节点乱着给、两张带图、带任务（任务灯）',
    lessonId: LESSON,
    config: {
      title: '测试时间线',
      axisLabel: '测试用的年份轴',
      items: [
        { year: 2005, name: '测试丙', title: '图没有登记的条目', look: '测试文字：这一条的图没有登记，应该是占位框。', src: 'figures/not-listed.jpg' },
        { year: 1998, name: '测试乙', title: '50mm 的伦敦眼', look: '测试文字：看它和 24mm 那一张的取景范围差多少。', src: 'figures/focal-50.jpg', url: SOURCE },
        { year: 2001, name: '测试丁', title: '没有图的条目', look: '测试文字：这一条没有图，只有文字。' },
        { year: 2000, name: '测试甲', title: '24mm 的伦敦眼', look: '测试文字：看它装下了多大范围。', src: 'figures/focal-24.jpg' },
      ],
      goals: [
        { id: 'seen-all', title: '全部看过', checks: [{ key: 'done', label: '全部看过', eq: true }] },
        { id: 'reach-last', title: '看到最后一个节点', checks: [{ key: 'index', label: '当前位置', eq: 3 }] },
      ],
    },
    manifest: [FIGURE_24, FIGURE_50],
    steps: [
      { wait: 300 },
      // 一挂载就停在第一个节点上，它算看过
      { expect: 'total', equals: 4 },
      { expect: 'index', equals: 0 },
      { expect: 'visited', equals: [0] },
      { expect: 'done', equals: false },
      { eval: YEARS, equals: ['1998', '2000', '2001', '2005'] },
      { expectCount: NODE, equals: 4 },
      { expectCount: SEEN, equals: 1 },
      { expectCount: CURRENT, equals: 1 },
      { eval: `root.querySelector('${CURRENT}').dataset.year`, equals: '1998' },
      { eval: `root.querySelector('${AXIS}').getAttribute('aria-label')`, equals: '测试用的年份轴' },
      { expectText: '.tl-title', contains: '测试时间线' },
      { expectText: CARD, contains: '50mm 的伦敦眼' },
      { expectText: CARD, contains: '看它和 24mm 那一张的取景范围差多少' },
      { expectText: CARD, contains: '测试乙' },
      { expectCount: MISSING, equals: 0 },
      { expectCount: `${IMAGE} img`, equals: 1 },
      { eval: `root.querySelector('${IMAGE} img').getAttribute('src')`, equals: '../assets/figures/focal-50.jpg' },
      { expectText: IMAGE, contains: '多焦段组照：伦敦眼 50mm · Patche99z · Public domain' },
      { expectCount: LINK, equals: 1 },
      { eval: `root.querySelector('${LINK}').getAttribute('rel')`, equals: 'noopener noreferrer' },
      { eval: `root.querySelector('${LINK}').getAttribute('target')`, equals: '_blank' },
      { expectText: LINK, contains: '去看原作' },
      { eval: `root.querySelector('${PREV}').getAttribute('aria-disabled')`, equals: 'true' },
      { eval: `root.querySelector('${NEXT}').getAttribute('aria-disabled')`, equals: 'false' },
      { expectCount: PASSED, equals: 0 },
      // 换节点时卡片的高度不变：先记住现在（有图、有署名）的高度，换到别的节点再比
      { eval: TWO_COLUMN, equals: true },
      { eval: REMEMBER_HEIGHT, equals: true },
      { eval: TOP, equals: true },
      { screenshot: 'normal' },
      // 逐个点节点。点已经停着的节点：什么都没变
      { click: node(0) },
      { expect: 'index', equals: 0 },
      { expectCount: SEEN, equals: 1 },
      { click: node(1) },
      { expect: 'index', equals: 1 },
      { expect: 'visited', equals: [0, 1] },
      { expectCount: SEEN, equals: 2 },
      { expectCount: CURRENT, equals: 1 },
      { eval: `root.querySelector('${CURRENT}').dataset.year`, equals: '2000' },
      { expectText: CARD, contains: '24mm 的伦敦眼' },
      { eval: `root.querySelector('${IMAGE} img').getAttribute('src')`, equals: '../assets/figures/focal-24.jpg' },
      { expectCount: MISSING, equals: 0 },
      { expectCount: LINK, equals: 0 },
      { eval: `root.querySelector('${PREV}').getAttribute('aria-disabled')`, equals: 'false' },
      { eval: SAME_HEIGHT, equals: true },
      { click: node(2) },
      { expect: 'index', equals: 2 },
      { expect: 'visited', equals: [0, 1, 2] },
      { expectCount: SEEN, equals: 3 },
      { expectText: CARD, contains: '没有图的条目' },
      // 没写 src：不是占位框。这条时间线有图，图的位置换成年份牌，卡片的高度不变
      { expectCount: MISSING, equals: 0 },
      { expectCount: PLATE, equals: 1 },
      { eval: `root.querySelector('${IMAGE}').querySelector('img')`, equals: null },
      { expectText: PLATE, contains: '2001' },
      { expectText: PLATE, contains: '测试丁' },
      { eval: SAME_HEIGHT, equals: true },
      { wait: 200 },
      { eval: TOP, equals: true },
      { screenshot: 'plate' },
      { click: node(3) },
      { expect: 'index', equals: 3 },
      { expect: 'visited', equals: [0, 1, 2, 3] },
      { expectCount: SEEN, equals: 4 },
      { expect: 'done', equals: true },
      { expectText: CARD, contains: '图没有登记的条目' },
      { expectCount: MISSING, equals: 1 },
      { eval: SAME_HEIGHT, equals: true },
      { eval: `root.querySelector('${NEXT}').getAttribute('aria-disabled')`, equals: 'true' },
      // 两个任务都亮了
      { expectCount: PASSED, equals: 2 },
      { wait: 200 },
      { eval: TOP, equals: true },
      { screenshot: 'normal-all-seen' },
      // 回头看：两张图还在（不用重新加载），占位框也还在
      { click: PREV },
      { expect: 'index', equals: 2 },
      { expectCount: SEEN, equals: 4 },
      { expect: 'done', equals: true },
      { click: PREV },
      { click: PREV },
      { expect: 'index', equals: 0 },
      { expectCount: MISSING, equals: 0 },
      { expectCount: `${IMAGE} img`, equals: 1 },
      { eval: SAME_HEIGHT, equals: true },
      { expectText: IMAGE, contains: '多焦段组照：伦敦眼 50mm · Patche99z · Public domain' },
      { expectCount: PASSED, equals: 1 },
      // 看过的只记在组件里：没写草稿，重新挂载就没了
      { eval: 'localStorage.length', equals: 0 },
      { remount: true },
      { expect: 'index', equals: 0 },
      { expect: 'visited', equals: [0] },
      { expect: 'done', equals: false },
      { expectCount: SEEN, equals: 1 },
      { expectCount: PASSED, equals: 0 },
    ],
  },
  {
    name: '缺图：src 没有登记，显示占位框，其余照常',
    lessonId: LESSON,
    config: {
      items: [
        { year: 1998, name: '测试乙', title: '登记过的图', look: '测试文字。', src: 'figures/focal-24.jpg' },
        { year: 2001, name: '测试丙', title: '没有登记的图', look: '测试文字：清单里找不到这张图，连请求都不发。', src: 'figures/not-listed.jpg', url: SOURCE },
        { year: 2004, name: '测试戊', title: '没有写 src', look: '测试文字。' },
      ],
    },
    manifest: [FIGURE_24],
    steps: [
      { wait: 300 },
      { expectCount: MISSING, equals: 0 },
      { expectCount: `${IMAGE} img`, equals: 1 },
      { eval: `root.querySelector('${AXIS}').getAttribute('aria-label')`, equals: '时间轴' },
      { expectCount: '[data-role="goal-panel"]', equals: 0 },
      { click: node(1) },
      { expectCount: MISSING, equals: 1 },
      { expectCount: IMAGE, equals: 1 },
      { eval: `root.querySelector('${IMAGE}').querySelector('img')`, equals: null },
      { expectText: IMAGE, contains: '图片暂缺' },
      { expectText: CARD, contains: '没有登记的图' },
      { expectText: CARD, contains: '清单里找不到这张图' },
      { expectCount: LINK, equals: 1 },
      { expect: 'index', equals: 1 },
      { expect: 'visited', equals: [0, 1] },
      { expectCount: SEEN, equals: 2 },
      { wait: 200 },
      { eval: TOP, equals: true },
      { screenshot: 'missing' },
      { click: NEXT },
      { expect: 'index', equals: 2 },
      // 没写 src：不出占位框，是年份牌
      { expectCount: MISSING, equals: 0 },
      { expectCount: PLATE, equals: 1 },
      { eval: `root.querySelector('${IMAGE}').querySelector('img')`, equals: null },
      { click: PREV },
      { click: PREV },
      { expect: 'index', equals: 0 },
      { expectCount: MISSING, equals: 0 },
      { expectCount: `${IMAGE} img`, equals: 1 },
    ],
  },
  {
    name: '图加载失败：登记了但不是图片，换成占位框，不报错',
    lessonId: LESSON,
    config: {
      items: [
        // 故意指向一个存在但不是图片的文件：不会产生 404（试玩脚本会把 4xx 响应当成页面错误记下来）
        { year: 1998, name: '测试乙', title: '加载不出来的图', look: '测试文字。', src: 'manifest.json' },
        { year: 2001, name: '测试丙', title: '第二张', look: '测试文字。' },
      ],
    },
    manifest: [
      { file: 'manifest.json', kind: 'figure', title: '测试署名：不是图片的文件', author: '测试作者', source: '', license: '测试许可', accessed: '2026-12-27' },
    ],
    steps: [
      { wait: 400 },
      { expectCount: MISSING, equals: 1 },
      { eval: `root.querySelector('${IMAGE}').querySelector('img')`, equals: null },
      { eval: `root.querySelector('${IMAGE}').textContent`, notContains: '测试署名' },
      { expectText: IMAGE, contains: '图片暂缺' },
      { expectText: CARD, contains: '加载不出来的图' },
      { expect: 'index', equals: 0 },
      { expect: 'visited', equals: [0] },
      { eval: TOP, equals: true },
      { screenshot: 'load-error' },
      { click: NEXT },
      { expect: 'index', equals: 1 },
      // 第二条没写 src：不是占位框，是年份牌
      { expectCount: MISSING, equals: 0 },
      { expectCount: PLATE, equals: 1 },
      { click: PREV },
      { expect: 'index', equals: 0 },
      { expectCount: MISSING, equals: 1 },
      { expect: 'done', equals: true },
    ],
  },
  {
    name: '键盘：方向键在节点间移动，Home / End 跳到两头，两头停住',
    lessonId: LESSON,
    config: {
      items: [
        { year: 1998, name: '测试乙', title: '第一张', look: '测试文字。' },
        { year: 2000, name: '测试甲', title: '第二张', look: '测试文字。' },
        { year: 2001, name: '测试丁', title: '第三张', look: '测试文字。' },
        { year: 2005, name: '测试丙', title: '第四张', look: '测试文字。' },
      ],
    },
    steps: [
      { eval: FOCUS_AXIS, equals: true },
      { eval: FOCUSED, equals: 'timeline-axis:' },
      { expect: 'index', equals: 0 },
      // 整条时间线都没有图：读片卡是单栏，没有图栏，也没有占位框
      { expectCount: IMAGE, equals: 0 },
      { eval: TWO_COLUMN, equals: false },
      { key: 'ArrowRight' },
      { expect: 'index', equals: 1 },
      { expect: 'visited', equals: [0, 1] },
      // 焦点跟到新节点上；第二个方向键是从节点上按的，照样往前走
      { eval: FOCUSED, equals: 'timeline-node:1' },
      { key: 'ArrowRight' },
      { expect: 'index', equals: 2 },
      { key: 'ArrowLeft' },
      { expect: 'index', equals: 1 },
      { expect: 'visited', equals: [0, 1, 2] },
      { expectCount: SEEN, equals: 3 },
      { eval: FOCUSED, equals: 'timeline-node:1' },
      { expect: 'done', equals: false },
      { eval: TOP, equals: true },
      { screenshot: 'keyboard' },
      { key: 'Home' },
      { expect: 'index', equals: 0 },
      { eval: FOCUSED, equals: 'timeline-node:0' },
      { key: 'ArrowLeft' },
      { expect: 'index', equals: 0 },
      { key: 'End' },
      { expect: 'index', equals: 3 },
      { expect: 'visited', equals: [0, 1, 2, 3] },
      { expect: 'done', equals: true },
      { eval: FOCUSED, equals: 'timeline-node:3' },
      { key: 'ArrowRight' },
      { key: 'End' },
      { expect: 'index', equals: 3 },
      // 上下方向键不管，位置不变
      { key: 'ArrowDown' },
      { expect: 'index', equals: 3 },
      // 上一张 / 下一张：到头了按了不动
      { click: NEXT },
      { expect: 'index', equals: 3 },
      { click: PREV },
      { expect: 'index', equals: 2 },
      { eval: FOCUSED, equals: 'timeline-node:3' },
      { click: NEXT },
      { expect: 'index', equals: 3 },
    ],
  },
  {
    name: '长轴：装不下时横向滚动，选中的节点滚到可见范围',
    lessonId: LESSON,
    config: {
      items: Array.from({ length: 14 }, (_, k) => ({ year: 1900 + k * 5, name: `测试${k + 1}`, title: `测试作品 ${k + 1}`, look: '测试文字。' })),
    },
    steps: [
      { eval: FOCUS_AXIS, equals: true },
      { expect: 'total', equals: 14 },
      { eval: SCROLL_LEFT, equals: 0 },
      { eval: CURRENT_IN_VIEW, equals: true },
      { key: 'End' },
      { expect: 'index', equals: 13 },
      { eval: `root.querySelector('${CURRENT}').dataset.year`, equals: '1965' },
      { eval: SCROLL_LEFT, gte: 1 },
      { eval: CURRENT_IN_VIEW, equals: true },
      { eval: FOCUSED, equals: 'timeline-node:13' },
      { eval: TOP, equals: true },
      { screenshot: 'long-end' },
      { key: 'Home' },
      { expect: 'index', equals: 0 },
      { eval: SCROLL_LEFT, equals: 0 },
      { eval: CURRENT_IN_VIEW, equals: true },
      // 点中间一个节点：轴滚到它
      { click: node(7) },
      { expect: 'index', equals: 7 },
      { eval: SCROLL_LEFT, gte: 1 },
      { eval: CURRENT_IN_VIEW, equals: true },
      { click: PREV },
      { expect: 'index', equals: 6 },
      { eval: CURRENT_IN_VIEW, equals: true },
    ],
  },
  {
    name: '空条目：只显示一句提示，状态是空的，不报错',
    lessonId: LESSON,
    config: { title: '测试时间线', items: [] },
    steps: [
      { expect: 'index', equals: null },
      { expect: 'visited', equals: [] },
      { expect: 'total', equals: 0 },
      { expect: 'done', equals: false },
      { expectText: '.timeline', contains: '时间线还没有内容。' },
      { expectCount: NODE, equals: 0 },
      { expectCount: AXIS, equals: 0 },
      { expectCount: CARD, equals: 0 },
      { expectCount: PREV, equals: 0 },
      { expectCount: NEXT, equals: 0 },
      { screenshot: 'empty' },
    ],
  },
  {
    name: '没有 config；年份不是数字的条目不排',
    lessonId: LESSON,
    config: {},
    steps: [
      { expect: 'index', equals: null },
      { expect: 'total', equals: 0 },
      { expectText: '.timeline', contains: '时间线还没有内容。' },
      { expectCount: '.tl-title', equals: 0 },
    ],
  },
  {
    name: '混着给：只有年份是数字的条目排上去',
    lessonId: LESSON,
    config: {
      items: [
        { year: '1850 年代', name: '年份是文字', title: '不排', look: '测试文字。' },
        null,
        { name: '没有年份', title: '不排', look: '测试文字。' },
        { year: 2000, name: '测试甲', title: '唯一可用的一条', look: '测试文字。' },
      ],
      goals: [{ id: 'seen-all', title: '全部看过', checks: [{ key: 'done', label: '全部看过', eq: true }] }],
    },
    steps: [
      { expect: 'total', equals: 1 },
      { expect: 'index', equals: 0 },
      { expect: 'visited', equals: [0] },
      { expect: 'done', equals: true },
      { expectCount: NODE, equals: 1 },
      { expectCount: SEEN, equals: 1 },
      { eval: `root.querySelector('${NODE}').dataset.year`, equals: '2000' },
      { expectText: CARD, contains: '唯一可用的一条' },
      { expectCount: IMAGE, equals: 0 },
      { eval: TWO_COLUMN, equals: false },
      // 只有一条：一挂载就停在这唯一的一个节点上，任务直接亮
      { expectCount: PASSED, equals: 1 },
      { key: 'ArrowRight' },
      { expect: 'index', equals: 0 },
    ],
  },
];

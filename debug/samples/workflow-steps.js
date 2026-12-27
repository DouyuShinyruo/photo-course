// 组件 workflow-steps 的额外调试场景（重做 R22，由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 覆盖：where 显示在标题下面（这一步没给就不显示）、没开 orderQuiz 时 orderCorrect 是 null；
// 任务灯 + 排顺序（方向键排对，再看完全部五步）；用上移 / 下移按钮排对；用指针拖动排对；
// 两步的排顺序保证被打乱；开了 orderQuiz 但没有步骤。
// 种子默认是 7：五步打乱成 导出、筛选、修改照片、备份、导入（下标 [3, 1, 2, 4, 0]），排顺序的场景都从这个顺序开始。
// 调试台挂载后会把焦点放在组件里第一个可聚焦的元素上；排顺序时那是排头那一行，所以一挂载选中的就是它。
// 拖动的位移按“被拖的那一行自己的高度”算：to 的第二个数每多 1 就往下挪一行。
// 预期值都是实跑出来的。

const FIVE = [
  { id: 'import', title: '导入', where: '菜单“文件 → 导入照片和视频”：源选存储卡，选“复制”。', text: '把存储卡的照片复制进项目文件夹再导入；原片不动。' },
  { id: 'cull', title: '筛选', where: '图库模块：按 G 切到网格，P 留用、X 排除，1–5 打星。', text: '用旗标和星级留下候选。' },
  { id: 'edit', title: '修改照片', where: '按 D 进“修改照片”，右侧基本面板从上往下调。', text: '先曝光和白平衡，再对比、高光 / 阴影。' },
  { id: 'export', title: '导出', where: '按 Ctrl+Shift+E，或菜单“文件 → 导出”。', text: '长边 2048、sRGB、JPEG 品质 80。' },
  // 这一步故意不给 where
  { id: 'backup', title: '备份', text: '原片、目录、成片各有一份备份。' },
];
const IDS = ['import', 'cull', 'edit', 'export', 'backup'];
const SHUFFLED = ['export', 'cull', 'edit', 'backup', 'import'];
const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';

const row = (id) => `[data-role="step"][data-id="${id}"]`;
const UP = '[data-role="step-up"]';
const DOWN = '[data-role="step-down"]';
const QUIZ_HIDDEN = `root.querySelector('[data-role="order-quiz"]').hidden`;
const TABS_HIDDEN = `root.querySelector('.ws-tabs').hidden`;
const CARD_HIDDEN = `root.querySelector('.ws-card').hidden`;
/** 列表里各行现在的先后。 */
const ORDER = `[...root.querySelectorAll('[data-role="step"]')].map((n) => n.dataset.id)`;
const focusRow = (id) => ({ eval: `root.querySelector('${row(id)}').focus()` });
const numAt = (i) => ({ eval: `root.querySelectorAll('[data-role="step"] .ws-num')[${i}].textContent`, equals: String(i + 1) });
const upDisabled = (v) => ({ eval: `root.querySelector('${UP}').disabled`, equals: v });
const downDisabled = (v) => ({ eval: `root.querySelector('${DOWN}').disabled`, equals: v });
const status = (text) => ({ eval: `root.querySelector('[data-role="order-status"]').textContent`, equals: text });
const focusId = (id) => ({ eval: 'document.activeElement.dataset.id', equals: id });
/** 连按 n 下同一个键（焦点在列表的行上）。 */
const press = (key, n) => Array.from({ length: n }, () => ({ key }));

export const samples = [
  {
    name: 'where 显示在标题下面，这一步没给就不显示；没开 orderQuiz 时 orderCorrect 是 null',
    lessonId: '4-1-raw-workflow',
    config: { steps: FIVE, initial: 0 },
    steps: [
      { expect: 'index', equals: 0 },
      { expect: 'id', equals: 'import' },
      { expect: 'total', equals: 5 },
      { expect: 'visited', equals: 1 },
      { expect: 'orderCorrect', equals: null },
      { expect: 'order', equals: IDS },
      { eval: QUIZ_HIDDEN, equals: true },
      { eval: TABS_HIDDEN, equals: false },
      { expectCount: '[data-role="step-btn"]', equals: 5 },
      // 没开 orderQuiz：排序的行根本不画
      { expectCount: '[data-role="step"]', equals: 0 },
      // 标题、where、说明依次是卡片里的三行
      { expectText: '[data-role="step-title"]', contains: '导入' },
      { expectText: '[data-role="step-where"]', contains: '文件 → 导入照片和视频' },
      { eval: `root.querySelector('[data-role="step-title"]').nextElementSibling === root.querySelector('[data-role="step-where"]')`, equals: true },
      { eval: `root.querySelector('[data-role="step-where"]').nextElementSibling === root.querySelector('[data-role="step-text"]')`, equals: true },
      { expectCount: '[data-role="step-where"]', equals: 1 },
      { screenshot: 'where-under-title' },
      { click: '[data-role="step-btn"][data-index="1"]' },
      { expectText: '[data-role="step-where"]', contains: 'G 切到网格' },
      { click: '[data-role="step-next"]' },
      { expectText: '[data-role="step-where"]', contains: '按 D' },
      { expect: 'visited', equals: 3 },
      // 备份这一步没给 where：这一行不显示
      { click: '[data-role="step-btn"][data-index="4"]' },
      { expect: 'id', equals: 'backup' },
      { expect: 'visited', equals: 4 },
      { expectCount: '[data-role="step-where"]', equals: 0 },
      { expectText: '[data-role="step-title"]', contains: '备份' },
      { expectText: '[data-role="step-text"]', contains: '各有一份备份' },
      { expect: 'orderCorrect', equals: null },
    ],
  },
  {
    name: '任务灯 + 排顺序：用方向键把五步排对，再把五步都点开',
    lessonId: '4-1-raw-workflow',
    config: {
      steps: FIVE,
      orderQuiz: true,
      goals: [
        { id: 'order', title: '把五个动作排回正确顺序', hint: '导入永远排第一。', checks: [{ key: 'orderCorrect', label: '顺序对不对', eq: true }] },
        { id: 'visit', title: '五个都点开看过', checks: [{ key: 'visited', label: '看过的步骤', eq: 5 }] },
      ],
    },
    steps: [
      // 挂载就打乱：排序阶段还没开始讲解
      { expect: 'order', equals: SHUFFLED },
      { expect: 'orderCorrect', equals: false },
      { expect: 'index', equals: -1 },
      { expect: 'id', equals: null },
      { expect: 'total', equals: 5 },
      { expect: 'visited', equals: 0 },
      { eval: ORDER, equals: SHUFFLED },
      { eval: QUIZ_HIDDEN, equals: false },
      { eval: TABS_HIDDEN, equals: true },
      { eval: CARD_HIDDEN, equals: true },
      { expectCount: `${row('import')}[tabindex="0"]`, equals: 1 },
      ...[0, 1, 2, 3, 4].map((i) => numAt(i)),
      { eval: `root.querySelector('${row("export")}').dataset.index`, equals: '0' },
      { eval: `root.querySelector('${row("import")}').dataset.index`, equals: '4' },
      ...SHUFFLED.map((id, i) => ({ eval: `root.querySelector('${row(id)}').getAttribute('aria-label')`, equals: `${FIVE.find((s) => s.id === id).title}，第 ${i + 1} 位，共 5 位，按上下箭头移动` })),
      { expectCount: '[data-role="goal-list"] > li', equals: 2 },
      { expectCount: PASSED, equals: 0 },
      { expectText: '[data-goal="order"]', contains: '顺序对不对：false · 未通过' },
      { expectText: '[data-goal="visit"]', contains: '看过的步骤：0 · 未通过' },
      { screenshot: 'order-shuffled' },
      // 调试台把焦点放在排头（导出）上：它就是选中的那一步，排头所以上移是灰的
      { eval: `root.querySelector('${row("export")}').dataset.selected`, equals: 'true' },
      upDisabled(true),
      downDisabled(false),
      // 选中最后的“导入”：下移是灰的
      { click: row('import') },
      { eval: `root.querySelector('${row("import")}').dataset.selected`, equals: 'true' },
      { expectCount: '[data-role="step"][data-selected="true"]', equals: 1 },
      upDisabled(false),
      downDisabled(true),
      { click: DOWN },
      { expect: 'order', equals: SHUFFLED },
      // 方向键：焦点在“导入”上，已经在最后，再往下不动
      focusRow('import'),
      { key: 'ArrowDown' },
      { expect: 'order', equals: SHUFFLED },
      // 往上四下挪到排头；每挪一下焦点还留在这一行上
      { key: 'ArrowUp' },
      { expect: 'order', equals: ['export', 'cull', 'edit', 'import', 'backup'] },
      { eval: ORDER, equals: ['export', 'cull', 'edit', 'import', 'backup'] },
      focusId('import'),
      status('导入：第 4 位，共 5 位'),
      { key: 'ArrowUp' },
      { key: 'ArrowUp' },
      { key: 'ArrowUp' },
      { expect: 'order', equals: ['import', 'export', 'cull', 'edit', 'backup'] },
      { expect: 'orderCorrect', equals: false },
      { expectCount: PASSED, equals: 0 },
      focusId('import'),
      upDisabled(true),
      // 已经在排头，再往上不动
      { key: 'ArrowUp' },
      { expect: 'order', equals: ['import', 'export', 'cull', 'edit', 'backup'] },
      // “导出”从第二位往下挪两位就排对了
      focusRow('export'),
      { key: 'ArrowDown' },
      { expect: 'order', equals: ['import', 'cull', 'export', 'edit', 'backup'] },
      { key: 'ArrowDown' },
      { expect: 'order', equals: IDS },
      { expect: 'orderCorrect', equals: true },
      // 排对的那一下进入逐步讲解
      { expect: 'index', equals: 0 },
      { expect: 'id', equals: 'import' },
      { expect: 'visited', equals: 1 },
      { eval: QUIZ_HIDDEN, equals: true },
      { eval: TABS_HIDDEN, equals: false },
      { eval: CARD_HIDDEN, equals: false },
      { expectText: '[data-role="step-title"]', contains: '导入' },
      { expectText: '[data-role="step-where"]', contains: '文件 → 导入照片和视频' },
      // 焦点原来在排序的行上，排完挪到当前步骤的按钮上
      { eval: 'document.activeElement.dataset.role', equals: 'step-btn' },
      { eval: 'document.activeElement.dataset.index', equals: '0' },
      { expectCount: PASSED, equals: 1 },
      { expectText: '[data-goal="order"]', contains: '顺序对不对：true · 通过' },
      { eval: 'window.__results.debug', equals: { passed: ['order'] } },
      { screenshot: 'order-sorted-by-keyboard' },
      // 讲解阶段顺序固定是对的，方向键不再排序
      { key: 'ArrowUp' },
      { expect: 'order', equals: IDS },
      { expect: 'orderCorrect', equals: true },
      // 看完五步
      { click: '[data-role="step-btn"][data-index="1"]' },
      { click: '[data-role="step-btn"][data-index="2"]' },
      { click: '[data-role="step-btn"][data-index="3"]' },
      { expect: 'visited', equals: 4 },
      { expectCount: PASSED, equals: 1 },
      { click: '[data-role="step-btn"][data-index="4"]' },
      { expect: 'visited', equals: 5 },
      { expect: 'index', equals: 4 },
      { expect: 'id', equals: 'backup' },
      { expectText: '[data-role="step-progress"]', contains: '已看 5 步' },
      { expectCount: PASSED, equals: 2 },
      { eval: 'window.__results.debug', equals: { passed: ['visit'] } },
      { screenshot: 'goals-done' },
    ],
  },
  {
    name: '排顺序：打乱后用上移 / 下移按钮排对，orderCorrect 变 true',
    lessonId: '4-1-raw-workflow',
    config: { steps: FIVE, orderQuiz: true },
    steps: [
      { expect: 'order', equals: SHUFFLED },
      { expect: 'orderCorrect', equals: false },
      { expect: 'index', equals: -1 },
      { expect: 'visited', equals: 0 },
      { eval: QUIZ_HIDDEN, equals: false },
      { expectCount: UP, equals: 1 },
      { expectCount: DOWN, equals: 1 },
      { expectText: UP, contains: '上移' },
      { expectText: DOWN, contains: '下移' },
      { screenshot: 'order-shuffled-buttons' },
      // 选中最后的“导入”，按四下上移
      { click: row('import') },
      upDisabled(false),
      downDisabled(true),
      { click: UP },
      { expect: 'order', equals: ['export', 'cull', 'edit', 'import', 'backup'] },
      { eval: ORDER, equals: ['export', 'cull', 'edit', 'import', 'backup'] },
      { eval: `root.querySelector('${row("import")}').dataset.index`, equals: '3' },
      { eval: `root.querySelector('${row("import")}').getAttribute('aria-label')`, equals: '导入，第 4 位，共 5 位，按上下箭头移动' },
      { eval: `root.querySelectorAll('[data-role="step"] .ws-num')[3].textContent`, equals: '4' },
      { eval: `root.querySelectorAll('[data-role="step"] .ws-num')[4].textContent`, equals: '5' },
      status('导入：第 4 位，共 5 位'),
      { expect: 'orderCorrect', equals: false },
      // 选中的还是“导入”
      { eval: `root.querySelector('${row("import")}').dataset.selected`, equals: 'true' },
      { expectCount: '[data-role="step"][data-selected="true"]', equals: 1 },
      { click: UP },
      { click: UP },
      { click: UP },
      { expect: 'order', equals: ['import', 'export', 'cull', 'edit', 'backup'] },
      { expect: 'orderCorrect', equals: false },
      { eval: QUIZ_HIDDEN, equals: false },
      // 到排头了：上移变灰，点了也没反应；下移还能按
      upDisabled(true),
      downDisabled(false),
      { click: UP },
      { expect: 'order', equals: ['import', 'export', 'cull', 'edit', 'backup'] },
      status('导入：第 1 位，共 5 位'),
      // 选中第二位的“导出”，往下挪两位
      { click: row('export') },
      upDisabled(false),
      downDisabled(false),
      { click: DOWN },
      { expect: 'order', equals: ['import', 'cull', 'export', 'edit', 'backup'] },
      status('导出：第 3 位，共 5 位'),
      { expect: 'orderCorrect', equals: false },
      { screenshot: 'order-buttons-halfway' },
      { click: DOWN },
      { expect: 'order', equals: IDS },
      { eval: ORDER, equals: IDS },
      { expect: 'orderCorrect', equals: true },
      // 排对的那一下进入逐步讲解
      { expect: 'index', equals: 0 },
      { expect: 'id', equals: 'import' },
      { expect: 'visited', equals: 1 },
      { eval: QUIZ_HIDDEN, equals: true },
      { eval: TABS_HIDDEN, equals: false },
      { expectText: '[data-role="step-where"]', contains: '文件 → 导入照片和视频' },
      { screenshot: 'order-sorted-by-buttons' },
      // 讲解阶段顺序保持是对的
      { click: '[data-role="step-next"]' },
      { expect: 'index', equals: 1 },
      { expect: 'id', equals: 'cull' },
      { expect: 'orderCorrect', equals: true },
      { expect: 'order', equals: IDS },
    ],
  },
  {
    name: '排顺序：用指针拖动排对',
    lessonId: '4-1-raw-workflow',
    config: { steps: FIVE, orderQuiz: true, seed: 7 },
    steps: [
      { expect: 'order', equals: SHUFFLED },
      { expect: 'orderCorrect', equals: false },
      { eval: `getComputedStyle(root.querySelector('${row("export")}')).touchAction`, equals: 'none' },
      // 按住没挪出 4 像素就松手：算点选，顺序不变
      { drag: { target: row('cull'), from: [0.5, 0.5], to: [0.5, 0.51], steps: 4 } },
      { expect: 'order', equals: SHUFFLED },
      { eval: `root.querySelector('${row("cull")}').dataset.selected`, equals: 'true' },
      { expectCount: '[data-role="step"][data-selected="true"]', equals: 1 },
      focusId('cull'),
      // 把最后的“导入”拖到最上面（往上远过四行，落到最近的格子就是排头）
      { drag: { target: row('import'), from: [0.5, 0.5], to: [0.5, -5.5], steps: 12 } },
      { expect: 'order', equals: ['import', 'export', 'cull', 'edit', 'backup'] },
      { eval: ORDER, equals: ['import', 'export', 'cull', 'edit', 'backup'] },
      { eval: `root.querySelector('${row("import")}').dataset.index`, equals: '0' },
      numAt(0),
      numAt(4),
      { expect: 'orderCorrect', equals: false },
      { eval: QUIZ_HIDDEN, equals: false },
      // 松手以后：没有残留的位移和拖动样式，按钮还跟着选中的“导入”
      { eval: `[...root.querySelectorAll('[data-role="step"]')].every((n) => n.style.transform === '' && !n.classList.contains('is-dragging'))`, equals: true },
      { eval: `root.querySelector('[data-role="step-list"]').classList.contains('is-dragging')`, equals: false },
      { eval: `root.querySelector('[data-role="step-list"]').dataset.dragging`, equals: undefined },
      { eval: `root.querySelector('${row("import")}').dataset.selected`, equals: 'true' },
      upDisabled(true),
      downDisabled(false),
      { screenshot: 'order-dragged-once' },
      // “导出”从第二位往下拖两位：拖过一半就换位，最后一位排对
      { drag: { target: row('export'), from: [0.5, 0.5], to: [0.5, 2.8], steps: 12 } },
      { expect: 'order', equals: IDS },
      { expect: 'orderCorrect', equals: true },
      { expect: 'index', equals: 0 },
      { expect: 'id', equals: 'import' },
      { expect: 'visited', equals: 1 },
      { eval: QUIZ_HIDDEN, equals: true },
      { eval: TABS_HIDDEN, equals: false },
      { expectCount: '[data-role="step-btn"]', equals: 5 },
      { eval: `[...root.querySelectorAll('[data-role="step"]')].every((n) => n.style.transform === '')`, equals: true },
      { screenshot: 'order-sorted-by-drag' },
    ],
  },
  {
    name: '排顺序：只有两步、种子本来会打回原顺序，也保证是打乱的',
    lessonId: '4-1-raw-workflow',
    config: { steps: [{ id: 'a', title: '甲', text: '第一步' }, { id: 'b', title: '乙', text: '第二步' }], orderQuiz: true, seed: 1 },
    steps: [
      // 不保证的话，种子 1 打乱两步正好是原顺序
      { expect: 'order', equals: ['b', 'a'] },
      { expect: 'orderCorrect', equals: false },
      { eval: ORDER, equals: ['b', 'a'] },
      { eval: QUIZ_HIDDEN, equals: false },
      { click: row('b') },
      upDisabled(true),
      downDisabled(false),
      { click: DOWN },
      { expect: 'order', equals: ['a', 'b'] },
      { expect: 'orderCorrect', equals: true },
      { expect: 'index', equals: 0 },
      { expect: 'id', equals: 'a' },
      { expect: 'visited', equals: 1 },
      { expectCount: '[data-role="step-where"]', equals: 0 },
      { screenshot: 'order-two-steps-sorted' },
    ],
  },
  {
    name: '开了 orderQuiz 但没有步骤：照常显示空提示',
    lessonId: '4-1-raw-workflow',
    config: { steps: [], orderQuiz: true },
    steps: [
      { expect: 'total', equals: 0 },
      { expect: 'index', equals: -1 },
      { expect: 'id', equals: null },
      { expect: 'visited', equals: 0 },
      { expect: 'order', equals: [] },
      { expect: 'orderCorrect', equals: true },
      { expectCount: '[data-role="step"]', equals: 0 },
      { eval: QUIZ_HIDDEN, equals: true },
      { expectText: '.workflow-steps', contains: '还没有配置步骤' },
    ],
  },
];

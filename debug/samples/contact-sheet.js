// 组件 contact-sheet 的额外调试场景（重做 R17，由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 覆盖：导入并生成（数画布第一行的格子）、草稿（舍弃过的照片重新挂载后再导入还是舍弃）、任务灯、
// 全部舍弃不能生成 + 清空 + 再导入恢复、缺图（占位框、生成时留空格）+ 下载。
// 导入的照片 id 是 local-1、local-2……按整个页面导入的先后递增，场景里不写死，只看数量和文件名。
// 预期值都是实跑出来的。

const IMPORT = '[data-role="cs-import"]';
const TOGGLE = '[data-role="cs-toggle"]';
const ITEM = '[data-role="cs-item"]';
const STATUS = '[data-role="cs-status"]';
const CANVAS = '[data-role="cs-canvas"]';
const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';
const DRAFT = "JSON.parse(localStorage.getItem('photo-course.drafts.v1'))['6-2-contact-sheet/contact-sheet']";

/** 画布第一行有几个格子：格子顶边是 1 像素的 #d9d5cc，数这一行里连续 160 像素长的边。 */
const CELLS = `(() => {
  const c = root.querySelector('${CANVAS}');
  if (!c) return 0;
  const row = c.getContext('2d').getImageData(0, 16, c.width, 1).data;
  let cells = 0;
  let run = 0;
  for (let x = 0; x <= c.width; x++) {
    const border = x < c.width && row[x * 4] === 217 && row[x * 4 + 1] === 213 && row[x * 4 + 2] === 204;
    if (border) run += 1;
    else {
      if (run >= 100) cells += 1;
      run = 0;
    }
  }
  return cells;
})()`;

/** 点文件名为 name 的那张卡片的切换按钮。 */
const toggleNamed = (name) => `(() => {
  const card = [...root.querySelectorAll('${ITEM}')].find((n) => n.querySelector('.cs-name').textContent === ${JSON.stringify(name)});
  card.querySelector('${TOGGLE}').click();
  return true;
})()`;

/** 卡片上的文件名，按显示顺序。 */
const names = `([...root.querySelectorAll('${ITEM} .cs-name')].map((n) => n.textContent))`;
/** 保留着的卡片的文件名，按显示顺序。 */
const keptNames = `([...root.querySelectorAll('${ITEM}[data-kept="true"] .cs-name')].map((n) => n.textContent))`;

/** 等 getState() 里的 path 变成 value（最多 3 秒，每 50 毫秒看一次），返回最后的值。导入、解码是异步的，机器忙的时候固定等 400 毫秒不一定够。 */
const settled = (path, value) => `new Promise((resolve) => {
  const read = () => ${path.split('.').reduce((o, k) => `${o}[${JSON.stringify(k)}]`, 'window.__widget.getState()')};
  const want = ${JSON.stringify(JSON.stringify(value))};
  const t0 = Date.now();
  const tick = () => {
    const v = read();
    if (JSON.stringify(v) === want || Date.now() - t0 > 3000) return resolve(v);
    setTimeout(tick, 50);
  };
  tick();
})`;

/** 等选择器里的文字包含 text（最多 3 秒），返回最后的文字。 */
const settledText = (selector, text) => `new Promise((resolve) => {
  const t0 = Date.now();
  const tick = () => {
    const v = (root.querySelector('${selector}') || {}).textContent || '';
    if (v.includes(${JSON.stringify(text)}) || Date.now() - t0 > 3000) return resolve(v);
    setTimeout(tick, 50);
  };
  tick();
})`;

const THREE = ['IMG_0001.jpg', 'IMG_0002.jpg', 'IMG_0003.jpg'];

export const samples = [
  {
    name: '导入三张照片：全部保留并生成，改了选择表就作废，再生成、下载',
    lessonId: '6-2-contact-sheet',
    config: { title: '我的第一次拍摄', columns: 3 },
    steps: [
      { expect: 'total', equals: 0 },
      { expect: 'imported', equals: 0 },
      { expect: 'kept', equals: [] },
      { expect: 'keptCount', equals: 0 },
      { expect: 'generated', equals: false },
      { expectCount: ITEM, equals: 0 },
      { expectText: STATUS, contains: '已保留 0 / 0 张' },
      { expectText: '.contact-sheet', contains: '还没有可用的照片' },
      { eval: `root.querySelector('[data-role="cs-clear"]').disabled`, equals: true },
      { eval: `root.querySelector('[data-role="cs-download"]').disabled`, equals: true },
      { screenshot: 'import-initial' },
      // 文件框里点了取消：不算错误，什么都不变
      { click: IMPORT },
      { expect: 'total', equals: 0 },
      { expect: 'imported', equals: 0 },
      { expectCount: ITEM, equals: 0 },
      { eval: `root.querySelector('${STATUS}').textContent`, equals: '已保留 0 / 0 张' },
      { eval: `root.querySelector('${IMPORT}').disabled`, equals: false },
      { files: { names: THREE, then: IMPORT } },
      { wait: 400 },
      { eval: settled('imported', 3), equals: 3 },
      { expect: 'total', equals: 3 },
      { expect: 'keptCount', equals: 3 },
      { eval: "window.__widget.getState().kept.map((id) => id.startsWith('local-')).every(Boolean)", equals: true },
      { eval: names, equals: THREE },
      { expectCount: `${ITEM}[data-kept="true"]`, equals: 3 },
      { expectCount: `${TOGGLE}[data-kept="true"]`, equals: 3 },
      { expectCount: `${ITEM} .cs-thumb:not([hidden])`, equals: 3 },
      { expectText: STATUS, contains: '已保留 3 / 3 张' },
      { expectText: STATUS, contains: '导入了 3 张' },
      // 还没生成：下载是灰的
      { eval: `root.querySelector('[data-role="cs-download"]').disabled`, equals: true },
      { click: '[data-role="cs-generate"]' },
      { wait: 400 },
      { eval: settled('generated', true), equals: true },
      { expectCount: CANVAS, equals: 1 },
      // 三格、一行：宽 16×2 + 160×3 + 10×2，高 16×2 + (107 + 24)
      { eval: CELLS, equals: 3 },
      { eval: `root.querySelector('${CANVAS}').width`, equals: 532 },
      { eval: `root.querySelector('${CANVAS}').height`, equals: 163 },
      { expectText: STATUS, contains: '联系表已生成' },
      { screenshot: 'import-generated' },
      // 改一个选择：表作废，下载变灰
      { click: `${ITEM}:nth-child(2) ${TOGGLE}` },
      { expect: 'keptCount', equals: 2 },
      { expect: 'generated', equals: false },
      { expectCount: CANVAS, equals: 0 },
      { expectCount: `${ITEM}[data-kept="false"]`, equals: 1 },
      { eval: `root.querySelector('[data-role="cs-download"]').disabled`, equals: true },
      { eval: `root.querySelector('${STATUS}').textContent`, notContains: '联系表已生成' },
      { click: '[data-role="cs-generate"]' },
      { wait: 400 },
      { eval: settled('generated', true), equals: true },
      { eval: CELLS, equals: 2 },
      { eval: `root.querySelector('${CANVAS}').width`, equals: 362 },
      { eval: keptNames, equals: ['IMG_0001.jpg', 'IMG_0003.jpg'] },
      { eval: `!root.querySelector('[data-role="cs-download"]').disabled`, equals: true },
      { click: '[data-role="cs-download"]' },
      { eval: settledText(STATUS, '已导出 PNG'), contains: '已导出 PNG' },
      { expect: 'generated', equals: true },
    ],
  },
  {
    name: '草稿：舍弃过的照片，重新挂载后再导入同名文件还是舍弃',
    lessonId: '6-2-contact-sheet',
    config: { title: '第二天再来', columns: 4 },
    steps: [
      { files: { names: THREE, then: IMPORT } },
      { wait: 400 },
      { eval: settled('keptCount', 3), equals: 3 },
      { eval: DRAFT, equals: { kept: THREE, dropped: [] } },
      { click: `${ITEM}:nth-child(2) ${TOGGLE}` },
      { expect: 'keptCount', equals: 2 },
      { eval: DRAFT, equals: { kept: ['IMG_0001.jpg', 'IMG_0003.jpg'], dropped: ['IMG_0002.jpg'] } },
      // 卸掉再装上：照片没了（只在内存里），草稿还在
      { remount: true },
      { expect: 'imported', equals: 0 },
      { expect: 'total', equals: 0 },
      { expect: 'keptCount', equals: 0 },
      { expectCount: ITEM, equals: 0 },
      { eval: DRAFT, equals: { kept: ['IMG_0001.jpg', 'IMG_0003.jpg'], dropped: ['IMG_0002.jpg'] } },
      { files: { names: THREE, then: IMPORT } },
      { wait: 400 },
      { eval: settled('imported', 3), equals: 3 },
      { expect: 'keptCount', equals: 2 },
      { expectCount: `${ITEM}[data-kept="false"]`, equals: 1 },
      { expectCount: `${ITEM}[data-kept="true"]`, equals: 2 },
      { expectText: `${ITEM}[data-kept="false"]`, contains: 'IMG_0002.jpg' },
      { expectText: `${ITEM}[data-kept="false"] ${TOGGLE}`, contains: '已舍弃' },
      { eval: keptNames, equals: ['IMG_0001.jpg', 'IMG_0003.jpg'] },
      { eval: names, equals: THREE },
      { eval: `root.querySelector('${ITEM}:nth-child(2) ${TOGGLE}').dataset.kept`, equals: 'false' },
      { screenshot: 'draft-restored' },
      // 改回保留：草稿跟着改
      { click: `${ITEM}:nth-child(2) ${TOGGLE}` },
      { eval: DRAFT, equals: { kept: ['IMG_0001.jpg', 'IMG_0003.jpg', 'IMG_0002.jpg'], dropped: [] } },
    ],
  },
  {
    name: '任务灯：导入一批、精选 3 到 5 张、生成联系表',
    lessonId: '6-2-contact-sheet',
    config: {
      title: '精选',
      columns: 4,
      images: [
        // street-noon 现在是一张晴天的人行横道（清单里叫“晴天的街头”）
        { id: 'sunny', src: 'scenes/street-noon.jpg', alt: '晴天的街头' },
        { id: 'white', src: 'scenes/white-facade.jpg', alt: '白色建筑立面' },
        { id: 'night', src: 'scenes/night-street.jpg', alt: '夜景街头' },
        { id: 'window', src: 'scenes/window-still.jpg', alt: '窗光静物' },
      ],
      goals: [
        { id: 'import', title: '导入一批照片', hint: '至少导入 3 张。', checks: [{ key: 'imported', label: '导入的张数', min: 3 }] },
        { id: 'keep', title: '精选 3 到 5 张', hint: '一张都不留也不行。', checks: [{ key: 'keptCount', label: '留下的张数', min: 3, max: 5 }] },
        { id: 'generate', title: '生成一张联系表', checks: [{ key: 'generated', label: '已生成', eq: true }] },
      ],
    },
    steps: [
      { wait: 600 },
      { expect: 'keptCount', equals: 4 },
      { expect: 'imported', equals: 0 },
      { expect: 'generated', equals: false },
      { expectCount: '[data-role="goal-list"] > li', equals: 3 },
      // 四张演示图都保留着：精选这一条一开始就是亮的
      { expectCount: PASSED, equals: 1 },
      { expectText: '[data-goal="keep"]', contains: '留下的张数：4 · 通过' },
      { expectText: '[data-goal="import"]', contains: '导入的张数：0 · 未通过' },
      { eval: "window.__results.debug", equals: { passed: ['keep'] } },
      { files: { names: ['DSC_0101.jpg', 'DSC_0102.jpg', 'DSC_0103.jpg'], then: IMPORT } },
      { wait: 400 },
      { eval: settled('imported', 3), equals: 3 },
      { expect: 'keptCount', equals: 7 },
      { expect: 'total', equals: 7 },
      { eval: names, equals: ['晴天的街头', '白色建筑立面', '夜景街头', '窗光静物', 'DSC_0101.jpg', 'DSC_0102.jpg', 'DSC_0103.jpg'] },
      // 导入够了，但 7 张太多：还是只有一条亮着
      { expectCount: PASSED, equals: 1 },
      { expectText: '[data-goal="import"]', contains: '导入的张数：3 · 通过' },
      { expectText: '[data-goal="keep"]', contains: '留下的张数：7 · 未通过' },
      { eval: "window.__results.debug", equals: { passed: ['import'] } },
      // 舍弃三张：两张演示图、一张导入的
      { click: `${TOGGLE}[data-id="night"]` },
      { click: `${TOGGLE}[data-id="window"]` },
      { eval: toggleNamed('DSC_0103.jpg'), equals: true },
      { expect: 'keptCount', equals: 4 },
      { eval: "window.__widget.getState().kept.slice(0, 2)", equals: ['sunny', 'white'] },
      { eval: "window.__widget.getState().kept.slice(2).map((id) => id.startsWith('local-')).every(Boolean)", equals: true },
      { expectCount: PASSED, equals: 2 },
      { eval: "window.__results.debug", equals: { passed: ['import'] } },
      { click: '[data-role="cs-generate"]' },
      { wait: 400 },
      { eval: settled('generated', true), equals: true },
      { expectCount: CANVAS, equals: 1 },
      { expectCount: PASSED, equals: 3 },
      { expectText: '[data-goal="generate"]', contains: '已生成：true · 通过' },
      { eval: "window.__results.debug", equals: { passed: ['generate'] } },
      { screenshot: 'goals-done' },
      // 再舍弃一张：精选这一条灭了，但结果已经记过，不再重复记
      { click: `${TOGGLE}[data-id="sunny"]` },
      { expect: 'keptCount', equals: 3 },
      { expect: 'generated', equals: false },
      { expectCount: PASSED, equals: 2 },
      { eval: "window.__results.debug", equals: { passed: ['generate'] } },
    ],
  },
  {
    name: '全部舍弃不能生成；清空后再导入，舍弃过的还是舍弃',
    lessonId: '6-2-contact-sheet',
    config: { columns: 3 },
    steps: [
      { files: { names: ['IMG_0010.jpg', 'IMG_0011.jpg', 'IMG_0012.jpg'], then: IMPORT } },
      { wait: 400 },
      { eval: settled('imported', 3), equals: 3 },
      { eval: `(() => { for (const b of root.querySelectorAll('${TOGGLE}')) b.click(); return true; })()`, equals: true },
      { expect: 'kept', equals: [] },
      { expect: 'keptCount', equals: 0 },
      { expect: 'total', equals: 3 },
      { expectCount: `${ITEM}[data-kept="false"]`, equals: 3 },
      { expectCount: `${TOGGLE}[data-kept="false"]`, equals: 3 },
      { click: '[data-role="cs-generate"]' },
      { expect: 'generated', equals: false },
      { expectCount: CANVAS, equals: 0 },
      { expectText: STATUS, contains: '已保留 0 / 3 张' },
      { expectText: STATUS, contains: '至少保留一张照片才能生成联系表' },
      { screenshot: 'all-dropped' },
      // 清空：导入的卡片没了，草稿不删
      { eval: `!root.querySelector('[data-role="cs-clear"]').disabled`, equals: true },
      { click: '[data-role="cs-clear"]' },
      { expect: 'imported', equals: 0 },
      { expect: 'total', equals: 0 },
      { expect: 'kept', equals: [] },
      { expectCount: ITEM, equals: 0 },
      { expectText: STATUS, contains: '已清空导入的照片' },
      { eval: `root.querySelector('[data-role="cs-clear"]').disabled`, equals: true },
      { eval: DRAFT, equals: { kept: [], dropped: ['IMG_0010.jpg', 'IMG_0011.jpg', 'IMG_0012.jpg'] } },
      { files: { names: ['IMG_0010.jpg', 'IMG_0011.jpg', 'IMG_0012.jpg', 'IMG_0013.jpg'], then: IMPORT } },
      { wait: 400 },
      { eval: settled('imported', 4), equals: 4 },
      { expectCount: `${ITEM}[data-kept="false"]`, equals: 3 },
      { expectCount: `${ITEM}[data-kept="true"]`, equals: 1 },
      { eval: keptNames, equals: ['IMG_0013.jpg'] },
      { eval: DRAFT, equals: { kept: ['IMG_0013.jpg'], dropped: ['IMG_0010.jpg', 'IMG_0011.jpg', 'IMG_0012.jpg'] } },
    ],
  },
  {
    name: '缺图：卡片显示占位框，生成联系表时那一格留空，其余照常',
    lessonId: '6-2-contact-sheet',
    config: {
      title: '缺图',
      columns: 3,
      images: [
        { id: 'ok', src: 'scenes/street-noon.jpg', alt: '晴天的街头' },
        { id: 'broken', src: 'manifest.json', alt: '加载不出来的图' },
        { id: 'none', alt: '没有地址的图' },
      ],
    },
    steps: [
      { wait: 600 },
      { expect: 'kept', equals: ['ok', 'broken', 'none'] },
      { expect: 'total', equals: 3 },
      { expect: 'keptCount', equals: 3 },
      { expectCount: `${ITEM} .cs-missing:not([hidden])`, equals: 2 },
      { eval: `root.querySelector('${ITEM}[data-id="ok"] .cs-thumb').naturalWidth > 0`, equals: true },
      { eval: `root.querySelector('${ITEM}[data-id="broken"] .cs-thumb').hidden`, equals: true },
      { eval: `root.querySelector('${ITEM}[data-id="none"] .cs-thumb').hidden`, equals: true },
      { eval: `root.querySelector('${ITEM}[data-id="ok"] .cs-missing').hidden`, equals: true },
      { screenshot: 'image-missing' },
      { click: '[data-role="cs-generate"]' },
      { wait: 400 },
      { eval: settled('generated', true), equals: true },
      { expectCount: CANVAS, equals: 1 },
      { eval: CELLS, equals: 3 },
      { eval: `root.querySelector('${CANVAS}').width`, equals: 532 },
    ],
  },
];

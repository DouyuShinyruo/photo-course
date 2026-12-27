// 组件 sequence-sorter 的额外调试场景（重做 R17，由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 覆盖：有标准答案时拖动排对、任务灯、导入两张并导出、只用按钮排对（moves 等于操作次数）、缺图 + slotLabels 覆盖、换行拖动。
// drag 的 from / to 是相对被拖那张卡片的比例位置；卡片宽 188、间距 10，所以横向挪 1.1 个卡片宽就是挪一格。
// 导入的照片 id 是 local-1、local-2……按整个页面导入的先后递增，场景里不写死，只看数量。
// 预期值都是实跑出来的。

const ITEM = '[data-role="seq-item"]';
const STATUS = '[data-role="seq-status"]';
const ORDER = '[data-role="seq-order"]';
const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';

const card = (id) => `${ITEM}[data-id="${id}"]`;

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

const IMAGES = {
  // street-noon 现在是一张晴天的人行横道（清单里叫“晴天的街头”）
  sunny: { src: 'scenes/street-noon.jpg', alt: '晴天的街头' },
  window: { src: 'scenes/window-still.jpg', alt: '窗光静物' },
  backlit: { src: 'scenes/backlit-subject.jpg', alt: '逆光主体' },
  night: { src: 'scenes/night-street.jpg', alt: '夜景街头' },
};

export const samples = [
  {
    name: '拖动排对：有标准答案，拖两次排对；没挪地方的拖动不算移动',
    lessonId: '5-5-documentary',
    config: {
      prompt: '把四张排成一个图片故事',
      items: [
        { id: 'a', ...IMAGES.sunny, caption: '阳光下过马路的人', slot: 'body' },
        { id: 'b', ...IMAGES.window, caption: '窗台上的一杯茶', slot: 'open' },
        { id: 'c', ...IMAGES.backlit, caption: '傍晚的背影', slot: 'close' },
        { id: 'd', ...IMAGES.night, caption: '霓虹下的路口', slot: 'detail' },
      ],
      fixedOrder: ['b', 'a', 'd', 'c'],
    },
    steps: [
      { expect: 'order', equals: ['a', 'b', 'c', 'd'] },
      { expect: 'count', equals: 4 },
      { expect: 'first', equals: null },
      { expect: 'last', equals: null },
      { expect: 'moves', equals: 0 },
      { expect: 'exported', equals: false },
      { expect: 'orderCorrect', equals: false },
      { expectText: STATUS, contains: '顺序还不对' },
      // 有标准答案的练习默认不给导入
      { eval: `root.querySelector('[data-role="seq-import"]').hidden`, equals: true },
      { expectCount: `${ITEM} .ss-slot`, equals: 4 },
      { expectText: `${card('b')} .ss-slot`, contains: '开头' },
      { expectText: `${card('c')} .ss-slot`, contains: '结尾' },
      { eval: `root.querySelectorAll('${ITEM}').length`, equals: 4 },
      { expectCount: `${ITEM}[data-first="true"]`, equals: 0 },
      { wait: 600 },
      { screenshot: 'drag-initial' },
      // a 往右拖一格
      { drag: { target: card('a'), from: [0.5, 0.3], to: [1.6, 0.3], steps: 10 } },
      { expect: 'order', equals: ['b', 'a', 'c', 'd'] },
      { expect: 'moves', equals: 1 },
      { expect: 'orderCorrect', equals: false },
      { eval: `[...root.querySelectorAll('${ITEM}')].map((n) => n.dataset.id)`, equals: ['b', 'a', 'c', 'd'] },
      { eval: `root.querySelector('${card('a')} .ss-num').textContent`, equals: '2' },
      { eval: `root.querySelector('${card('a')}').style.transform`, equals: '' },
      // d 往左拖一格：排对了
      { drag: { target: card('d'), from: [0.5, 0.3], to: [-0.6, 0.3], steps: 10 } },
      { expect: 'order', equals: ['b', 'a', 'd', 'c'] },
      { expect: 'moves', equals: 2 },
      { expect: 'orderCorrect', equals: true },
      { expectText: STATUS, contains: '顺序对了' },
      { expectText: STATUS, contains: '移动 2 次' },
      { screenshot: 'drag-solved' },
      // 拖了但没挪出原来的格子：顺序和次数都不变
      { drag: { target: card('a'), from: [0.5, 0.3], to: [0.55, 0.3], steps: 4 } },
      { expect: 'order', equals: ['b', 'a', 'd', 'c'] },
      { expect: 'moves', equals: 2 },
      { expect: 'orderCorrect', equals: true },
      // 跨两格拖回去：b 拖到最后
      { drag: { target: card('b'), from: [0.5, 0.3], to: [3.6, 0.3], steps: 12 } },
      { expect: 'order', equals: ['a', 'd', 'c', 'b'] },
      { expect: 'moves', equals: 3 },
      { expect: 'orderCorrect', equals: false },
    ],
  },
  {
    name: '任务灯：排对、标出开头和结尾、导出顺序；导出以后再挪要重新导出',
    lessonId: '6-3-edit-sequence',
    config: {
      prompt: '排一排这三张',
      items: [
        { id: 'a', ...IMAGES.sunny, caption: '阳光下过马路的人' },
        { id: 'b', ...IMAGES.window, caption: '窗台上的茶' },
        { id: 'c', ...IMAGES.backlit, caption: '傍晚的背影' },
      ],
      initialOrder: ['c', 'a', 'b'],
      fixedOrder: ['b', 'c', 'a'],
      goals: [
        { id: 'count', title: '照片数量合适', checks: [{ key: 'count', label: '张数', min: 2, max: 4 }] },
        {
          id: 'marks',
          title: '标出开头和结尾',
          hint: '开头是窗台，结尾是背影。',
          checks: [
            { key: 'first', label: '开头', in: ['b'] },
            { key: 'last', label: '结尾', in: ['a'] },
          ],
        },
        { id: 'order', title: '排成正确的顺序', checks: [{ key: 'orderCorrect', label: '顺序正确', eq: true }] },
        { id: 'export', title: '导出顺序表', checks: [{ key: 'exported', label: '已导出', eq: true }] },
      ],
    },
    steps: [
      { expect: 'order', equals: ['c', 'a', 'b'] },
      { expect: 'orderCorrect', equals: false },
      { expect: 'first', equals: null },
      { expect: 'last', equals: null },
      { expectCount: '[data-role="goal-list"] > li', equals: 4 },
      { expectCount: PASSED, equals: 1 },
      { expectText: '[data-goal="marks"]', contains: '开头：— · 未通过' },
      { eval: "window.__results.debug", equals: { passed: ['count'] } },
      // 标为开头：b 挪到排头，顺序顺便就对了
      { click: `[data-role="seq-first"][data-id="b"]` },
      { expect: 'order', equals: ['b', 'c', 'a'] },
      { expect: 'first', equals: 'b' },
      { expect: 'last', equals: null },
      { expect: 'orderCorrect', equals: true },
      { expect: 'moves', equals: 1 },
      { expectCount: PASSED, equals: 2 },
      { eval: "window.__results.debug", equals: { passed: ['order'] } },
      // 标为结尾：a 本来就在排尾，只标不挪，也算一次操作
      { click: `[data-role="seq-last"][data-id="a"]` },
      { expect: 'order', equals: ['b', 'c', 'a'] },
      { expect: 'last', equals: 'a' },
      { expect: 'moves', equals: 2 },
      { expectCount: PASSED, equals: 3 },
      { eval: "window.__results.debug", equals: { passed: ['marks'] } },
      { expectCount: `${ITEM}[data-first="true"]`, equals: 1 },
      { expectCount: `${ITEM}[data-last="true"]`, equals: 1 },
      { eval: `root.querySelector('${card('b')} [data-role="seq-first"]').getAttribute('aria-pressed')`, equals: 'true' },
      { eval: `root.querySelector('${card('b')} [data-role="seq-last"]').getAttribute('aria-pressed')`, equals: 'false' },
      { expectText: `${card('b')} .ss-tag`, contains: '开头' },
      { expectText: `${card('a')} .ss-tag`, contains: '结尾' },
      { screenshot: 'goals-marks' },
      { clipboard: 'stub' },
      { click: '[data-role="seq-export"]' },
      { expect: 'exported', equals: true },
      { expect: 'copied', equals: true },
      { expect: 'moves', equals: 2 },
      { expectCount: PASSED, equals: 4 },
      { eval: "window.__results.debug", equals: { passed: ['export'] } },
      { eval: `root.querySelector('${ORDER}').value`, equals: '01_b\n02_c\n03_a' },
      { expectText: STATUS, contains: '已复制到剪贴板' },
      { screenshot: 'goals-done' },
      // 导出以后又挪了：a 不在排尾，结尾的标记自动去掉；顺序表留着但提示重新导出
      { click: `[data-role="seq-right"][data-id="c"]` },
      { expect: 'order', equals: ['b', 'a', 'c'] },
      { expect: 'first', equals: 'b' },
      { expect: 'last', equals: null },
      { expect: 'moves', equals: 3 },
      { expect: 'orderCorrect', equals: false },
      { expect: 'exported', equals: true },
      { expectCount: PASSED, equals: 2 },
      { expectText: STATUS, contains: '重新导出' },
      { eval: `root.querySelector('${ORDER}').dataset.stale`, equals: 'true' },
      { eval: `root.querySelector('${ORDER}').value`, equals: '01_b\n02_c\n03_a' },
      // 重新导出：按新的顺序
      { click: '[data-role="seq-export"]' },
      { eval: `root.querySelector('${ORDER}').value`, equals: '01_b\n02_a\n03_c' },
      { eval: `root.querySelector('${ORDER}').dataset.stale`, notEquals: 'true' },
      { expectText: STATUS, contains: '已复制到剪贴板' },
    ],
  },
  {
    name: '导入两张并导出：01_ 开头、一行一个、复制到剪贴板',
    lessonId: '6-3-edit-sequence',
    config: {
      prompt: '把你的照片排一排',
      items: [
        { id: 'open', ...IMAGES.window, alt: '窗光静物' },
        { id: 'close', ...IMAGES.night, alt: '夜景街头' },
      ],
    },
    steps: [
      { expect: 'order', equals: ['open', 'close'] },
      { expect: 'count', equals: 2 },
      { expect: 'orderCorrect', equals: null },
      { expect: 'exported', equals: false },
      { expect: 'copied', equals: false },
      { eval: `root.querySelector('[data-role="seq-import"]').hidden`, equals: false },
      { eval: `root.querySelector('${ORDER}').value`, equals: '' },
      // 文件框里点了取消：不算错误，什么都不变
      { click: '[data-role="seq-import"]' },
      { expect: 'count', equals: 2 },
      { expect: 'moves', equals: 0 },
      { eval: `root.querySelector('${STATUS}').textContent`, equals: '共 2 张 · 移动 0 次' },
      { eval: `root.querySelector('[data-role="seq-import"]').disabled`, equals: false },
      { files: { names: ['DSC_4411.JPG', 'DSC_4412.JPG'], then: '[data-role="seq-import"]' } },
      { wait: 400 },
      { eval: settled('count', 4), equals: 4 },
      { eval: "window.__widget.getState().order.slice(0, 2)", equals: ['open', 'close'] },
      { eval: "window.__widget.getState().order.slice(2).map((id) => id.startsWith('local-')).every(Boolean)", equals: true },
      { expectCount: ITEM, equals: 4 },
      // 导入的没有位置标签
      { expectCount: `${ITEM} .ss-slot`, equals: 0 },
      { expectText: STATUS, contains: '导入了 2 张' },
      { expectText: STATUS, contains: '共 4 张' },
      { eval: `[...root.querySelectorAll('${ITEM} .ss-caption')].slice(0, 2).map((n) => n.textContent)`, equals: ['窗光静物', '夜景街头'] },
      { eval: `[...root.querySelectorAll('${ITEM} .ss-caption')].slice(2).map((n) => n.textContent)`, equals: ['DSC_4411.JPG', 'DSC_4412.JPG'] },
      { expect: 'moves', equals: 0 },
      { screenshot: 'imported' },
      { clipboard: 'stub' },
      { click: '[data-role="seq-export"]' },
      { expect: 'exported', equals: true },
      { expect: 'copied', equals: true },
      { eval: `root.querySelector('${ORDER}').readOnly`, equals: true },
      { eval: `root.querySelector('${ORDER}').value`, equals: '01_open\n02_close\n03_DSC_4411.JPG\n04_DSC_4412.JPG' },
      { eval: 'window.__copiedText', equals: '01_open\n02_close\n03_DSC_4411.JPG\n04_DSC_4412.JPG' },
      { expectText: STATUS, contains: '已复制到剪贴板' },
      { screenshot: 'import-export' },
    ],
  },
  {
    name: '按钮版：只用标为开头、标为结尾和左右按钮排对，moves 等于操作次数',
    lessonId: '5-5-documentary',
    config: {
      prompt: '只用按钮排一排',
      items: [
        { id: 'a', ...IMAGES.sunny },
        { id: 'b', ...IMAGES.window },
        { id: 'c', ...IMAGES.backlit },
        { id: 'd', ...IMAGES.night },
      ],
      initialOrder: ['b', 'a', 'd', 'c'],
      fixedOrder: ['a', 'b', 'c', 'd'],
    },
    steps: [
      { expect: 'order', equals: ['b', 'a', 'd', 'c'] },
      { expect: 'moves', equals: 0 },
      { expect: 'orderCorrect', equals: false },
      { expectCount: '[data-role="seq-left"][disabled]', equals: 1 },
      { expectCount: '[data-role="seq-right"][disabled]', equals: 1 },
      { eval: `root.querySelector('[data-role="seq-left"][data-id="b"]').disabled`, equals: true },
      { eval: `root.querySelector('[data-role="seq-right"][data-id="c"]').disabled`, equals: true },
      // 1. a 标为开头
      { click: `[data-role="seq-first"][data-id="a"]` },
      { expect: 'order', equals: ['a', 'b', 'd', 'c'] },
      { expect: 'first', equals: 'a' },
      { expect: 'moves', equals: 1 },
      // 2. c 往左一位：排对了
      { click: `[data-role="seq-left"][data-id="c"]` },
      { expect: 'order', equals: ['a', 'b', 'c', 'd'] },
      { expect: 'orderCorrect', equals: true },
      { expect: 'moves', equals: 2 },
      // 3. d 标为结尾（它已经在排尾：只标不挪，也算一次）
      { click: `[data-role="seq-last"][data-id="d"]` },
      { expect: 'last', equals: 'd' },
      { expect: 'order', equals: ['a', 'b', 'c', 'd'] },
      { expect: 'moves', equals: 3 },
      { expect: 'orderCorrect', equals: true },
      { screenshot: 'buttons-solved' },
      // 已经标过的再点一次：什么都不变，也不算
      { click: `[data-role="seq-first"][data-id="a"]` },
      { expect: 'first', equals: 'a' },
      { expect: 'moves', equals: 3 },
      { expect: 'order', equals: ['a', 'b', 'c', 'd'] },
      // 4. b 往左：a 不在排头了，开头的标记自动去掉
      { click: `[data-role="seq-left"][data-id="b"]` },
      { expect: 'order', equals: ['b', 'a', 'c', 'd'] },
      { expect: 'first', equals: null },
      { expect: 'last', equals: 'd' },
      { expect: 'moves', equals: 4 },
      { expectCount: `${ITEM}[data-first="true"]`, equals: 0 },
      { expectCount: `${ITEM}[data-last="true"]`, equals: 1 },
      { expectText: STATUS, contains: '移动 4 次' },
      // 5. b 往右：回到对的顺序；结尾的标记还在
      { click: `[data-role="seq-right"][data-id="b"]` },
      { expect: 'order', equals: ['a', 'b', 'c', 'd'] },
      { expect: 'orderCorrect', equals: true },
      { expect: 'last', equals: 'd' },
      { expect: 'first', equals: null },
      { expect: 'moves', equals: 5 },
      // 右按钮按到头变灰
      { click: `[data-role="seq-right"][data-id="c"]` },
      { expect: 'order', equals: ['a', 'b', 'd', 'c'] },
      { expect: 'last', equals: null },
      { expect: 'moves', equals: 6 },
      { eval: `root.querySelector('[data-role="seq-right"][data-id="c"]').disabled`, equals: true },
      { eval: `root.querySelector('[data-role="seq-left"][data-id="d"]').disabled`, equals: false },
    ],
  },
  {
    name: '缺图：占位框也能拖，导出用 id；slotLabels 覆盖位置标签',
    lessonId: '6-3-edit-sequence',
    config: {
      prompt: '两张缺图的',
      items: [
        { id: 'x', src: 'manifest.json', alt: '加载不出来的图', caption: '读不出来的那张', slot: 'open' },
        { id: 'y', alt: '没有地址的图', caption: '没有地址的那张', slot: 'detail' },
      ],
      slotLabels: { open: '开场', detail: '特写' },
    },
    steps: [
      { wait: 500 },
      { expect: 'order', equals: ['x', 'y'] },
      { expect: 'orderCorrect', equals: null },
      { expectCount: `${ITEM} .ss-missing:not([hidden])`, equals: 2 },
      { expectCount: `${ITEM} .ss-thumb[hidden]`, equals: 2 },
      { expectText: `${card('x')} .ss-slot`, contains: '开场' },
      { expectText: `${card('y')} .ss-slot`, contains: '特写' },
      { expectText: `${card('y')} .ss-caption`, contains: '没有地址的那张' },
      { eval: `root.querySelector('${card('x')}').dataset.slot`, equals: 'open' },
      { screenshot: 'image-missing' },
      // 演示条目没有文件名：用 id
      { click: '[data-role="seq-export"]' },
      { expect: 'exported', equals: true },
      { eval: `root.querySelector('${ORDER}').value`, equals: '01_x\n02_y' },
      { expectText: STATUS, contains: '复制' },
      // 在占位框上按住也能拖
      { drag: { target: card('y'), from: [0.5, 0.3], to: [-0.6, 0.3], steps: 10 } },
      { expect: 'order', equals: ['y', 'x'] },
      { expect: 'moves', equals: 1 },
      { eval: `root.querySelector('${ORDER}').dataset.stale`, equals: 'true' },
    ],
  },
  {
    name: '换行拖动：五张排成两行，把第二行的拖到第一行中间',
    lessonId: '6-3-edit-sequence',
    config: {
      prompt: '五张，换行也能拖',
      items: [
        { id: 'a', ...IMAGES.sunny },
        { id: 'b', ...IMAGES.window },
        { id: 'c', ...IMAGES.backlit },
        { id: 'd', ...IMAGES.night },
        { id: 'e', ...IMAGES.sunny, alt: '另一张晴天街头' },
      ],
    },
    steps: [
      { wait: 500 },
      { expect: 'order', equals: ['a', 'b', 'c', 'd', 'e'] },
      { eval: `[...root.querySelectorAll('${ITEM}')].map((n) => n.dataset.id)`, equals: ['a', 'b', 'c', 'd', 'e'] },
      // 卡片宽 188、间距 10：四张一行，e 在第二行。往右上挪一格宽、一行高，落到 b 的位置
      { drag: { target: card('e'), from: [0.5, 0.3], to: [1.55, -0.75], steps: 12 } },
      { expect: 'order', equals: ['a', 'e', 'b', 'c', 'd'] },
      { expect: 'moves', equals: 1 },
      { eval: `[...root.querySelectorAll('${ITEM}')].map((n) => n.dataset.id)`, equals: ['a', 'e', 'b', 'c', 'd'] },
      { eval: `[...root.querySelectorAll('${ITEM} .ss-num')].map((n) => n.textContent)`, equals: ['1', '2', '3', '4', '5'] },
      { screenshot: 'drag-wrap' },
      // 再把 a 直着往下拖一行，落到最后一格
      { drag: { target: card('a'), from: [0.5, 0.3], to: [0.5, 1.35], steps: 12 } },
      { expect: 'order', equals: ['e', 'b', 'c', 'd', 'a'] },
      { expect: 'moves', equals: 2 },
      { expectCount: '[data-role="seq-left"][disabled]', equals: 1 },
      { expectCount: '[data-role="seq-right"][disabled]', equals: 1 },
    ],
  },
];

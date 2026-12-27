// 组件 local-lab 的额外调试场景（重做期间由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 底图用的是 assets/scenes/street-overcast.jpg（缩到 320 × 213 处理）：远处的楼与楼之间露出一条白亮的天，
// 人行道上两个人背对镜头。regions 是归一化矩形（原点在左上角）：
//   sky     楼之间那条天
//   subject 两个人从肩到小腿
// 线性蒙版哪一侧受作用写在 masks 的每一项上：side: 'above'（分界线以上）或 'below'（分界线以下）。
// 亮度一类的预期值都是在无头浏览器里实测出来的，不是估的。

const SRC = 'scenes/street-overcast.jpg';
const ALT = '正午街头：两个人背对镜头走在人行道上，远处的楼与楼之间露出一条白亮的天';
const REGIONS = { subject: [0.36, 0.4, 0.22, 0.5], sky: [0.485, 0, 0.125, 0.24] };
const CANVAS = '[data-role="local-canvas"]';
const STAGE = '[data-role="local-stage"]';
const SLIDER = '[data-role="local-slider"]';
const SKY_MASK = '[data-role="local-mask"][data-mask="sky"]';
const PASSED = '[data-role="goal-list"] > li[data-passed="true"]';
const READOUT = (key) => `[data-role="local-readout"] [data-key="${key}"]`;

// 画布是合帧画的：改完以后要等动画帧画上去，读到的才是新的
const FRAMES = 'await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));';
// 量画布上某一点（相对画布的归一化坐标）的亮度，0 到 1 保留 3 位小数
const PROBE = (fx, fy) =>
  `(() => { const c = root.querySelector('${CANVAS}');` +
  ` const d = c.getContext('2d').getImageData(Math.floor(c.width * ${fx}), Math.floor(c.height * ${fy}), 1, 1).data;` +
  ` return Math.round((0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2]) * 1000 / 255) / 1000; })()`;
const HOLD_BTN = `root.querySelector('[data-role="local-hold"]')`;
// 第二个人蓝衬衫上的一点：原图里亮度 0.576，在蒙版正中（提亮一挡以后三个通道都封顶，亮度是 1）
const SHIRT = PROBE(0.52, 0.52);
const SHIRT_LUMA = 0.576;
const pointer = (type) =>
  `${HOLD_BTN}.dispatchEvent(new PointerEvent('${type}', { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', button: 0 }));`;
const key = (type, name) => `${HOLD_BTN}.dispatchEvent(new KeyboardEvent('${type}', { key: '${name === 'Space' ? ' ' : name}', code: '${name}', bubbles: true, cancelable: true }));`;
const probeAfter = (action) => `(async () => { ${action} ${FRAMES} return ${SHIRT}; })()`;

export const samples = [
  {
    name: '径向蒙版：拖到主体上，只提亮主体',
    lessonId: '4-3-local-texture',
    config: {
      prompt: '把椭圆拖到两个人身上，幅度拉到 +1 挡：主体亮起来，天空基本不动。',
      src: SRC,
      alt: ALT,
      masks: [{ id: 'subject', label: '主体', kind: 'radial' }],
      regions: REGIONS,
      // 蒙版一开始放在左边的出租车上，不在主体上
      initial: { x: 0.17, y: 0.62, rx: 0.16, ry: 0.28, feather: 0.5, amount: 0 },
      goals: [
        {
          id: 'place',
          title: '把蒙版放到两个人身上',
          hint: '拖椭圆里面，椭圆会跟着走。',
          checks: [
            { key: 'x', label: '横向位置', min: 0.43, max: 0.52 },
            { key: 'y', label: '纵向位置', min: 0.55, max: 0.66 },
          ],
        },
        {
          id: 'lift',
          title: '只提亮主体，天空基本不动',
          hint: '蒙版盖住主体以后，再把幅度往上拉。',
          checks: [
            { key: 'subjectLuma', label: '主体亮度', min: 0.6 },
            { key: 'skyLuma', label: '天空亮度', min: 0.96, max: 1 },
            { key: 'amount', label: '幅度', min: 0.5 },
          ],
        },
      ],
    },
    steps: [
      { wait: 400 },
      { expect: 'mask', equals: 'subject' },
      { expect: 'amount', equals: 0 },
      { expect: 'x', equals: 0.17 },
      { expect: 'y', equals: 0.62 },
      { expect: 'rx', equals: 0.16 },
      { expect: 'ry', equals: 0.28 },
      { expect: 'feather', equals: 0.5 },
      // 只有一个蒙版：没有切换按钮
      { expectCount: '[data-role="local-mask"]', equals: 0 },
      { expect: 'subjectLuma', gte: 0.37, lte: 0.39 },
      { expect: 'skyLuma', gte: 0.98, lte: 0.99 },
      { eval: 'window.__s0 = window.__widget.getState().subjectLuma, window.__k0 = window.__widget.getState().skyLuma' },
      { expectText: READOUT('subject'), contains: '0.382' },
      { expectText: READOUT('sky'), contains: '0.986' },
      { expectCount: PASSED, equals: 0 },
      { screenshot: 'local-radial-start' },
      // 把椭圆从出租车上拖到两个人身上
      { drag: { from: [0.17, 0.62], to: [0.47, 0.6], target: CANVAS } },
      { expect: 'x', gte: 0.465, lte: 0.475 },
      { expect: 'y', gte: 0.595, lte: 0.605 },
      { expect: 'rx', equals: 0.16 },
      // 蒙版到位了，幅度还是 0：主体和天空都还没变
      { expect: 'subjectLuma', gte: 0.37, lte: 0.39 },
      { expect: 'amount', equals: 0 },
      { expectCount: PASSED, equals: 1 },
      { set: { target: SLIDER, value: 1 } },
      { expect: 'amount', equals: 1 },
      { expectText: '.loc-value', contains: '+1.00 挡' },
      { expect: 'subjectLuma', gte: 0.6 },
      { expect: 'skyLuma', gte: 0.975, lte: 1 },
      { expect: 'insideLuma', gte: 0.66, lte: 0.71 },
      { expect: 'outsideLuma', gte: 0.48, lte: 0.51 },
      { expectText: READOUT('subject'), contains: '0.636' },
      { expectText: READOUT('sky'), contains: '0.989' },
      // R-21-03：主体亮了，天空基本没动
      { eval: 'window.__widget.getState().subjectLuma - window.__s0', gte: 0.2 },
      { eval: 'Math.abs(window.__widget.getState().skyLuma - window.__k0)', lte: 0.03 },
      { expectCount: PASSED, equals: 2 },
      { eval: 'JSON.stringify(window.__results)', contains: 'lift' },
      { screenshot: 'local-radial-done' },
    ],
  },
  {
    name: '线性蒙版：把天空压回来',
    lessonId: '4-3-local-texture',
    config: {
      prompt: '切到“天空”蒙版：分界线以上受作用。幅度拉到 −1 挡，天空压暗，下面的人基本不变。',
      src: SRC,
      alt: ALT,
      masks: [
        { id: 'subject', label: '主体', kind: 'radial' },
        { id: 'sky', label: '天空', kind: 'linear', side: 'above' },
      ],
      regions: REGIONS,
      initial: { mask: 'subject', x: 0.47, y: 0.6, rx: 0.16, ry: 0.28, feather: 0.5, amount: 0 },
    },
    steps: [
      { wait: 400 },
      { expectCount: '[data-role="local-mask"]', equals: 2 },
      { expect: 'mask', equals: 'subject' },
      { expectCount: '[data-role="local-mask"][aria-pressed="true"]', equals: 1 },
      { eval: 'window.__s0 = window.__widget.getState().subjectLuma, window.__k0 = window.__widget.getState().skyLuma' },
      { click: SKY_MASK },
      { expect: 'mask', equals: 'sky' },
      { expectCount: '[data-role="local-mask"][aria-pressed="true"]', equals: 1 },
      { expectCount: SKY_MASK + '[aria-pressed="true"]', equals: 1 },
      { expectCount: '[data-role="local-mask"][aria-pressed="false"]', equals: 1 },
      // 切过来时，分界线在原来椭圆中心的高度上，羽化也不变
      { expect: 'y', equals: 0.6 },
      { expect: 'feather', equals: 0.5 },
      { screenshot: 'local-linear-switched' },
      // 拖分界线：从 0.6 拖到 0.32
      { drag: { from: [0.5, 0.6], to: [0.5, 0.32], target: CANVAS } },
      { expect: 'y', gte: 0.315, lte: 0.325 },
      { expect: 'feather', equals: 0.5 },
      // 拖左下角的小手柄改羽化：它离分界线 0.2，羽化就是 0.4
      { drag: { from: [0.05, 0.57], to: [0.05, 0.52], target: CANVAS } },
      { expect: 'feather', gte: 0.39, lte: 0.41 },
      { expect: 'y', gte: 0.315, lte: 0.325 },
      { set: { target: SLIDER, value: -1 } },
      { expect: 'amount', equals: -1 },
      { expectText: '.loc-value', contains: '-1.00 挡' },
      { expect: 'skyLuma', gte: 0.49, lte: 0.52 },
      { expect: 'subjectLuma', gte: 0.37, lte: 0.38 },
      { expect: 'insideLuma', gte: 0.27, lte: 0.3 },
      { expect: 'outsideLuma', gte: 0.42, lte: 0.45 },
      { expectText: READOUT('sky'), contains: '0.506' },
      { eval: 'window.__k0 - window.__widget.getState().skyLuma', gte: 0.4 },
      { eval: 'Math.abs(window.__widget.getState().subjectLuma - window.__s0)', lte: 0.01 },
      // 键盘：分界线上按上下方向键能挪，左右方向键不归它管
      { eval: "(root.querySelector('.loc-line').focus(), document.activeElement.dataset.handle)", equals: 'move' },
      { key: 'ArrowDown' },
      { expect: 'y', gte: 0.335, lte: 0.345 },
      { key: 'ArrowUp' },
      { key: 'ArrowUp' },
      { expect: 'y', gte: 0.295, lte: 0.305 },
      { key: 'ArrowLeft' },
      { expect: 'y', gte: 0.295, lte: 0.305 },
      { screenshot: 'local-linear-sky' },
    ],
  },
  {
    name: '缺图：占位框，滑杆、蒙版和读数照常',
    lessonId: '4-3-local-texture',
    config: {
      prompt: '图没有加载出来：滑杆和蒙版照常能用，读数显示“—”。',
      // 文件在，但不是图片：不会产生 404，只会解码失败
      src: 'manifest.json',
      alt: ALT,
      masks: [
        { id: 'subject', label: '主体', kind: 'radial' },
        { id: 'sky', label: '天空', kind: 'linear', side: 'above' },
      ],
      regions: REGIONS,
      initial: { amount: 0 },
    },
    steps: [
      { wait: 400 },
      { expectCount: '[data-role="local-placeholder"]', equals: 1 },
      { expectCount: CANVAS, equals: 0 },
      { expect: 'mask', equals: 'subject' },
      { expect: 'x', equals: 0.5 },
      { expect: 'rx', equals: 0.25 },
      { expect: 'ry', equals: 0.25 },
      { expect: 'insideLuma', equals: null },
      { expect: 'outsideLuma', equals: null },
      { expect: 'subjectLuma', equals: null },
      { expect: 'skyLuma', equals: null },
      { expectText: READOUT('inside'), contains: '—' },
      { expectText: READOUT('outside'), contains: '—' },
      { expectText: READOUT('subject'), contains: '—' },
      { expectText: READOUT('sky'), contains: '—' },
      { expectText: '.loc-value', contains: '+0.00 挡' },
      { screenshot: 'local-missing-image' },
      { set: { target: SLIDER, value: 1.5 } },
      { expect: 'amount', equals: 1.5 },
      { expectText: '.loc-value', contains: '+1.50 挡' },
      { click: SKY_MASK },
      { expect: 'mask', equals: 'sky' },
      { expect: 'y', equals: 0.5 },
      { expect: 'feather', equals: 0.5 },
      // 占位框上照样能拖分界线
      { drag: { from: [0.5, 0.5], to: [0.5, 0.3], target: STAGE } },
      { expect: 'y', gte: 0.295, lte: 0.305 },
      { expect: 'skyLuma', equals: null },
      { expectText: READOUT('sky'), contains: '—' },
      // 切回径向蒙版：椭圆的位置和半径都还在
      { click: '[data-role="local-mask"][data-mask="subject"]' },
      { expect: 'mask', equals: 'subject' },
      { expect: 'rx', equals: 0.25 },
      { screenshot: 'local-missing-switched' },
    ],
  },
  {
    name: '按住看原图',
    lessonId: '4-3-local-texture',
    config: {
      prompt: '按住“按住看原图”（鼠标按住，或者聚焦以后按住空格、回车），画布回到原图；松开恢复。',
      src: SRC,
      alt: ALT,
      masks: [{ id: 'subject', label: '主体', kind: 'radial' }],
      regions: REGIONS,
      initial: { x: 0.47, y: 0.6, rx: 0.16, ry: 0.28, feather: 0.5, amount: 0 },
    },
    steps: [
      { wait: 400 },
      // 幅度是 0：画布上读到的就是原图
      { eval: SHIRT, equals: SHIRT_LUMA },
      { set: { target: SLIDER, value: 1 } },
      { eval: probeAfter(''), gte: 0.99 },
      { expectCount: '[data-role="local-hold"][data-held="true"]', equals: 0 },
      { screenshot: 'local-hold-processed' },
      // 鼠标按住：画布回到原图，蒙版轮廓藏起来
      { eval: probeAfter(pointer('pointerdown')), equals: SHIRT_LUMA },
      { expectCount: '[data-role="local-hold"][data-held="true"]', equals: 1 },
      { expectCount: '[data-role="local-stage"][data-holding="true"]', equals: 1 },
      { screenshot: 'local-hold-holding' },
      // 松开（可能松在按钮外面，所以事件派发在按钮上，靠冒泡到 window）
      { eval: probeAfter(pointer('pointerup')), gte: 0.99 },
      { expectCount: '[data-role="local-hold"][data-held="true"]', equals: 0 },
      { expectCount: '[data-role="local-stage"][data-holding="true"]', equals: 0 },
      // 键盘：聚焦以后按住空格
      { eval: probeAfter(`${HOLD_BTN}.focus(); ${key('keydown', 'Space')}`), equals: SHIRT_LUMA },
      { expectCount: '[data-role="local-hold"][data-held="true"]', equals: 1 },
      { eval: probeAfter(key('keyup', 'Space')), gte: 0.99 },
      { expectCount: '[data-role="local-hold"][data-held="true"]', equals: 0 },
      // 回车也一样
      { eval: probeAfter(key('keydown', 'Enter')), equals: SHIRT_LUMA },
      { eval: probeAfter(key('keyup', 'Enter')), gte: 0.99 },
      // 按住只换画布上的画面，读数量的还是调整后的亮度
      { expect: 'amount', equals: 1 },
      { expect: 'subjectLuma', gte: 0.6 },
      { expectText: READOUT('subject'), contains: '0.636' },
      { screenshot: 'local-hold-done' },
    ],
  },
  {
    name: '径向蒙版：拖手柄改半径，方向键移动',
    lessonId: '4-3-local-texture',
    config: {
      prompt: '拖右边的小手柄改椭圆的大小；没有给 regions，主体和天空两格读数是“—”。',
      src: 'scenes/backlit-subject.jpg',
      alt: '逆光：一个人的剪影站在栏杆前，背后是落日的天空',
      masks: [{ id: 'figure', label: '人物', kind: 'radial' }],
      initial: { x: 0.5, y: 0.5, amount: 0 },
    },
    steps: [
      { wait: 400 },
      { expect: 'mask', equals: 'figure' },
      { expect: 'rx', equals: 0.25 },
      { expect: 'ry', equals: 0.25 },
      { expect: 'feather', equals: 0.5 },
      { expect: 'subjectLuma', equals: null },
      { expect: 'skyLuma', equals: null },
      { expectText: READOUT('subject'), contains: '—' },
      { expectText: READOUT('sky'), contains: '—' },
      { expect: 'insideLuma', gte: 0.25, lte: 0.28 },
      { expect: 'outsideLuma', gte: 0.34, lte: 0.36 },
      // 小手柄在椭圆右边的边上：从 0.75 拖到 0.85，半径从 0.25 变成 0.35
      { drag: { from: [0.75, 0.5], to: [0.85, 0.5], target: CANVAS } },
      { expect: 'rx', gte: 0.345, lte: 0.355 },
      { expect: 'ry', gte: 0.345, lte: 0.355 },
      { expect: 'x', equals: 0.5 },
      { expect: 'y', equals: 0.5 },
      { expect: 'insideLuma', gte: 0.3, lte: 0.32 },
      // 椭圆外面按住拖，什么都不动
      { drag: { from: [0.05, 0.95], to: [0.2, 0.95], target: CANVAS } },
      { expect: 'x', equals: 0.5 },
      { expect: 'rx', gte: 0.345, lte: 0.355 },
      // 键盘：椭圆上按方向键移动
      { eval: "(root.querySelector('.loc-shape').focus(), document.activeElement.dataset.handle)", equals: 'move' },
      { key: 'ArrowRight' },
      { expect: 'x', gte: 0.515, lte: 0.525 },
      { key: 'ArrowUp' },
      { expect: 'y', gte: 0.475, lte: 0.485 },
      // 小手柄上按方向键改半径，宽高比不变
      { eval: "(root.querySelector('.loc-grip[data-handle=\"size\"]').focus(), document.activeElement.dataset.handle)", equals: 'size' },
      { key: 'ArrowLeft' },
      { expect: 'rx', gte: 0.325, lte: 0.335 },
      { expect: 'ry', gte: 0.325, lte: 0.335 },
      { key: 'ArrowDown' },
      { key: 'ArrowDown' },
      { expect: 'rx', gte: 0.285, lte: 0.295 },
      { expect: 'ry', gte: 0.285, lte: 0.295 },
      // 滑杆两头
      { set: { target: SLIDER, value: 2 } },
      { expect: 'amount', equals: 2 },
      { expectText: '.loc-value', contains: '+2.00 挡' },
      { set: { target: SLIDER, value: -2 } },
      { expect: 'amount', equals: -2 },
      { expectText: '.loc-value', contains: '-2.00 挡' },
      { expect: 'insideLuma', gte: 0.08, lte: 0.09 },
      { screenshot: 'local-radial-resize' },
    ],
  },
];

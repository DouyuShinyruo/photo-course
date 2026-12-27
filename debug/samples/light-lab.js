// 组件 light-lab 的额外调试场景（重做期间由开发这个组件的人写）。步骤的写法见 debug/harness.js。
// 这里只放数据，Node 里也能导入。不要改 debug/widget-samples.js。
//
// 预期值是 2026-12-27 实跑出来的（Node 里直接调 render.js，和页面上是同一份代码）：
// 三个亮度保留 3 位小数。改了 render.js 里的相机、光照常数或几何，这里的数要跟着改。
//
// 钩子：
//   画布 [data-role="light-view"]，罗盘环 [data-role="light-ring"]，环上的灯 [data-role="light-knob"]，
//   六个滑杆 [data-role="light-slider"][data-key="azimuth|elevation|size|power|warmth|fill"]，
//   每个滑杆旁边的数 [data-role="light-value-<键>"]，读数 [data-role="light-readout"]（带 data-position、data-hardness）。

const S = 'window.__widget.getState()';
const slider = (key) => `[data-role="light-slider"][data-key="${key}"]`;
const valueLabel = (key) => `[data-role="light-value-${key}"]`;
const READOUT = '[data-role="light-readout"]';
const KNOB = '[data-role="light-knob"]';
const RING = '[data-role="light-ring"]';
const passed = (id) => `[data-role="goal-list"] > li[data-goal="${id}"][data-passed="true"]`;

// 记下此刻的几个值，后面的步骤拿它比（比如“拉了反光板以后影子亮了多少”）
const stash = (name) =>
  `(() => { const s = ${S}; window.__ll = window.__ll || {}; window.__ll.${name} = { azimuth: s.azimuth, subject: s.subjectLuma, shadow: s.shadowLuma }; return true; })()`;

// 画布内容的一个校验值。软硬只改影子的边缘：用它证明画面确实变了，同时主体的亮度没变
const HASH = `(() => { const c = root.querySelector('[data-role="light-view"]'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 2166136261; for (let i = 0; i < d.length; i += 4) { h ^= d[i] + d[i + 1] + d[i + 2]; h = Math.imul(h, 16777619) >>> 0; } return h; })()`;
const stashHash = (name) => `(() => { window.__ll = window.__ll || {}; window.__ll.${name} = ${HASH}; return window.__ll.${name} > 0; })()`;

// 环上的灯在环心的哪一边：'上' '下' '左' '右'
const knobSide = (side) => {
  const cmp = { 上: 'k.top + k.height / 2 < r.top + r.height / 2', 下: 'k.top + k.height / 2 > r.top + r.height / 2', 左: 'k.left + k.width / 2 < r.left + r.width / 2', 右: 'k.left + k.width / 2 > r.left + r.width / 2' }[side];
  return `(() => { const r = root.querySelector('${RING}').getBoundingClientRect(); const k = root.querySelector('${KNOB}').getBoundingClientRect(); return ${cmp}; })()`;
};

export const samples = [
  {
    name: '从 135° 起，拖到侧逆光长影子、再变大光源（带任务灯）',
    config: {
      prompt: '拖罗盘环上的灯，或者拉滑杆，看明暗和影子怎么变',
      initial: { azimuth: 135, elevation: 30, size: 0.3, power: 1, warmth: 0, fill: 0 },
      goals: [
        {
          id: 'long-shadow',
          title: '用侧逆光拍出长影子',
          hint: '把灯拖到被摄体后面或左后方，再把它压低',
          checks: [
            { key: 'position', label: '光位', in: ['back', 'left'] },
            { key: 'elevation', label: '高度', max: 20 },
          ],
        },
        { id: 'soft-light', title: '把光变软', hint: '光源越大，光越软', checks: [{ key: 'softness', label: '软硬', min: 0.66 }] },
      ],
    },
    lessonId: '3-1-five-variables',
    steps: [
      // 刚挂载：缺省值，画面已经画好了（三个亮度一上来就有）
      { expect: 'azimuth', equals: 135 },
      { expect: 'elevation', equals: 30 },
      { expect: 'size', equals: 0.3 },
      { expect: 'power', equals: 1 },
      { expect: 'warmth', equals: 0 },
      { expect: 'fill', equals: 0 },
      { expect: 'softness', equals: 0.6 },
      { expect: 'position', equals: 'between' },
      { expect: 'subjectLuma', equals: 0.185 },
      { expect: 'shadowLuma', equals: 0.104 },
      { expect: 'backgroundLuma', equals: 0.472 },
      { expectCount: '[data-role="light-slider"]', equals: 6 },
      { eval: "[...root.querySelectorAll('[data-role=\"light-slider\"]')].map((n) => n.dataset.key)", equals: ['azimuth', 'elevation', 'size', 'power', 'warmth', 'fill'] },
      { eval: "[...root.querySelectorAll('[data-role=\"light-slider\"]')].every((n) => n.type === 'range' && n.getAttribute('aria-label'))", equals: true },
      { eval: `root.querySelector('${slider('azimuth')}').value`, equals: '135' },
      { eval: `root.querySelector('${valueLabel('azimuth')}').textContent`, equals: '135°' },
      { eval: `root.querySelector('${valueLabel('size')}').textContent`, equals: '30%' },
      { eval: `root.querySelector('${valueLabel('power')}').textContent`, equals: '1.00×' },
      { eval: `root.querySelector('${valueLabel('warmth')}').textContent`, equals: '中性' },
      { expectText: READOUT, contains: '过渡光位' },
      { expectText: READOUT, contains: '中等' },
      { eval: `root.querySelector('${READOUT}').dataset.hardness`, equals: 'mid' },
      { expectText: '.ll-tag', contains: '示意图' },
      // 环上的灯在右后方（135°）
      { eval: `root.querySelector('${KNOB}').dataset.azimuth`, equals: '135' },
      { eval: knobSide('右'), equals: true },
      { eval: knobSide('上'), equals: true },
      // 环的四个方向标着四个光位，上方标着被摄体
      { eval: "[...root.querySelectorAll('.ll-ring-label')].map((n) => n.textContent)", equals: ['逆光', '右侧光', '顺光', '左侧光'] },
      { eval: "[...root.querySelectorAll('.ll-ring-note')].map((n) => n.textContent)", equals: ['被摄体', '相机'] },
      // 两个任务都还没亮
      { expectCount: '[data-role="goal-list"] > li', equals: 2 },
      { expectCount: '[data-role="goal-list"] > li[data-passed="true"]', equals: 0 },
      { screenshot: 'default' },

      // 灯挪到 200°：逆光。高度还是 30°，长影子的任务只亮一半
      { set: { target: slider('azimuth'), value: 200 } },
      { expect: 'azimuth', equals: 200 },
      { expect: 'position', equals: 'back' },
      { expectText: READOUT, contains: '逆光' },
      { expect: 'subjectLuma', equals: 0.156 },
      { expectCount: `[data-role="goal-list"] > li[data-goal="long-shadow"] li[data-check="position"][data-passed="true"]`, equals: 1 },
      { expectCount: `[data-role="goal-list"] > li[data-goal="long-shadow"] li[data-check="elevation"][data-passed="true"]`, equals: 0 },
      { expectCount: passed('long-shadow'), equals: 0 },

      // 压低到 15°：长影子的任务亮了
      { set: { target: slider('elevation'), value: 15 } },
      { expect: 'elevation', equals: 15 },
      { expect: 'subjectLuma', equals: 0.128 },
      { expectCount: passed('long-shadow'), equals: 1 },
      { expectCount: '[data-role="goal-list"] > li[data-passed="true"]', equals: 1 },
      { expectText: '[data-role="goal-panel"]', contains: '1 / 2' },
      // 第一次全过时记一次结果（调试台只留最后一次）
      { eval: 'window.__results.debug.passed', equals: ['long-shadow'] },

      // 光源拉到 0.5：软光，第二个任务也亮了。主体亮度不随软硬变
      { set: { target: slider('size'), value: 0.5 } },
      { expect: 'size', equals: 0.5 },
      { expect: 'softness', equals: 1 },
      { expectText: READOUT, contains: '软光' },
      { eval: `root.querySelector('${READOUT}').dataset.hardness`, equals: 'soft' },
      { expect: 'subjectLuma', equals: 0.128 },
      { expect: 'shadowLuma', equals: 0.16 },
      { expectCount: passed('soft-light'), equals: 1 },
      { expectCount: '[data-role="goal-list"] > li[data-passed="true"]', equals: 2 },
      { expectText: '[data-role="goal-panel"]', contains: '2 / 2' },
      { eval: 'window.__results.debug.passed', equals: ['soft-light'] },
      // 滑杆、旁边的数、环上的灯都跟着走
      { eval: `root.querySelector('${slider('azimuth')}').value`, equals: '200' },
      { eval: `root.querySelector('${slider('elevation')}').value`, equals: '15' },
      { eval: `root.querySelector('${slider('size')}').value`, equals: '0.5' },
      { eval: `root.querySelector('${valueLabel('elevation')}').textContent`, equals: '15°' },
      { eval: `root.querySelector('${valueLabel('size')}').textContent`, equals: '50%' },
      { eval: `root.querySelector('${KNOB}').dataset.azimuth`, equals: '200' },
      { eval: knobSide('上'), equals: true },
      { eval: `root.querySelector('${RING}').getAttribute('aria-valuenow')`, equals: '200' },
      { eval: `root.querySelector('${RING}').getAttribute('aria-valuetext')`, contains: '逆光' },
      { screenshot: 'goals-passed' },

      // 灯挪回右侧光：第一个任务灭掉，第二个还亮着。没有任务新通过，所以不再记结果
      { set: { target: slider('azimuth'), value: 90 } },
      { expect: 'position', equals: 'right' },
      { expect: 'subjectLuma', equals: 0.272 },
      { expectCount: passed('long-shadow'), equals: 0 },
      { expectCount: passed('soft-light'), equals: 1 },
      { eval: 'window.__results.debug.passed', equals: ['soft-light'] },
    ],
  },
  {
    name: '反光板：逆光不动，fill 从 0 拉到 1，影子变亮、主体变亮但仍比背景暗',
    config: { initial: { azimuth: 180, elevation: 20, fill: 0 } },
    lessonId: '3-6-fill-light',
    steps: [
      { expect: 'azimuth', equals: 180 },
      { expect: 'elevation', equals: 20 },
      { expect: 'fill', equals: 0 },
      { expect: 'position', equals: 'back' },
      // 不补光：主体 0.135，落在影子里的桌面 0.09，背景（墙）0.472
      { expect: 'subjectLuma', equals: 0.135 },
      { expect: 'shadowLuma', equals: 0.09 },
      { expect: 'backgroundLuma', equals: 0.472 },
      { eval: stash('before'), equals: true },
      { eval: `root.querySelector('${valueLabel('fill')}').textContent`, equals: '0%' },
      { screenshot: 'fill-off' },

      // 反光板拉满：影子 0.09 → 0.335，主体 0.135 → 0.611
      { set: { target: slider('fill'), value: 1 } },
      { expect: 'fill', equals: 1 },
      { expect: 'position', equals: 'back' },
      { expect: 'shadowLuma', equals: 0.335 },
      { eval: `${S}.shadowLuma > window.__ll.before.shadow + 0.2`, equals: true },
      { expect: 'subjectLuma', equals: 0.611 },
      { eval: `${S}.subjectLuma > window.__ll.before.subject`, equals: true },
      // 补了光，主体仍然比背景暗
      { eval: `${S}.subjectLuma < ${S}.backgroundLuma`, equals: true },
      { expect: 'backgroundLuma', equals: 0.927 },
      { eval: `root.querySelector('${valueLabel('fill')}').textContent`, equals: '100%' },
      { screenshot: 'fill-full' },

      // 拉到 0.6：影子 0.269（亮到看得见细节），主体 0.495 < 背景 0.788
      { set: { target: slider('fill'), value: 0.6 } },
      { expect: 'fill', equals: 0.6 },
      { expect: 'shadowLuma', equals: 0.269 },
      { expect: 'subjectLuma', equals: 0.495 },
      { eval: `${S}.subjectLuma < ${S}.backgroundLuma`, equals: true },

      // 拉回 0：回到开始的数
      { set: { target: slider('fill'), value: 0 } },
      { expect: 'shadowLuma', equals: 0.09 },
      { expect: 'subjectLuma', equals: 0.135 },
      { expect: 'backgroundLuma', equals: 0.472 },
    ],
  },
  {
    name: '软硬只看光源大小：size 从 0.1 到 0.9，影子边缘变虚，主体亮度不变',
    config: { initial: { azimuth: 225, elevation: 15, size: 0.1 } },
    lessonId: '3-3-hard-soft-light',
    steps: [
      // 小光源：硬光。侧逆方的低光，影子朝右前方拖得很长
      { expect: 'size', equals: 0.1 },
      { expect: 'softness', equals: 0.2 },
      { expect: 'position', equals: 'between' },
      { expectText: READOUT, contains: '硬光' },
      { eval: `root.querySelector('${READOUT}').dataset.hardness`, equals: 'hard' },
      { expect: 'subjectLuma', equals: 0.157 },
      { expect: 'shadowLuma', equals: 0.067 },
      { eval: stash('hard'), equals: true },
      { eval: stashHash('hardHash'), equals: true },
      { screenshot: 'hard-light' },

      // 大光源：软光。主体亮度一点没变（R-20-04 要求差不超过 0.03），画面确实变了（影子的边缘虚了）
      { set: { target: slider('size'), value: 0.9 } },
      { expect: 'size', equals: 0.9 },
      { expect: 'softness', equals: 1 },
      { expectText: READOUT, contains: '软光' },
      { eval: `root.querySelector('${READOUT}').dataset.hardness`, equals: 'soft' },
      { eval: `Math.abs(${S}.subjectLuma - window.__ll.hard.subject)`, lte: 0.03 },
      { eval: `${S}.subjectLuma === window.__ll.hard.subject`, equals: true },
      { expect: 'subjectLuma', equals: 0.157 },
      { expect: 'power', equals: 1 },
      { expect: 'shadowLuma', equals: 0.161 },
      { eval: `${S}.shadowLuma > window.__ll.hard.shadow`, equals: true },
      { eval: `${HASH} !== window.__ll.hardHash`, equals: true },
      { screenshot: 'soft-light' },

      // 三档的界线：不到 0.33 硬，不到 0.66 中，其余软
      { set: { target: slider('size'), value: 0.35 } },
      { expect: 'softness', equals: 0.7 },
      { expectText: READOUT, contains: '软光' },
      { set: { target: slider('size'), value: 0.25 } },
      { expect: 'softness', equals: 0.5 },
      { expectText: READOUT, contains: '中等' },
      { eval: `root.querySelector('${READOUT}').dataset.hardness`, equals: 'mid' },
      { set: { target: slider('size'), value: 0.15 } },
      { expect: 'softness', equals: 0.3 },
      { expectText: READOUT, contains: '硬光' },
    ],
  },
  {
    name: '罗盘环：把灯从环的右侧拖到左侧，方位角 90° 变成 270°，方向键也能转',
    config: { initial: { azimuth: 90 } },
    lessonId: '3-1-five-variables',
    steps: [
      { expect: 'azimuth', equals: 90 },
      { expect: 'position', equals: 'right' },
      { expectText: READOUT, contains: '右侧光' },
      { eval: knobSide('右'), equals: true },
      { eval: `root.querySelector('${RING}').getAttribute('role')`, equals: 'slider' },

      // 真的用鼠标从环的右边拖到左边
      { drag: { from: [0.95, 0.5], to: [0.05, 0.5], target: RING, steps: 10 } },
      { eval: `Math.abs(${S}.azimuth - 270) <= 5`, equals: true },
      { expect: 'position', equals: 'left' },
      { expectText: READOUT, contains: '左侧光' },
      { eval: knobSide('左'), equals: true },
      // 灯的位置、方位滑杆、给读屏的值，三处是同一个方位角（拖动的落点可能差一两度，所以不写死 270）
      { eval: `root.querySelector('${KNOB}').dataset.azimuth === String(${S}.azimuth)`, equals: true },
      { eval: `root.querySelector('${slider('azimuth')}').value === String(${S}.azimuth)`, equals: true },
      { eval: `root.querySelector('${RING}').getAttribute('aria-valuenow') === String(${S}.azimuth)`, equals: true },
      { eval: stash('afterDrag'), equals: true },
      { screenshot: 'ring-left' },

      // 环上有焦点，方向键一次转 5°
      { eval: `document.activeElement === root.querySelector('${RING}')`, equals: true },
      { key: 'ArrowRight' },
      { eval: `${S}.azimuth === (window.__ll.afterDrag.azimuth + 5) % 360`, equals: true },
      { key: 'ArrowLeft' },
      { key: 'ArrowLeft' },
      { eval: `${S}.azimuth === (window.__ll.afterDrag.azimuth + 355) % 360`, equals: true },
      { key: 'PageUp' },
      { eval: `${S}.azimuth === (window.__ll.afterDrag.azimuth + 10) % 360`, equals: true },

      // 点环的正上方：逆光，灯跑到环心上方
      { drag: { from: [0.5, 0.12], to: [0.5, 0.12], target: RING } },
      { eval: `Math.abs(${S}.azimuth - 180) <= 3`, equals: true },
      { expect: 'position', equals: 'back' },
      { eval: knobSide('上'), equals: true },

      // 反过来，拉滑杆环上的灯也跟着走
      { set: { target: slider('azimuth'), value: 0 } },
      { expect: 'position', equals: 'front' },
      { eval: knobSide('下'), equals: true },
      { eval: `root.querySelector('${KNOB}').dataset.azimuth`, equals: '0' },
      { set: { target: slider('azimuth'), value: 359 } },
      { key: 'ArrowRight' },
      { expect: 'azimuth', equals: 4 },
      { eval: knobSide('右'), equals: true },
      { expectText: READOUT, contains: '顺光' },
    ],
  },
  {
    name: '旧配置的键被忽略，越界的值收回范围，卸掉再装上回到初始值',
    config: { initial: { lightX: 0.2, lightY: 0.1, hardness: 0.9, intensity: 1.4 } },
    lessonId: '3-1-five-variables',
    steps: [
      // 旧版的 lightX、lightY、hardness、intensity 没人读：全是新配置的缺省值
      { expect: 'azimuth', equals: 135 },
      { expect: 'elevation', equals: 30 },
      { expect: 'size', equals: 0.3 },
      { expect: 'power', equals: 1 },
      { expect: 'warmth', equals: 0 },
      { expect: 'fill', equals: 0 },
      { expect: 'softness', equals: 0.6 },
      { expect: 'subjectLuma', equals: 0.185 },
      { expect: 'position', equals: 'between' },
      // 没有 goals 就没有任务面板，也没有提示那一句
      { expectCount: '[data-role="goal-panel"]', equals: 0 },
      { expectCount: '.ll-prompt', equals: 0 },
      { eval: `root.querySelector('[data-role="light-view"]').width`, equals: 360 },
      { eval: `root.querySelector('[data-role="light-view"]').height`, equals: 270 },
      { eval: `getComputedStyle(root.querySelector('${RING}')).touchAction`, equals: 'none' },

      // 越界的值都收回到滑杆的范围里
      { set: { target: slider('power'), value: 5 } },
      { expect: 'power', equals: 1.6 },
      { set: { target: slider('elevation'), value: 120 } },
      { expect: 'elevation', equals: 90 },
      { set: { target: slider('size'), value: 2 } },
      { expect: 'size', equals: 1 },
      { expect: 'softness', equals: 1 },
      { set: { target: slider('fill'), value: -3 } },
      { expect: 'fill', equals: 0 },
      { set: { target: slider('warmth'), value: 7 } },
      { expect: 'warmth', equals: 1 },
      { eval: `root.querySelector('${valueLabel('warmth')}').textContent`, equals: '暖 +100%' },
      { set: { target: slider('warmth'), value: -1 } },
      { eval: `root.querySelector('${valueLabel('warmth')}').textContent`, equals: '冷 −100%' },
      { screenshot: 'extremes' },

      // 卸掉再装上：回到初始值，画面照样画出来
      { remount: true },
      { expect: 'azimuth', equals: 135 },
      { expect: 'power', equals: 1 },
      { expect: 'elevation', equals: 30 },
      { expect: 'size', equals: 0.3 },
      { expect: 'warmth', equals: 0 },
      { expect: 'subjectLuma', equals: 0.185 },
      { eval: `root.querySelectorAll('${RING}').length`, equals: 1 },
      { eval: `root.querySelectorAll('${KNOB}').length`, equals: 1 },
      { set: { target: slider('azimuth'), value: 0 } },
      { expect: 'backgroundLuma', equals: 0.915 },
      { expect: 'subjectLuma', equals: 0.608 },
    ],
  },
];

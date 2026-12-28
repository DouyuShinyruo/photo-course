// 相机实验室每个任务的“正解”和“反解”（重做 R01，docs/STAGES-2-6.md 4.3）。
// 试玩脚本把课文里的任务挂出来：按正解设置，任务必须通过；按反解设置，任务必须不通过（R-07-03）。
// 数值是主会话用引擎实跑核对过的；改了任务条件或场景，这里要跟着改。
//
// 结构：课文 id → [{ widget, mission, pass: { set, dial? }, fail: { set, dial? } }]
//   set   传给 setSettings 的相机状态（字段同 config.initial）
//   dial  设置之后再打的滚轮：[ 'main', 格数 ]，格数为负是往回打；可省略
export const MISSION_SOLUTIONS = {
  '1-2-aperture': [
    {
      widget: 'aperture-lab',
      mission: 'blur-bg',
      pass: { set: { mode: 'A', apertureLabel: 'f/4', iso: 100, isoAuto: false, ecSteps: 0 } },
      fail: { set: { mode: 'A', apertureLabel: 'f/22', iso: 100, isoAuto: false, ecSteps: 0 } },
    },
  ],
  '1-3-shutter': [
    {
      widget: 'shutter-lab',
      mission: 'freeze-walker',
      pass: { set: { mode: 'S', shutterLabel: '1/125', iso: 100, isoAuto: false, ecSteps: 0 } },
      // 曝光也对（f/22），但行人拖影 2.8 像素，不够清楚
      fail: { set: { mode: 'S', shutterLabel: '1/60', iso: 100, isoAuto: false, ecSteps: 0 } },
    },
  ],
  '1-4-iso': [
    {
      widget: 'iso-lab',
      mission: 'night-usable',
      // 这张夜景比标称的 EV4 暗约 1.3 挡：ISO 3200 时快门只有 1/10，要 6400 才到 1/20
      pass: { set: { mode: 'A', apertureLabel: 'f/4', iso: 6400, isoAuto: false, ecSteps: 0 } },
      fail: { set: { mode: 'A', apertureLabel: 'f/4', iso: 3200, isoAuto: false, ecSteps: 0 } },
    },
    {
      widget: 'iso-lab',
      mission: 'light-trails',
      pass: { set: { mode: 'S', shutterLabel: '1/8', iso: 800, isoAuto: false, ecSteps: 0 } },
      fail: { set: { mode: 'S', shutterLabel: '1/60', iso: 800, isoAuto: false, ecSteps: 0 } },
    },
  ],
  '1-6-modes': [
    {
      widget: 'modes-lab',
      mission: 'flexible-program',
      // P 挡在 EV12 下给 f/8；柔性程序往大光圈推 6 格到 f/4
      pass: { set: { mode: 'P', iso: 100, isoAuto: false, ecSteps: 0 }, dial: ['main', 6] },
      fail: { set: { mode: 'P', iso: 100, isoAuto: false, ecSteps: 0 } },
    },
  ],
  '1-7-metering': [
    {
      widget: 'white-wall-lab',
      mission: 'make-white-white',
      // 测光表把白墙压暗了 1.6 挡：+1 挡时曝光指示“对了”但墙还不够白，要到 +1.3 挡
      pass: { set: { mode: 'P', iso: 100, isoAuto: false, ecSteps: 4 } },
      fail: { set: { mode: 'P', iso: 100, isoAuto: false, ecSteps: 3 } },
    },
    {
      widget: 'backlit-lab',
      mission: 'lift-subject',
      pass: { set: { mode: 'P', iso: 100, isoAuto: false, ecSteps: 3 } },
      fail: { set: { mode: 'P', iso: 100, isoAuto: false, ecSteps: 0 } },
    },
    {
      widget: 'black-lab',
      mission: 'make-black-black',
      // 测光表把夜景提亮 1.67 挡：0 补偿是 +1.67，减 2.33 挡（7 格）是 −0.67、暗部溢出 0.14。
      // 能过的窗口是 −6 到 −8 格（−0.33/0.04、−0.67/0.14、−1.00/0.21），7 格在中间
      pass: { set: { mode: 'P', iso: 100, isoAuto: false, ecSteps: -7 } },
      // 不减：太亮（+1.67 挡）
      fail: { set: { mode: 'P', iso: 100, isoAuto: false, ecSteps: 0 } },
    },
    {
      widget: 'black-lab',
      mission: 'make-black-black',
      pass: { set: { mode: 'P', iso: 100, isoAuto: false, ecSteps: -7 } },
      // 压过头：−3 挡时暗部溢出 0.27，超过 0.25
      fail: { set: { mode: 'P', iso: 100, isoAuto: false, ecSteps: -9 } },
    },
  ],
  '1-9-manual-auto-iso': [
    {
      widget: 'm-auto-iso-lab',
      mission: 'lock-and-let-iso',
      pass: { set: { mode: 'M', apertureLabel: 'f/4', shutterLabel: '1/60', isoAuto: true, ecSteps: 0 } },
      fail: { set: { mode: 'M', apertureLabel: 'f/4', shutterLabel: '1/60', isoAuto: false, ecSteps: 0 } },
    },
  ],
};
// 阶段 2–6 的任务正解在各阶段的文件里（debug/mission-solutions-s<阶段号>.js，由写课文的任务校准后写），试玩脚本会自动合并。

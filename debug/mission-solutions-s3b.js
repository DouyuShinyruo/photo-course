// 阶段 3 后五课（3.6–3.10，任务 R24b）里相机实验室任务的“正解”和“反解”。结构照 debug/mission-solutions.js 文件头，
// 试玩脚本会自动合并（同名的课文 id 以这里为准：主文件里 3-7、3-8 的两条是课文写好之前预填的，数值已被这里的实测取代）。
// 数值是 2026-12-28 用 tools/calibrate-lab.mjs 在 night-street 上量出来的，每一条后面注着亮度、噪点、拖影。
// 3.6 的用光实验室、3.7 的取景裁切器走 goals（任务灯），不在这个表里；3.9、3.10 没有相机实验室。
//
// 结构：课文 id → [{ widget, mission, pass: { set, dial? }, fail: { set, dial? } }]
//   set   传给 setSettings 的相机状态（字段同 config.initial）
//   dial  设置之后再打的滚轮：[ 'main', 格数 ]，格数为负是往回打；可省略
export const SOLUTIONS = {
  '3-7-night-handheld': [
    {
      widget: 'night-lab',
      mission: 'night-handheld',
      // M 挡 f/4、1/30、自动 ISO，减 1.67 挡：ISO 3200，亮度 0.00，噪点 0.090，抖动 0。窗口正中。
      pass: { set: { mode: 'M', apertureLabel: 'f/4', shutterLabel: '1/30', iso: 100, isoAuto: true, ecSteps: -5 } },
      // 快门放到 1/15 秒：亮度 0.32，可“不慢于 1/30 秒”不过（shutterMax 0.035，1/15 是 0.0625 秒）。
      fail: { set: { mode: 'M', apertureLabel: 'f/4', shutterLabel: '1/15', iso: 100, isoAuto: true, ecSteps: -5 } },
    },
    {
      widget: 'night-lab',
      mission: 'night-handheld',
      // 规格卡给的解：减 1 挡。ISO 5000，亮度 +0.64，噪点 0.140。
      pass: { set: { mode: 'M', apertureLabel: 'f/4', shutterLabel: '1/30', iso: 100, isoAuto: true, ecSteps: -3 } },
      // 不减：ISO 10000，亮度 +1.64，噪点 0.278，发灰、噪点爆。
      fail: { set: { mode: 'M', apertureLabel: 'f/4', shutterLabel: '1/30', iso: 100, isoAuto: true, ecSteps: 0 } },
    },
    {
      widget: 'night-lab',
      mission: 'night-handheld',
      // 减 2.33 挡：ISO 2000，亮度 −0.68，噪点 0.057。窗口靠暗的那一头。
      pass: { set: { mode: 'M', apertureLabel: 'f/4', shutterLabel: '1/30', iso: 100, isoAuto: true, ecSteps: -7 } },
      // 减到 3 挡：ISO 1250，亮度 −1.36，比下限 −1.33 还黑一点。
      fail: { set: { mode: 'M', apertureLabel: 'f/4', shutterLabel: '1/30', iso: 100, isoAuto: true, ecSteps: -9 } },
    },
    {
      widget: 'night-lab',
      mission: 'night-handheld',
      pass: { set: { mode: 'M', apertureLabel: 'f/4', shutterLabel: '1/30', iso: 100, isoAuto: true, ecSteps: -5 } },
      // A 挡：亮度一样是 0.00，可挡位不是 M——快门是相机给的，任务要自己锁住快门。
      fail: { set: { mode: 'A', apertureLabel: 'f/4', shutterLabel: '1/60', iso: 100, isoAuto: true, ecSteps: -5 } },
    },
  ],
  '3-8-long-exposure': [
    {
      widget: 'trails-lab',
      mission: 'long-trails',
      // S 挡 1/8 秒、ISO 800：光圈 f/4，亮度 0.00，拖影 35，抖动 0。
      pass: { set: { mode: 'S', shutterLabel: '1/8', iso: 800, isoAuto: false, ecSteps: 0 } },
      // 1/60 秒：拖影 4.4，亮度 −3.00，车灯是两个点。
      fail: { set: { mode: 'S', shutterLabel: '1/60', iso: 800, isoAuto: false, ecSteps: 0 } },
    },
    {
      widget: 'trails-lab',
      mission: 'long-trails',
      pass: { set: { mode: 'S', shutterLabel: '1/8', iso: 800, isoAuto: false, ecSteps: 0 } },
      // 1/10 秒：亮度 −0.33 在线内，可拖影 27.8，差一点不到 30。
      fail: { set: { mode: 'S', shutterLabel: '1/10', iso: 800, isoAuto: false, ecSteps: 0 } },
    },
    {
      widget: 'trails-lab',
      mission: 'long-trails',
      // 靠栏杆的上限：0.5 秒、ISO 200。亮度 0.00，拖影 140。
      pass: { set: { mode: 'S', shutterLabel: '0.5"', iso: 200, isoAuto: false, ecSteps: 0 } },
      // 1 秒、ISO 100：亮度和拖影都行（0.00、280），可 1 秒超出了靠栏杆的半秒（shutterMax 0.5）。
      fail: { set: { mode: 'S', shutterLabel: '1"', iso: 100, isoAuto: false, ecSteps: 0 } },
    },
    {
      widget: 'trails-lab',
      mission: 'long-trails',
      // 1/4 秒、ISO 400：亮度 0.00，拖影 70。
      pass: { set: { mode: 'S', shutterLabel: '1/4', iso: 400, isoAuto: false, ecSteps: 0 } },
      // 快门一样、ISO 没降：相机只好把光圈收到 f/4.5，画面还是亮了 1.66 挡。
      fail: { set: { mode: 'S', shutterLabel: '1/4', iso: 1600, isoAuto: false, ecSteps: 0 } },
    },
  ],
};

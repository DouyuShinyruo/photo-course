// 阶段 2 课文里相机实验室任务的“正解”和“反解”（任务 R23，docs/STAGES-2-6.md 4.3、7.1 的 2.2 卡）。
// 试玩脚本会自动合并这个文件（node tools/playtest.mjs --missions）：按正解设置，任务必须通过；按反解设置，任务必须不通过。
//
// 数值是 2026-12-28 用 node tools/calibrate-lab.mjs 在 street-noon 上量的（A 挡、自动 ISO）：
//   f/4 背景模糊 0.85 px、f/5.6 0.43、f/8 0.12、f/10 起 0.00；0 补偿时亮度 +0.33 挡、抖动 0.00 px。
//   曝光补偿 +1 挡（ecSteps 3）时亮度 +1.33，超出 ±0.67；−1 挡时 −0.67，刚好压线。
// 不用 window-still：那个场景就算收到 f/22，背景模糊还有 1.57 px，“前后都清晰”永远做不到。
//
// 结构照 debug/mission-solutions.js 文件头：课文 id → [{ widget, mission, pass: { set, dial? }, fail: { set, dial? } }]
//   set   传给 setSettings 的相机状态（字段同 config.initial）
//   dial  设置之后再打的滚轮：[ 'main' | 'sub', 格数 ]，格数为负是往回打；可省略
export const SOLUTIONS = {
  '2-2-dof': [
    {
      widget: 'dof-lab',
      mission: 'front-to-back',
      // 正解：A 挡 f/16、自动 ISO、0 补偿 → 快门 1/100，背景模糊 0.00 px，亮度 +0.33，没有手抖
      pass: { set: { mode: 'A', apertureLabel: 'f/16', iso: 100, isoAuto: true, ecSteps: 0 } },
      // 反解一：光圈没收小。f/4 时背景模糊 0.85 px，“拍摄设置”和“前后都清晰”两条都不过
      fail: { set: { mode: 'A', apertureLabel: 'f/4', iso: 100, isoAuto: true, ecSteps: 0 } },
    },
    {
      widget: 'dof-lab',
      mission: 'front-to-back',
      pass: { set: { mode: 'A', apertureLabel: 'f/16', iso: 100, isoAuto: true, ecSteps: 0 } },
      // 反解二：光圈够了，但曝光补偿加了 1 挡，亮度 +1.33，“曝光偏差”不过
      fail: { set: { mode: 'A', apertureLabel: 'f/16', iso: 100, isoAuto: true, ecSteps: 3 } },
    },
    {
      widget: 'dof-lab',
      mission: 'front-to-back',
      // f/22 也算过：光圈条件写的是“不小于 f/16”
      pass: { set: { mode: 'A', apertureLabel: 'f/22', iso: 100, isoAuto: true, ecSteps: 0 } },
      // 反解三：挡位不对。P 挡下光圈由相机配，“拍摄设置”不过
      fail: { set: { mode: 'P', apertureLabel: 'f/16', iso: 100, isoAuto: true, ecSteps: 0 } },
    },
  ],
};

// 阶段 5 课文里相机实验室任务的“正解”和“反解”。结构照 debug/mission-solutions.js 文件头，试玩脚本会自动合并。
// 数值是 2026-12-28 用 tools/calibrate-lab.mjs 量出来的（场景 night-street，自动 ISO 的最小快门速度设成 1/4 秒，
// 28 mm 开着减震时手持 1/4 秒也端得住）。每组的 set 里都显式写上 autoIsoMinShutterLabel，不依赖挂载时的初始值。
//
// 结构：课文 id → [{ widget, mission, pass: { set, dial? }, fail: { set, dial? } }]
//   set   传给 setSettings 的相机状态（字段同 config.initial）
//   dial  设置之后再打的滚轮：[ 'main', 格数 ]，格数为负是往回打；可省略
export const SOLUTIONS = {
  '5-3-cityscape-night': [
    {
      widget: 'night-lab',
      mission: 'night-dark',
      // A 挡 f/8、自动 ISO、最小快门 1/4 秒：减 2 挡时 ISO 1250、亮度 −0.36 挡、噪点 0.050、高光溢出 0.004。
      // 能过的窗口是 −9 到 −6 格（亮度 −1.32 到 −0.36 挡；条件是 −1.5 到 −0.2）；−10 格亮度 −1.68 太暗，−5 格亮度 0.00 太亮。
      pass: { set: { mode: 'A', apertureLabel: 'f/8', iso: 100, isoAuto: true, ecSteps: -6, autoIsoMinShutterLabel: '1/4' } },
      // 只减 1 挡：亮度 +0.64 挡，夜被拍成了傍晚；ISO 2500，噪点 0.099 超过 0.09。
      fail: { set: { mode: 'A', apertureLabel: 'f/8', iso: 100, isoAuto: true, ecSteps: -3, autoIsoMinShutterLabel: '1/4' } },
    },
    {
      widget: 'night-lab',
      mission: 'stage-sharp',
      pass: { set: { mode: 'A', apertureLabel: 'f/8', iso: 100, isoAuto: true, ecSteps: -6, autoIsoMinShutterLabel: '1/4' } },
      // 光圈留在 f/4 没收小：settings 的“光圈不小于 f/8”不过。
      fail: { set: { mode: 'A', apertureLabel: 'f/4', iso: 100, isoAuto: true, ecSteps: -6, autoIsoMinShutterLabel: '1/4' } },
    },
  ],
};

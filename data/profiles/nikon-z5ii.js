// 尼康 Z5II 机身档案。所有数值取自尼康 Z5II 中文参考指南（2026-12-25 读取）。
// https://onlinemanual.nikonimglib.com/z5II/zh-cn/
// 每个刻度是 { v: 数值, label: 相机上的显示 }。顺序：快门从快到慢，其余从小到大。

// 快门速度刻度：1/8000 秒到 30 秒，1/3 EV 步长，共 55 格。顺序从快到慢。
// label 是相机上显示的标称值；v 是这一格真实的秒数，精确的 1/3 挡：每往慢一格 × 2^(1/3)。
// 所以显示 1/60 的那一格实际是 1/64 秒，显示 1/13 的那一格实际约 1/12.7 秒。曝光计算一律用 v。
const shutterLabels = [
  '1/8000', '1/6400', '1/5000', '1/4000',
  '1/3200', '1/2500', '1/2000', '1/1600',
  '1/1250', '1/1000', '1/800', '1/640',
  '1/500', '1/400', '1/320', '1/250',
  '1/200', '1/160', '1/125', '1/100',
  '1/80', '1/60', '1/50', '1/40',
  '1/30', '1/25', '1/20', '1/15',
  '1/13', '1/10', '1/8', '1/6',
  '1/5', '1/4', '0.3"', '0.4"', '0.5"', '0.6"',
  '0.8"', '1"', '1.3"', '1.6"', '2"',
  '2.5"', '3.2"', '4"', '5"', '6"',
  '8"', '10"', '13"', '15"', '20"',
  '25"', '30"',
];

// ISO 感光度：100 到 64000，1/3 EV 步长。用标称值。
const isoValues = [
  100, 125, 160, 200, 250, 320, 400, 500, 640, 800, 1000, 1250, 1600, 2000,
  2500, 3200, 4000, 5000, 6400, 8000, 10000, 12500, 16000, 20000, 25000,
  32000, 40000, 50000, 64000,
];

const ONE_SECOND = shutterLabels.indexOf('1"');

export const Z5II = Object.freeze({
  id: 'nikon-z5ii',
  model: 'Nikon Z5II',
  modes: Object.freeze(['P', 'S', 'A', 'M']),
  shutters: Object.freeze(shutterLabels.map((label, i) => Object.freeze({ v: 2 ** ((i - ONE_SECOND) / 3), label }))),
  isos: Object.freeze(isoValues.map((v) => Object.freeze({ v, label: String(v) }))),
  // 曝光补偿：-5 到 +5 EV，1/3 EV 步长，所以用“三分之一挡的步数”表示，范围 -15 到 +15。
  ec: Object.freeze({ minSteps: -15, maxSteps: 15 }),
  metering: Object.freeze([
    Object.freeze({ id: 'matrix', label: '矩阵测光' }),
    Object.freeze({ id: 'center', label: '中央重点测光' }),
    Object.freeze({ id: 'spot', label: '点测光' }),
    Object.freeze({ id: 'highlight', label: '亮部重点测光' }),
  ]),
  // 开机后的默认设定（课程用，不追求和相机出厂值一致）。
  defaults: Object.freeze({
    mode: 'P',
    apertureLabel: 'f/5.6',
    shutterLabel: '1/60',
    iso: 100,
    isoAuto: false,
    ecSteps: 0,
    metering: 'matrix',
    autoIsoMinShutterLabel: '1/30',
  }),
  // 拨盘分工（说明书“曝光”一节）。
  dials: Object.freeze({
    main: Object.freeze({ S: 'shutter', M: 'shutter', P: 'programShift', A: null }),
    sub: Object.freeze({ A: 'aperture', M: 'aperture', S: null, P: null }),
    holdIso: Object.freeze({ main: 'iso', sub: 'toggleAutoIso' }),
    holdEc: Object.freeze({ main: 'ec', sub: 'ec' }),
  }),
  // 机身减震约 4 挡（课程用的估计值，不是官方数字）。
  vrStops: 4,
  source: '尼康 Z5II 参考指南（中文），固件 1.00 版',
});

export const SHUTTERS = Z5II.shutters;
export const ISOS = Z5II.isos;

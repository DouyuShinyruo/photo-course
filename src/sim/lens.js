// 镜头与景深数学。纯函数，不依赖 DOM。距离单位是米，焦距单位是毫米。
// 公式是全画幅薄透镜的标准近似；数值示例见主计划附录 B。

import { log2 } from './exposure.js';

export const SENSOR = Object.freeze({
  widthMm: 36,
  heightMm: 24,
  cocMm: 0.03, // 弥散圆判据：传感器上小于它算“清晰”
  pixelsWide: 6048,
  pixelsHigh: 4032,
});

// 模糊半径的换算规则：弥散圆超过判据多少倍，就给多少像素的模糊。
// 以 480 像素宽的内部渲染为基准，最大不超过 maxPx。
export const BLUR = Object.freeze({ refWidth: 480, pxPerCocRatio: 0.6, maxPx: 32, thresholdRatio: 1 });

// 手持抖动：快门慢于“安全快门”（1/焦距，再算上机身减震）多少挡，就模糊多少像素。
export const HANDHELD = Object.freeze({ pxPerStop: 1.2 });

/** 超焦距（米）：对焦在这里，清晰范围从它的一半延伸到无穷远。 */
export function hyperfocalM(focalMm, aperture) {
  return (focalMm * focalMm) / (aperture * SENSOR.cocMm) / 1000;
}

/** 清晰范围。focusM 不小于超焦距时 farM 为 Infinity。 */
export function dofRange(focalMm, aperture, focusM) {
  const h = hyperfocalM(focalMm, aperture);
  return {
    hyperfocalM: h,
    nearM: (h * focusM) / (h + focusM),
    farM: focusM >= h ? Infinity : (h * focusM) / (h - focusM),
  };
}

/** 弥散圆直径（传感器上，毫米）。subjectM 为 Infinity 表示无穷远。 */
export function cocMm(focalMm, aperture, focusM, subjectM) {
  const f = focalMm;
  const s = focusM * 1000;
  const k = (f * f) / (aperture * (s - f));
  if (!Number.isFinite(subjectM)) return k;
  const d = subjectM * 1000;
  return (k * Math.abs(d - s)) / d;
}

/**
 * 某个距离上的物体在输出画面里的模糊半径（像素）。
 * outWidthPx 是输出画面的像素宽度，默认 480。
 */
export function blurRadiusPx(focalMm, aperture, focusM, subjectM, outWidthPx = BLUR.refWidth) {
  const ratio = cocMm(focalMm, aperture, focusM, subjectM) / SENSOR.cocMm;
  const r = Math.max(0, ratio - BLUR.thresholdRatio) * BLUR.pxPerCocRatio * (outWidthPx / BLUR.refWidth);
  return Math.min(BLUR.maxPx, r);
}

/** 安全快门（秒）：1/焦距，再放慢 vrStops 挡（每挡快门时间 ×2）。 */
export function safeShutterSeconds(focalMm, vrStops = 0) {
  return (1 / focalMm) * 2 ** vrStops;
}

/** 手持余量（挡）：安全快门比实际快门慢多少挡。正数表示还留有余量。放在稳固处时传 vrStops = Infinity。 */
export function shakeMarginStops(shutterSeconds, focalMm, vrStops = 0) {
  return -log2(shutterSeconds / safeShutterSeconds(focalMm, vrStops));
}

/** 手持三档结论（docs/STAGES-2-6.md D-44）：余量够一挡是稳，不到一挡是边缘，没有余量是会糊。 */
export function verdictOf(marginStops) {
  if (!(marginStops >= 0)) return 'bad';
  return marginStops >= 1 ? 'ok' : 'edge';
}

/** 手持时整帧的模糊半径（像素）。放在稳固处时传 vrStops = Infinity。 */
export function shakeBlurPx(shutterSeconds, focalMm, vrStops = 0) {
  const safe = safeShutterSeconds(focalMm, vrStops);
  if (!(safe > 0)) return 0;
  const over = log2(shutterSeconds / safe);
  return over > 0 ? Math.min(BLUR.maxPx, over * HANDHELD.pxPerStop) : 0;
}

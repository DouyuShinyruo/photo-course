// 直方图与画面统计。【契约已冻结】由任务 T04 实现，验收标准是 tests/histogram.test.js 全过。
// 纯函数，不依赖 DOM。凡是这里没写的行为都不要自己发明：先查 docs/EXECUTION.md，还没有就停下提问。
//
// ── 约定 ────────────────────────────────────────────────────────────────────
//   data 是 RGBA 的字节数组（ImageData.data 那种），长度 = width × height × 4。
//   luma 是编码亮度，0 到 255 的整数：y = round(0.2126 R + 0.7152 G + 0.0722 B)。
//   rect 是 [x, y, w, h] 归一化矩形，原点在左上角。用 rectPixels 换算像素范围。
//   直方图峰值归一到 1；没有像素时返回全 0。
//   曝光统计（exposureStats）里的分位数和均值都在 0 到 1 之间（luma / 255）。
//     第 p 分位数 = 排好序后第 floor(p × n) 个（从 0 数，不超过 n − 1）。n 是 0 时全部返回 0。
//   clippedHigh：R、G、B 三通道都 ≥ 250 的像素占比。
//   clippedLow ：R、G、B 三通道都 ≤ 5 的像素占比。
//   sharpness 和 noiseLevel 里，“边缘跳过”指矩形边缘一圈的像素不算（它们缺邻居）；
//     noiseLevel 的中位数 = 排好序后第 floor(n / 2) 个（从 0 数）。没有可算的像素时返回 0。

import { rectPixels } from './scene-model.js';

export const FULL_RECT = Object.freeze([0, 0, 1, 1]);

/** 单像素的编码亮度，0 到 255 的整数。 */
function lumaAt(data, i) {
  return Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
}

/** 亮度直方图，bins 个格子，峰值归一到 1。 */
export function luminanceHistogram(data, width, height, bins = 64, rect = FULL_RECT) {
  const out = new Array(bins).fill(0);
  if (!(bins > 0)) return out;
  const { x0, y0, x1, y1 } = rectPixels(rect, width, height);
  let max = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const l = lumaAt(data, (y * width + x) * 4);
      const b = Math.min(bins - 1, Math.floor((l * bins) / 256));
      out[b] += 1;
      if (out[b] > max) max = out[b];
    }
  }
  if (max === 0) return out.fill(0);
  for (let i = 0; i < bins; i++) out[i] /= max;
  return out;
}

/** RGB 三个通道各自的直方图，bins 个格子，各自峰值归一到 1。返回 { r, g, b }。 */
export function rgbHistograms(data, width, height, bins = 256, rect = FULL_RECT) {
  const r = new Array(bins).fill(0);
  const g = new Array(bins).fill(0);
  const b = new Array(bins).fill(0);
  if (!(bins > 0)) return { r, g, b };
  const { x0, y0, x1, y1 } = rectPixels(rect, width, height);
  let mr = 0;
  let mg = 0;
  let mb = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4;
      const ri = Math.min(bins - 1, Math.floor((data[i] * bins) / 256));
      const gi = Math.min(bins - 1, Math.floor((data[i + 1] * bins) / 256));
      const bi = Math.min(bins - 1, Math.floor((data[i + 2] * bins) / 256));
      r[ri] += 1;
      g[gi] += 1;
      b[bi] += 1;
      if (r[ri] > mr) mr = r[ri];
      if (g[gi] > mg) mg = g[gi];
      if (b[bi] > mb) mb = b[bi];
    }
  }
  if (mr > 0) for (let i = 0; i < bins; i++) r[i] /= mr;
  if (mg > 0) for (let i = 0; i < bins; i++) g[i] /= mg;
  if (mb > 0) for (let i = 0; i < bins; i++) b[i] /= mb;
  return { r, g, b };
}

/** { mean, p1, p50, p99, clippedHigh, clippedLow }，都是 0 到 1。 */
export function exposureStats(data, width, height, rect = FULL_RECT) {
  const { x0, y0, x1, y1 } = rectPixels(rect, width, height);
  const n = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
  if (n === 0) return { mean: 0, p1: 0, p50: 0, p99: 0, clippedHigh: 0, clippedLow: 0 };
  const sorted = new Uint8Array(n);
  let sum = 0;
  let high = 0;
  let low = 0;
  let k = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4;
      const l = lumaAt(data, i);
      sorted[k++] = l;
      sum += l;
      if (data[i] >= 250 && data[i + 1] >= 250 && data[i + 2] >= 250) high++;
      if (data[i] <= 5 && data[i + 1] <= 5 && data[i + 2] <= 5) low++;
    }
  }
  sorted.sort();
  const q = (p) => sorted[Math.min(n - 1, Math.floor(p * n))] / 255;
  return {
    mean: sum / n / 255,
    p1: q(0.01),
    p50: q(0.5),
    p99: q(0.99),
    clippedHigh: high / n,
    clippedLow: low / n,
  };
}

/** 矩形内的平均 luma，0 到 1。 */
export function meanLuma(data, width, height, rect = FULL_RECT) {
  const { x0, y0, x1, y1 } = rectPixels(rect, width, height);
  const n = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
  if (n === 0) return 0;
  let sum = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) sum += lumaAt(data, (y * width + x) * 4);
  }
  return sum / n / 255;
}

/**
 * 矩形内的清晰度：每个像素 luma 的拉普拉斯算子绝对值的平均（0 到 255 尺度）。
 * 拉普拉斯 = 上下左右四个邻居之和 − 4 × 自己。画面边缘的像素跳过。
 * 没有可算的像素时返回 0。
 */
export function sharpness(data, width, height, rect = FULL_RECT) {
  const { x0, y0, x1, y1 } = rectPixels(rect, width, height);
  if (x1 - x0 < 3 || y1 - y0 < 3) return 0;
  let sum = 0;
  let n = 0;
  for (let y = y0 + 1; y < y1 - 1; y++) {
    for (let x = x0 + 1; x < x1 - 1; x++) {
      const c = lumaAt(data, (y * width + x) * 4);
      const up = lumaAt(data, ((y - 1) * width + x) * 4);
      const down = lumaAt(data, ((y + 1) * width + x) * 4);
      const left = lumaAt(data, (y * width + x - 1) * 4);
      const right = lumaAt(data, (y * width + x + 1) * 4);
      sum += Math.abs(up + down + left + right - 4 * c);
      n++;
    }
  }
  return n > 0 ? sum / n : 0;
}

/**
 * 矩形内的噪点水平：每个像素与“上下左右四邻居均值”之差的绝对值，取中位数（0 到 255 尺度）。
 * 画面边缘的像素跳过。没有可算的像素时返回 0。
 */
export function noiseLevel(data, width, height, rect = FULL_RECT) {
  const { x0, y0, x1, y1 } = rectPixels(rect, width, height);
  if (x1 - x0 < 3 || y1 - y0 < 3) return 0;
  const n = (x1 - x0 - 2) * (y1 - y0 - 2);
  const diffs = new Float32Array(n);
  let k = 0;
  for (let y = y0 + 1; y < y1 - 1; y++) {
    for (let x = x0 + 1; x < x1 - 1; x++) {
      const c = lumaAt(data, (y * width + x) * 4);
      const mean4 =
        (lumaAt(data, ((y - 1) * width + x) * 4) +
          lumaAt(data, ((y + 1) * width + x) * 4) +
          lumaAt(data, (y * width + x - 1) * 4) +
          lumaAt(data, (y * width + x + 1) * 4)) /
        4;
      diffs[k++] = Math.abs(c - mean4);
    }
  }
  diffs.sort();
  return diffs[Math.floor(n / 2)];
}

/** 高光警告蒙版：三通道都 ≥ 250 的像素为 1。长度 = width × height。 */
export function highlightMask(data, width, height) {
  const out = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    if (data[p] >= 250 && data[p + 1] >= 250 && data[p + 2] >= 250) out[i] = 1;
  }
  return out;
}

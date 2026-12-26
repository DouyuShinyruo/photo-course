// 直方图与画面统计的契约测试。【不许修改】任务 T04 的验收标准：本文件全过。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  luminanceHistogram, rgbHistograms, exposureStats, meanLuma, sharpness, noiseLevel, highlightMask,
} from '../src/sim/histogram.js';

const near = (actual, expected, tol, msg = '') =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg} 期望 ${expected} ±${tol}，实际 ${actual}`);
const sum = (arr) => arr.reduce((a, b) => a + b, 0);

function make(w, h, fn) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = fn(x, y);
      const i = (y * w + x) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  }
  return d;
}

const gray = (v) => () => [v, v, v];

test('T04-01 亮度直方图：峰值归一到 1', () => {
  const h = luminanceHistogram(make(4, 4, gray(118)), 4, 4, 8);
  assert.equal(h.length, 8);
  assert.ok(Math.abs(h[3] - 1) < 1e-6, 'luma 118 落在第 3 格');
  near(sum(h), 1, 1e-6);
  const two = luminanceHistogram(make(4, 2, (x) => (x < 2 ? [0, 0, 0] : [255, 255, 255])), 4, 2, 4);
  near(two[0], 1, 1e-6);
  near(two[3], 1, 1e-6);
  near(two[1] + two[2], 0, 1e-6);
  const one = luminanceHistogram(make(2, 2, gray(200)), 2, 2, 1);
  near(one[0], 1, 1e-6);
});

test('T04-02 RGB 直方图各自归一', () => {
  const { r, g, b } = rgbHistograms(make(2, 2, () => [255, 0, 0]), 2, 2, 256);
  near(r[255], 1, 1e-6);
  near(sum(r), 1, 1e-6);
  // 绿、蓝通道全是 0，所以全部落在第 0 格
  near(g[0], 1, 1e-6);
  near(sum(g), 1, 1e-6);
  near(b[0], 1, 1e-6);
  near(sum(b), 1, 1e-6);
  assert.equal(r.length, 256);
});

test('T04-03 曝光统计', () => {
  const white = exposureStats(make(4, 4, gray(255)), 4, 4);
  near(white.mean, 1, 1e-9);
  assert.equal(white.clippedHigh, 1);
  assert.equal(white.clippedLow, 0);
  assert.equal(white.p1, 1);
  assert.equal(white.p50, 1);
  assert.equal(white.p99, 1);
  const black = exposureStats(make(4, 4, gray(0)), 4, 4);
  near(black.mean, 0, 1e-9);
  assert.equal(black.clippedLow, 1);
  assert.equal(black.clippedHigh, 0);
  const almost = exposureStats(make(4, 4, gray(6)), 4, 4);
  assert.equal(almost.clippedLow, 0, '6 大于 5，不算压黑');
  const half = make(4, 2, (x) => (x < 2 ? [0, 0, 0] : [255, 255, 255]));
  const all = exposureStats(half, 4, 2);
  near(all.mean, 0.5, 1e-9);
  assert.equal(all.clippedHigh, 0.5);
  assert.equal(all.clippedLow, 0.5);
  const right = exposureStats(half, 4, 2, [0.5, 0, 0.5, 1]);
  near(right.mean, 1, 1e-9);
  assert.equal(right.clippedHigh, 1);
  assert.equal(right.clippedLow, 0);
  const ramp = exposureStats(make(256, 1, (x) => [x, x, x]), 256, 1);
  assert.ok(ramp.p1 < 0.05, `p1=${ramp.p1}`);
  assert.ok(ramp.p99 > 0.95, `p99=${ramp.p99}`);
  assert.ok(Math.abs(ramp.p50 - 0.5) < 0.05, `p50=${ramp.p50}`);
  near(ramp.mean, 0.5, 0.01);
});

test('T04-04 矩形内的平均亮度', () => {
  const d = make(4, 2, (x) => (x < 2 ? [255, 255, 255] : [0, 0, 0]));
  near(meanLuma(d, 4, 2, [0, 0, 0.5, 1]), 1, 1e-9);
  near(meanLuma(d, 4, 2, [0.5, 0, 0.5, 1]), 0, 1e-9);
  near(meanLuma(d, 4, 2), 0.5, 1e-9);
});

test('T04-05 清晰度：拉普拉斯绝对值的平均', () => {
  near(sharpness(make(8, 8, gray(90)), 8, 8), 0, 1e-9, '纯色没有边缘');
  const stripes = (x) => (x % 2 === 0 ? [255, 255, 255] : [0, 0, 0]);
  near(sharpness(make(8, 8, stripes), 8, 8), 510, 1e-6, '黑白竖条纹');
  near(sharpness(make(8, 8, stripes), 8, 8, [0.25, 0.25, 0.5, 0.5]), 510, 1e-6, '小矩形里同样是条纹');
  assert.ok(sharpness(make(8, 8, (x) => [x * 30, x * 30, x * 30]), 8, 8) < 1, '平滑渐变几乎没有边缘');
  near(sharpness(make(8, 8, stripes), 8, 8, [0.5, 0, 0, 1]), 0, 1e-9, '矩形太窄，没有可算的像素');
});

test('T04-06 噪点水平：与四邻域均值之差的中位数', () => {
  near(noiseLevel(make(6, 6, gray(128)), 6, 6), 0, 1e-9);
  near(noiseLevel(make(3, 3, (x, y) => (x === 1 && y === 1 ? [200, 200, 200] : [128, 128, 128])), 3, 3), 72, 1e-6);
  near(noiseLevel(make(5, 5, (x, y) => (x === 2 && y === 2 ? [200, 200, 200] : [128, 128, 128])), 5, 5), 18, 1e-6);
});

test('T04-07 高光警告蒙版', () => {
  const d = new Uint8ClampedArray([
    250, 250, 250, 255, 249, 250, 251, 255, 255, 255, 248, 255, 255, 255, 255, 255,
  ]);
  const m = highlightMask(d, 4, 1);
  assert.equal(m.length, 4);
  assert.deepEqual([...m], [1, 0, 0, 1]);
});

test('T04-08 空矩形不报错，统计为 0', () => {
  const d = make(4, 4, gray(200));
  assert.equal(sum(luminanceHistogram(d, 4, 4, 8, [1, 1, 0, 0])), 0);
  near(meanLuma(d, 4, 4, [1, 1, 0, 0]), 0, 1e-9);
});

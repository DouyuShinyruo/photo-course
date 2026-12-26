// 场景模型的契约测试。【不许修改】任务 T03 的验收标准：本文件全过。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateScene, displayLinearToRadiance, radianceBufferFromImage, meterEV100,
  depthToMeters, sliceIndex, sliceDepthM, depthSlices, inRect, rectPixels, METER,
} from '../src/sim/scene-model.js';
import { toneCurve, TONE, srgbToLinear } from '../src/sim/exposure.js';

const near = (actual, expected, tol, msg = '') =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg} 期望 ${expected} ±${tol}，实际 ${actual}`);

const scene = (extra = {}) => ({
  id: 'test-scene', title: '测试场景', ev100: 12, focalLength: 50, focusDistanceM: 4,
  depthRangeM: [1.5, 60], base: 'test.jpg',
  license: { author: '测试作者', source: 'https://example.org/a', license: 'CC0', accessed: '2026-12-25' },
  ...extra,
});

const grid = (w, h, fn) => {
  const r = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) r[y * w + x] = fn(x, y);
  return r;
};

test('T03-01 displayLinearToRadiance：0.18 对应中灰 1，1 对应白点', () => {
  near(displayLinearToRadiance(0.18), 1, 1e-6);
  near(displayLinearToRadiance(1), 2 ** TONE.whiteStops, 1e-6);
  assert.equal(displayLinearToRadiance(0), 0);
  let prev = -1;
  for (let l = 0; l <= 1; l += 0.02) {
    const r = displayLinearToRadiance(l);
    assert.ok(r >= prev);
    prev = r;
  }
});

test('T03-02 照片亮度还原成场景亮度后，再过色调曲线能回到原值', () => {
  for (const l of [0.05, 0.18, 0.5, 0.9]) {
    near(toneCurve(displayLinearToRadiance(l)), l, 2e-3, `l=${l}`);
  }
});

test('T03-03 radianceBufferFromImage', () => {
  const px = (r, g, b) => [r, g, b, 255];
  const data = new Uint8ClampedArray([...px(0, 0, 0), ...px(255, 255, 255), ...px(118, 118, 118), ...px(255, 0, 0)]);
  const r = radianceBufferFromImage(data, 2, 2);
  assert.equal(r.length, 4);
  near(r[0], 0, 1e-9);
  near(r[1], 2 ** TONE.whiteStops, 1e-6);
  near(r[2], 1, 0.02, 'sRGB 118 约等于中灰');
  near(r[3], 0.2126 / TONE.midGrayLinear, 0.01, '纯红的线性亮度是 0.2126');
});

test('T03-04 亮度处处为 1 的场景，四种测光都给出 scene.ev100', () => {
  const uniform = grid(10, 10, () => 1);
  for (const m of ['matrix', 'center', 'spot', 'highlight']) {
    near(meterEV100(uniform, 10, 10, scene(), m), 12, 1e-9, m);
  }
  assert.throws(() => meterEV100(uniform, 10, 10, scene(), 'guess'));
});

test('T03-05 矩阵测光是全画面平均', () => {
  const g = grid(10, 10, (x) => (x < 5 ? 0.25 : 4));
  near(meterEV100(g, 10, 10, scene(), 'matrix'), 12 + Math.log2(2.125), 1e-9);
});

test('T03-06 中央重点、点测光、亮部重点', () => {
  const g = grid(40, 40, (x, y) => (x >= 10 && x < 30 && y >= 10 && y < 30 ? 16 : 1));
  const matrixMean = (16 * 400 + 1200) / 1600;
  near(meterEV100(g, 40, 40, scene(), 'center'), 12 + Math.log2(0.75 * 16 + 0.25 * matrixMean), 1e-9);
  near(meterEV100(g, 40, 40, scene(), 'spot'), 16, 1e-9, '默认圆心在画面中央的亮块里');
  near(meterEV100(g, 40, 40, scene(), 'spot', { x: 0.05, y: 0.5 }), 12, 1e-9, '圆心挪到暗处');
  near(meterEV100(g, 40, 40, scene(), 'highlight'), 16, 1e-9);
  assert.equal(METER.centerWeight, 0.75);
});

test('T03-07 亮部重点在亮度全部相同时等于该亮度', () => {
  const g = grid(5, 5, () => 3);
  near(meterEV100(g, 5, 5, scene(), 'highlight'), 12 + Math.log2(3), 1e-9);
  const tiny = new Float32Array([2]);
  near(meterEV100(tiny, 1, 1, scene(), 'highlight'), 13, 1e-9, '至少取 1 个像素');
});

test('T03-08 depthToMeters：0 最远，255 最近，中间按几何级数', () => {
  assert.equal(depthToMeters(0, scene()), 60);
  assert.equal(depthToMeters(255, scene()), 1.5);
  near(depthToMeters(127.5, scene()), Math.sqrt(1.5 * 60), 1e-9);
  assert.ok(depthToMeters(200, scene()) < depthToMeters(100, scene()));
});

test('T03-09 sliceIndex：0 号片最远', () => {
  assert.equal(sliceIndex(0, 6), 0);
  assert.equal(sliceIndex(42, 6), 0);
  assert.equal(sliceIndex(43, 6), 1);
  assert.equal(sliceIndex(255, 6), 5);
  assert.equal(sliceIndex(255, 4), 3);
  assert.equal(sliceIndex(191, 4), 2);
  assert.equal(sliceIndex(192, 4), 3);
});

test('T03-10 sliceDepthM：首尾两段锚在 0 和 255，中间用正中间的深度值', () => {
  const s = scene();
  for (const n of [4, 6]) {
    for (let k = 0; k < n; k++) {
      const d = k === 0 ? 0 : k === n - 1 ? 255 : (k + 0.5) * (256 / n) - 0.5;
      near(sliceDepthM(k, n, s), depthToMeters(d, s), 1e-9);
    }
  }
  assert.equal(sliceDepthM(0, 6, s), s.depthRangeM[1], '最远的一段就是 depthRangeM[1]');
  assert.equal(sliceDepthM(5, 6, s), s.depthRangeM[0], '最近的一段就是 depthRangeM[0]');
});

test('T03-11 depthSlices：每个像素只属于一片，由远到近；没有深度图时只有一片', () => {
  const depth = new Uint8Array([0, 85, 170, 255]);
  const masks = depthSlices(depth, 4, 1, scene({ slices: 4 }));
  assert.equal(masks.length, 4);
  masks.forEach((m, k) => {
    assert.equal(m.length, 4);
    assert.deepEqual([...m], [0, 0, 0, 0].map((_, i) => (i === k ? 1 : 0)));
  });
  const single = depthSlices(null, 4, 2, scene({ slices: 4 }));
  assert.equal(single.length, 1);
  assert.deepEqual([...single[0]], new Array(8).fill(1));
});

test('T03-12 矩形换算：含头不含尾，钳在画面内', () => {
  const rect = [0.5, 0, 0.5, 1];
  assert.deepEqual(rectPixels(rect, 10, 4), { x0: 5, y0: 0, x1: 10, y1: 4 });
  assert.equal(inRect(0.6, 0.5, rect), true);
  assert.equal(inRect(0.5, 0.5, rect), true);
  assert.equal(inRect(0.4, 0.5, rect), false);
  assert.equal(inRect(1.0, 0.5, rect), false);
  assert.deepEqual(rectPixels([0.8, 0.8, 0.5, 0.5], 10, 4), { x0: 8, y0: 3, x1: 10, y1: 4 });
});

test('T03-13 validateScene：合法返回空数组，缺项和非法值各有报错', () => {
  assert.deepEqual(validateScene(scene()), []);
  const bad = (extra, word) => {
    const errors = validateScene(scene(extra));
    assert.ok(errors.length > 0, '应当报错：' + JSON.stringify(extra));
    if (word) assert.ok(errors.some((e) => e.includes(word)), `报错里应当提到 ${word}：${errors.join('；')}`);
  };
  bad({ id: 'Bad Id' }, 'id');
  bad({ license: undefined }, 'license');
  bad({ license: { author: '', source: 's', license: 'CC0', accessed: '2026-12-25' } }, 'license');
  bad({ focalLength: 200 }, 'focalLength');
  bad({ focusDistanceM: 0.1 }, 'focusDistanceM');
  bad({ depthRangeM: [60, 1.5] }, 'depthRangeM');
  bad({ slices: 1 }, 'slices');
  bad({ moving: { path: 'linear-x' } }, 'moving');
  bad({ moving: { speedPxPerSec: 100, path: 'linear-x', gain: 0 } }, 'moving');
  bad({ moving: { speedPxPerSec: 100, path: 'linear-x', gain: -2 } }, 'moving');
  bad({ moving: { speedPxPerSec: 100, path: 'linear-x', gain: '8' } }, 'moving');
  bad({ regions: { subject: [0.1, 0.2, 0.3] } }, 'regions');
  bad({ base: 'note.txt' }, 'base');
});

// 镜头与景深数学的单元测试。由主智能体编写，不许改。
// 2026-12-26 经负责人同意：修正“安全快门 + 减震”方向（减震四挡 = 安全快门可再慢四挡，×16）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SENSOR, BLUR, hyperfocalM, dofRange, cocMm, blurRadiusPx, safeShutterSeconds, shakeBlurPx,
} from '../src/sim/lens.js';

const near = (actual, expected, tol, msg = '') =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg} 期望 ${expected} ±${tol}，实际 ${actual}`);

test('超焦距', () => {
  near(hyperfocalM(50, 4), 20.83, 0.01);
  near(hyperfocalM(24, 11), 1.745, 0.002);
  near(hyperfocalM(120, 4), 120, 0.05);
});

test('清晰范围：120mm f/4 对焦 2 米只有六七厘米', () => {
  const r = dofRange(120, 4, 2);
  near(r.nearM, 1.967, 0.001);
  near(r.farM, 2.034, 0.001);
  near(r.farM - r.nearM, 0.067, 0.002);
});

test('对焦在超焦距时远界是无穷远', () => {
  assert.equal(dofRange(24, 11, 1.75).farM, Infinity);
  near(dofRange(24, 11, 1.75).nearM, 0.873, 0.002);
  assert.ok(Number.isFinite(dofRange(24, 11, 1.7).farM), '略小于超焦距时远界有限');
  assert.equal(dofRange(50, 8, 10.5).farM, Infinity);
  near(dofRange(50, 8, 10.4).farM, 6500, 1, '略小于超焦距时远界有限');
  assert.ok(Number.isFinite(dofRange(50, 8, 3).farM));
});

test('弥散圆：主体 3 米、背景 20 米', () => {
  near(cocMm(50, 4, 3, 20), 0.18, 0.003);
  near(cocMm(120, 4, 3, 20), 1.0625, 0.002);
  near(cocMm(24, 4, 3, 20), 0.0411, 0.002);
  near(cocMm(24, 4, 0.35, 3), 0.39, 0.01, '24mm 贴近拍也有虚化');
  near(cocMm(50, 4, 3, Infinity), 0.2119, 0.001);
  near(cocMm(50, 4, 3, 3), 0, 1e-9, '对焦面上没有弥散');
});

test('模糊半径：按弥散圆倍数换算成像素，上限 32', () => {
  near(blurRadiusPx(50, 4, 3, 20), 3.0, 0.1);
  near(blurRadiusPx(120, 4, 3, 20), 20.6, 0.3, '长焦端背景重度虚化');
  assert.ok(blurRadiusPx(120, 4, 3, Infinity, 2000) <= BLUR.maxPx, '封顶');
  near(blurRadiusPx(24, 4, 3, 20), 0.22, 0.05);
  assert.equal(blurRadiusPx(50, 4, 3, 3.05), 0, '判据以内算清晰');
  near(blurRadiusPx(50, 4, 3, 20, 960), 6.0, 0.2, '随输出宽度放大');
  assert.ok(blurRadiusPx(50, 16, 3, 20) < blurRadiusPx(50, 4, 3, 20), '收小光圈背景更清楚');
});

test('光圈越小景深越大', () => {
  const wide = dofRange(50, 4, 3);
  const narrow = dofRange(50, 8, 3);
  assert.ok(narrow.farM - narrow.nearM > wide.farM - wide.nearM);
});

test('安全快门与手持抖动', () => {
  assert.equal(safeShutterSeconds(50), 0.02);
  near(safeShutterSeconds(50, 4), 0.32, 1e-12, '减震四挡 = 快门可再慢四挡（×16）');
  assert.equal(shakeBlurPx(1 / 60, 50), 0, '1/60 比 1/50 快，不抖');
  near(shakeBlurPx(1 / 8, 50), Math.log2(6.25) * 1.2, 1e-9);
  assert.equal(shakeBlurPx(1 / 8, 50, 4), 0, '开四挡减震后 1/8 秒已经稳得住');
  near(shakeBlurPx(1, 50, 4), Math.log2(1 / 0.32) * 1.2, 1e-9, '四挡减震后的慢门');
  assert.equal(shakeBlurPx(30, 50, Infinity), 0, '放在稳固处不抖');
  assert.ok(shakeBlurPx(1 / 2, 50, 0) > shakeBlurPx(1 / 8, 50, 0), '没有减震时快门越慢越抖');
});

test('传感器参数是 Z5II 的', () => {
  assert.equal(SENSOR.widthMm, 36);
  assert.equal(SENSOR.heightMm, 24);
  assert.equal(SENSOR.pixelsWide, 6048);
  assert.equal(SENSOR.pixelsHigh, 4032);
});

// 曝光数学的单元测试。这些用例由主智能体编写，是实现的地基，不许改。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evOfSetting, ev100OfSetting, lightStops, brightnessStops, shutterForEv, apertureForEv,
  nearestIndex, snapToThird, TONE, toneCurve, toneCurveInverse, shadowStopsForIso, buildToneLut,
  photons, noiseSigma, linearToSrgb, srgbToLinear, formatThird, createRng, log2,
} from '../src/sim/exposure.js';

const near = (actual, expected, tol, msg = '') =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg} 期望 ${expected} ±${tol}，实际 ${actual}`);

test('evOfSetting：阳光十六法则 f/16 1/125 约等于 EV15', () => {
  near(evOfSetting(16, 1 / 125), 14.97, 0.01);
  near(evOfSetting(2.8, 1 / 60), 8.878, 0.005);
});

test('ev100OfSetting：按 ISO 折算', () => {
  near(ev100OfSetting(16, 1 / 125, 100), 14.966, 0.01);
  near(ev100OfSetting(16, 1 / 500, 400), 14.966, 0.01);
});

test('进光量：与 ISO 无关；f/16 1/125 在 EV15 场景里约等于 0', () => {
  near(lightStops(16, 1 / 125, 15), 0.03, 0.05);
});

test('亮度 = 进光量 + ISO 增益', () => {
  near(brightnessStops(16, 1 / 125, 400, 15), 2.03, 0.05, 'ISO 400 用 ISO 100 的设定会过曝两挡');
  near(brightnessStops(16, 1 / 500, 400, 15), 0.03, 0.05, '快两挡后恢复恰当');
  near(brightnessStops(5.6, 1 / 60, 200, 12) - brightnessStops(5.6, 1 / 60, 100, 12), 1, 1e-9, 'ISO 翻一挡');
  near(brightnessStops(8, 1 / 60, 100, 12) - brightnessStops(4, 1 / 60, 100, 12), -2, 1e-9, '光圈收两挡');
});

test('shutterForEv 和 apertureForEv', () => {
  assert.equal(shutterForEv(16, 15), 1 / 128);
  near(apertureForEv(1 / 125, 15), 16.19, 0.01);
});

test('nearestIndex 按比值找最近的刻度', () => {
  assert.equal(nearestIndex([4, 5.6, 8, 11], 6), 1);
  assert.equal(nearestIndex([100, 200, 400], 250), 1);
  assert.equal(nearestIndex([100, 200, 400], 260), 1);
  assert.equal(nearestIndex([100, 200, 400], 290), 2);
  assert.equal(nearestIndex([4, 4.5, 5], 0.1), 0);
  assert.equal(nearestIndex([4, 4.5, 5], 99), 2);
});

test('snapToThird 取到三分之一挡，且不产生 -0', () => {
  assert.equal(snapToThird(0.12), 0);
  assert.ok(Object.is(snapToThird(-0.1), 0));
  near(snapToThird(0.2), 1 / 3, 1e-9);
  near(snapToThird(-0.2), -1 / 3, 1e-9);
  near(snapToThird(2.99), 3, 1e-9);
});

test('toneCurve：中灰是 0.18，拐点和白点的值', () => {
  near(toneCurve(1), 0.18, 1e-12);
  near(toneCurve(2 ** TONE.kneeStops), 0.18 * 2 ** 1.5, 1e-9);
  assert.equal(toneCurve(2 ** TONE.whiteStops), 1);
  assert.equal(toneCurve(1000), 1);
  assert.equal(toneCurve(0), 0);
  assert.equal(toneCurve(-1), 0);
  assert.equal(toneCurve(2 ** -6), 0, '黑点以下');
});

test('toneCurve 单调不减', () => {
  let prev = -1;
  for (let u = -6; u <= 3; u += 0.05) {
    const l = toneCurve(2 ** u);
    assert.ok(l >= prev - 1e-9, `在 ${u} 挡处下降`);
    prev = l;
  }
});

test('toneCurve 在拐点斜率连续，在白点处平滑', () => {
  const slopeAt = (u) => (toneCurve(2 ** (u + 0.01)) - toneCurve(2 ** (u - 0.01))) / 0.02;
  const before = slopeAt(TONE.kneeStops - 0.02);
  const after = slopeAt(TONE.kneeStops + 0.02);
  assert.ok(after / before > 0.8 && after / before < 1.2, `拐点斜率不连续：${before} → ${after}`);
  assert.ok(slopeAt(TONE.whiteStops - 0.01) < 0.1, '白点附近应当接近水平');
});

test('ISO 升高，黑点上移', () => {
  assert.equal(shadowStopsForIso(100), 5.5);
  near(shadowStopsForIso(6400), 2.2, 1e-9);
  assert.equal(shadowStopsForIso(25600), 1.5, '最多抬到 1.5 挡');
  assert.ok(toneCurve(2 ** -3) > 0, 'ISO 100 时 -3 挡还有细节');
  assert.equal(toneCurve(2 ** -3, shadowStopsForIso(6400)), 0, 'ISO 6400 时 -3 挡压黑');
  near(toneCurve(1, shadowStopsForIso(6400)), 0.18, 1e-12, '中灰不受 ISO 影响');
});

test('toneCurveInverse 与 toneCurve 互逆', () => {
  near(toneCurveInverse(0.18), 1, 1e-6);
  assert.equal(toneCurveInverse(0), 0);
  near(toneCurveInverse(1), 2 ** TONE.whiteStops, 1e-6);
  for (const x of [0.05, 0.2, 0.5, 1, 2, 4, 5.5]) {
    near(toneCurveInverse(toneCurve(x)) / x, 1, 2e-3, `往返 x=${x}`);
  }
});

test('buildToneLut 与 toneCurve 的误差小于 0.002', () => {
  const lut = buildToneLut();
  assert.equal(lut.eval(0), 0);
  assert.equal(lut.eval(100), 1);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 500; i++) {
    const x = 2 ** (-6 + rnd() * 8);
    assert.ok(Math.abs(lut.eval(x) - toneCurve(x)) < 0.002, `LUT 误差过大 x=${x}`);
  }
});

test('噪点：进光越少越大，ISO 越高越大', () => {
  assert.equal(photons(1, 0), 4096);
  near(noiseSigma(1, photons(1, 0), 100), Math.hypot(1 / 64, 0.003), 1e-6, 'ISO 100 正确曝光');
  const clean = noiseSigma(1, photons(1, 0), 100);
  const highIso = noiseSigma(1, photons(1, -6), 6400);
  assert.ok(highIso / clean > 6, `ISO 6400 的噪点应明显更大：${clean} → ${highIso}`);
  assert.ok(noiseSigma(1, 1024, 100) > noiseSigma(1, 4096, 100), '同一 ISO 下光子更少噪点更大');
  near(noiseSigma(0.001, 1, 6400), Math.hypot(0.001, 0.024), 1e-4, '读出噪声随 ISO 翻倍');
  assert.equal(noiseSigma(0, 0, 100), 0.003);
});

test('sRGB 线性化与编码互逆', () => {
  near(linearToSrgb(0.18), 0.4614, 1e-3);
  near(srgbToLinear(linearToSrgb(0.3)), 0.3, 1e-9);
  assert.equal(linearToSrgb(0), 0);
  assert.equal(linearToSrgb(1), 1);
});

test('formatThird：尼康风格的三分之一挡文本', () => {
  assert.equal(formatThird(0), '0');
  assert.equal(formatThird(1), '+0.3');
  assert.equal(formatThird(2), '+0.7');
  assert.equal(formatThird(3), '+1');
  assert.equal(formatThird(4), '+1.3');
  assert.equal(formatThird(8), '+2.7');
  assert.equal(formatThird(15), '+5');
  assert.equal(formatThird(-5), '-1.7');
  assert.equal(formatThird(-15), '-5');
});

test('createRng：同种子同序列，高斯分布均值 0 方差 1', () => {
  const a = createRng(42);
  const b = createRng(42);
  const c = createRng(43);
  for (let i = 0; i < 5; i++) {
    const v = a.next();
    assert.equal(v, b.next());
    assert.ok(v >= 0 && v < 1);
  }
  assert.notEqual(createRng(42).next(), c.next());
  const r = createRng(2026);
  let sum = 0;
  let sum2 = 0;
  const n = 20000;
  for (let i = 0; i < n; i++) {
    const g = r.gaussian();
    sum += g;
    sum2 += g * g;
  }
  const mean = sum / n;
  const std = Math.sqrt(sum2 / n - mean * mean);
  assert.ok(Math.abs(mean) < 0.03, `均值 ${mean}`);
  assert.ok(Math.abs(std - 1) < 0.03, `标准差 ${std}`);
});

test('log2', () => {
  assert.equal(log2(8), 3);
  near(log2(1.26), 1 / 3, 0.01);
});

// 相机状态机的契约测试。【不许修改】任务 T02 的验收标准：本文件 32 条全过。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCamera, setMode, rotateMainDial, rotateSubDial, toggleIsoAuto, setMetering, readout,
  resolve, PROGRAM_LINE,
} from '../src/sim/camera.js';
import { BODY, LENS, indexOfLabel } from '../src/sim/profiles.js';
import { snapToThird, brightnessStops } from '../src/sim/exposure.js';

const ev = (n) => ({ ev100: n });
const near = (actual, expected, tol, msg = '') =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg} 期望 ${expected} ±${tol}，实际 ${actual}`);

test('T02-01 默认状态', () => {
  const c = createCamera();
  assert.equal(c.mode, 'P');
  assert.equal(c.apertureIdx, indexOfLabel(LENS.apertures, 'f/5.6'));
  assert.equal(c.shutterIdx, indexOfLabel(BODY.shutters, '1/60'));
  assert.equal(c.isoIdx, 0);
  assert.equal(c.isoAuto, false);
  assert.equal(c.ec, 0);
  assert.equal(c.metering, 'matrix');
  assert.equal(c.programShift, 0);
  assert.equal(c.autoIsoMinShutterIdx, indexOfLabel(BODY.shutters, '1/30'));
});

test('T02-02 init 按 label 覆盖默认值，非法值抛错', () => {
  const c = createCamera({ mode: 'M', apertureLabel: 'f/4', shutterLabel: '1/250', iso: 1600, ecSteps: -2, metering: 'spot' });
  const r = readout(c);
  assert.equal(r.mode, 'M');
  assert.equal(r.apertureLabel, 'f/4');
  assert.equal(r.shutterLabel, '1/250');
  assert.equal(r.iso, 1600);
  assert.equal(r.ecSteps, -2);
  assert.equal(r.ecLabel, '-0.7');
  assert.equal(r.metering, 'spot');
  assert.throws(() => createCamera({ apertureLabel: 'f/1.2' }));
  assert.throws(() => createCamera({ mode: 'X' }));
  assert.throws(() => createCamera({ ecSteps: 16 }));
  assert.throws(() => createCamera({ metering: 'magic' }));
});

test('T02-03 setMode 返回新对象并把柔性程序归零', () => {
  const a = createCamera();
  const b = setMode(a, 'A');
  assert.notEqual(a, b);
  assert.equal(a.mode, 'P');
  assert.equal(b.mode, 'A');
  assert.equal(setMode({ ...a, programShift: 3 }, 'S').programShift, 0);
  assert.throws(() => setMode(a, 'T'));
});

test('T02-04 S 挡：主拨盘调快门，副拨盘不动', () => {
  const s = setMode(createCamera(), 'S');
  assert.equal(readout(rotateMainDial(s, 1, ev(12))).shutterLabel, '1/50');
  assert.equal(readout(rotateMainDial(s, -1, ev(12))).shutterLabel, '1/80');
  assert.deepEqual(rotateSubDial(s, 1, ev(12)), s);
  assert.deepEqual(rotateSubDial(s, -1, ev(12)), s);
});

test('T02-05 A 挡：副拨盘调光圈，主拨盘不动', () => {
  const a = setMode(createCamera(), 'A');
  assert.equal(readout(rotateSubDial(a, 1, ev(12))).apertureLabel, 'f/6.3');
  assert.equal(readout(rotateSubDial(a, -1, ev(12))).apertureLabel, 'f/5');
  assert.deepEqual(rotateMainDial(a, 1, ev(12)), a);
});

test('T02-06 M 挡：主拨盘调快门，副拨盘调光圈', () => {
  const m = setMode(createCamera(), 'M');
  assert.equal(readout(rotateMainDial(m, 1, ev(12))).shutterLabel, '1/50');
  assert.equal(readout(rotateSubDial(m, 1, ev(12))).apertureLabel, 'f/6.3');
});

test('T02-07 P 挡：两个拨盘都不直接改光圈快门，主拨盘是柔性程序', () => {
  const p = createCamera();
  const shifted = rotateMainDial(p, 1, ev(12));
  assert.equal(shifted.apertureIdx, p.apertureIdx);
  assert.equal(shifted.shutterIdx, p.shutterIdx);
  assert.equal(shifted.programShift, 1);
  assert.deepEqual(rotateSubDial(p, 1, ev(12)), p);
});

test('T02-08 刻度到头不循环', () => {
  assert.equal(readout(rotateMainDial(setMode(createCamera({ shutterLabel: '30"' }), 'S'), 1, ev(12))).shutterLabel, '30"');
  assert.equal(readout(rotateMainDial(setMode(createCamera({ shutterLabel: '1/8000' }), 'S'), -1, ev(12))).shutterLabel, '1/8000');
  assert.equal(readout(rotateSubDial(createCamera({ mode: 'A', apertureLabel: 'f/22' }), 1, ev(12))).apertureLabel, 'f/22');
  assert.equal(readout(rotateSubDial(createCamera({ mode: 'A', apertureLabel: 'f/4' }), -1, ev(12))).apertureLabel, 'f/4');
  assert.equal(readout(rotateMainDial(createCamera({ iso: 64000 }), 1, ev(12), { iso: true })).iso, 64000);
  assert.equal(readout(rotateMainDial(createCamera(), -1, ev(12), { iso: true })).iso, 100);
});

test('T02-09 按住 ISO 按钮：主拨盘调 ISO，副拨盘切换自动 ISO', () => {
  assert.equal(readout(rotateMainDial(createCamera(), 1, ev(12), { iso: true })).iso, 125);
  assert.equal(readout(rotateMainDial(createCamera(), -1, ev(12), { iso: true })).iso, 100);
  const on = rotateSubDial(createCamera(), 1, ev(12), { iso: true });
  assert.equal(on.isoAuto, true);
  assert.equal(rotateSubDial(on, 1, ev(12), { iso: true }).isoAuto, false);
  assert.equal(rotateSubDial(setMode(createCamera(), 'M'), 1, ev(12), { iso: true }).isoAuto, true);
});

test('T02-10 按住 ± 按钮：两个拨盘都调曝光补偿，范围 ±15 步', () => {
  assert.equal(rotateMainDial(createCamera(), 1, ev(12), { ec: true }).ec, 1);
  assert.equal(rotateSubDial(createCamera(), 1, ev(12), { ec: true }).ec, 1);
  assert.equal(rotateMainDial(setMode(createCamera(), 'M'), -1, ev(12), { ec: true }).ec, -1);
  assert.equal(rotateMainDial(createCamera({ ecSteps: 15 }), 1, ev(12), { ec: true }).ec, 15);
  assert.equal(rotateSubDial(createCamera({ ecSteps: -15 }), -1, ev(12), { ec: true }).ec, -15);
  assert.equal(readout(rotateMainDial(createCamera({ ecSteps: 3 }), 1, ev(12), { ec: true })).ecLabel, '+1.3');
});

test('T02-10b 连转四次，每次一格', () => {
  let c = createCamera();
  for (let i = 0; i < 4; i++) c = rotateMainDial(c, 1, ev(12), { ec: true });
  assert.equal(readout(c).ecSteps, 4);
  assert.equal(readout(c).ecLabel, '+1.3');
});

test('T02-11 测光模式与自动 ISO 开关', () => {
  assert.equal(setMetering(createCamera(), 'highlight').metering, 'highlight');
  assert.throws(() => setMetering(createCamera(), 'center-spot'));
  assert.equal(toggleIsoAuto(createCamera()).isoAuto, true);
  assert.equal(toggleIsoAuto(toggleIsoAuto(createCamera())).isoAuto, false);
});

test('T02-12 P 挡：EV12 时相机给出 f/8、1/60', () => {
  const r = resolve(createCamera(), ev(12));
  assert.equal(r.apertureLabel, 'f/8');
  assert.equal(r.shutterLabel, '1/60');
  assert.equal(r.iso, 100);
  assert.equal(r.meterStops, 0);
  assert.equal(r.outOfRange, null);
  assert.equal(r.ecApplied, 0);
  assert.equal(r.programShift, 0);
});

test('T02-13 P 挡程序线', () => {
  const dim = resolve(createCamera(), ev(5));
  assert.equal(dim.apertureLabel, 'f/4');
  assert.equal(dim.shutterLabel, '0.5"');
  const mid = resolve(createCamera(), ev(10));
  assert.equal(mid.apertureLabel, 'f/5.6');
  assert.equal(mid.shutterLabel, '1/30');
  const bright = resolve(createCamera(), ev(13));
  assert.equal(bright.apertureLabel, 'f/8');
  assert.equal(bright.shutterLabel, '1/125');
  const sunny = resolve(createCamera(), ev(15));
  assert.equal(sunny.apertureLabel, 'f/11');
  assert.equal(sunny.shutterLabel, '1/250');
  for (const r of [dim, mid, bright, sunny]) assert.equal(r.meterStops, 0);
  assert.deepEqual(PROGRAM_LINE.map((p) => p.apertureIdx), [0, 3, 6, 9]);
});

test('T02-14 P 挡柔性程序：亮度不变地换组合，两端到头就停', () => {
  const base = createCamera();
  const plus1 = rotateMainDial(base, 1, ev(12));
  let r = resolve(plus1, ev(12));
  assert.equal(r.apertureLabel, 'f/7.1');
  assert.equal(r.shutterLabel, '1/80');
  assert.equal(r.programShift, 1);
  assert.equal(r.meterStops, 0);
  r = resolve(rotateMainDial(plus1, 1, ev(12)), ev(12));
  assert.equal(r.apertureLabel, 'f/6.3');
  assert.equal(r.shutterLabel, '1/100');
  assert.equal(rotateMainDial(plus1, -1, ev(12)).programShift, 0);
  let far = base;
  for (let i = 0; i < 8; i++) far = rotateMainDial(far, 1, ev(12));
  r = resolve(far, ev(12));
  assert.equal(r.programShift, 6);
  assert.equal(r.apertureLabel, 'f/4');
  assert.equal(r.shutterLabel, '1/250');
  assert.equal(r.meterStops, 0);
  let back = base;
  for (let i = 0; i < 12; i++) back = rotateMainDial(back, -1, ev(12));
  r = resolve(back, ev(12));
  assert.equal(r.programShift, -9);
  assert.equal(r.apertureLabel, 'f/22');
  assert.equal(r.shutterLabel, '1/8');
  assert.equal(r.meterStops, 0);
});

test('T02-15 P 挡 +1 EV 曝光补偿', () => {
  const r = resolve(createCamera({ ecSteps: 3 }), ev(12));
  assert.equal(r.apertureLabel, 'f/5.6');
  assert.equal(r.shutterLabel, '1/60');
  assert.equal(r.meterStops, 0);
  assert.equal(r.ecApplied, 1);
});

test('T02-16 S 挡：光线不够，光圈开到头还是欠曝', () => {
  const r = resolve(setMode(createCamera({ shutterLabel: '1/500' }), 'S'), ev(12));
  assert.equal(r.apertureLabel, 'f/4');
  assert.equal(r.outOfRange, 'under');
  assert.equal(r.meterStops, -1);
});

test('T02-17 S 挡：正常', () => {
  const r = resolve(setMode(createCamera({ shutterLabel: '1/100' }), 'S'), ev(12));
  assert.equal(r.apertureLabel, 'f/6.3');
  assert.equal(r.outOfRange, null);
  assert.equal(r.meterStops, 0);
});

test('T02-18 S 挡：光线太强，光圈收到底还是过曝', () => {
  const r = resolve(setMode(createCamera({ shutterLabel: '1"' }), 'S'), ev(12));
  assert.equal(r.apertureLabel, 'f/22');
  assert.equal(r.outOfRange, 'over');
  assert.equal(r.meterStops, 3);
});

test('T02-19 A 挡：正常', () => {
  const r = resolve(createCamera({ mode: 'A', apertureLabel: 'f/4' }), ev(12));
  assert.equal(r.shutterLabel, '1/250');
  assert.equal(r.outOfRange, null);
  assert.equal(r.meterStops, 0);
});

test('T02-20 A 挡：光线不够，快门慢到头还是欠曝', () => {
  const r = resolve(createCamera({ mode: 'A', apertureLabel: 'f/22' }), ev(2));
  assert.equal(r.shutterLabel, '30"');
  assert.equal(r.outOfRange, 'under');
  assert.equal(r.meterStops, -2);
});

test('T02-21 A 挡固定 ISO：先保证曝光，快门可以很慢', () => {
  const r = resolve(createCamera({ mode: 'A', apertureLabel: 'f/4' }), ev(2));
  assert.equal(r.shutterLabel, '4"');
  assert.equal(r.iso, 100);
  assert.equal(r.outOfRange, null);
  assert.equal(r.meterStops, 0);
});

test('T02-22 A 挡自动 ISO：快门不慢于最小快门速度，不够就抬 ISO', () => {
  const dark = resolve(createCamera({ mode: 'A', apertureLabel: 'f/4', isoAuto: true }), ev(2));
  assert.equal(dark.iso, 12500);
  assert.equal(dark.shutterLabel, '1/30');
  assert.equal(dark.outOfRange, null);
  assert.equal(dark.meterStops, 0);
  const bright = resolve(createCamera({ mode: 'A', apertureLabel: 'f/4', isoAuto: true }), ev(12));
  assert.equal(bright.iso, 100);
  assert.equal(bright.shutterLabel, '1/250');
  const noRaise = resolve(createCamera({ mode: 'A', apertureLabel: 'f/4', isoAuto: true, autoIsoMinShutterLabel: '4"' }), ev(2));
  assert.equal(noRaise.iso, 100);
  assert.equal(noRaise.shutterLabel, '4"');
});

test('T02-22b S 挡自动 ISO：光圈不够用就抬 ISO', () => {
  const r = resolve(createCamera({ mode: 'S', shutterLabel: '1/500', isoAuto: true }), ev(12));
  assert.equal(r.iso, 160);
  assert.equal(r.apertureLabel, 'f/4');
  assert.equal(r.outOfRange, null);
  near(r.meterStops, -1 / 3, 1e-9, '刻度取整后差三分之一挡');
});

test('T02-23 M 挡固定 ISO：曝光指示显示欠曝三挡', () => {
  const r = resolve(createCamera({ mode: 'M', apertureLabel: 'f/5.6', shutterLabel: '1/1000' }), ev(12));
  assert.equal(r.apertureLabel, 'f/5.6');
  assert.equal(r.shutterLabel, '1/1000');
  assert.equal(r.meterStops, -3);
  assert.equal(r.ecApplied, 0);
  assert.equal(r.outOfRange, null);
});

test('T02-24 M 挡的曝光补偿只影响曝光指示', () => {
  const r = resolve(createCamera({ mode: 'M', apertureLabel: 'f/5.6', shutterLabel: '1/1000', ecSteps: 3 }), ev(12));
  assert.equal(r.meterStops, -4);
  assert.equal(r.ecApplied, 0);
  assert.equal(r.apertureLabel, 'f/5.6');
  assert.equal(r.shutterLabel, '1/1000');
});

test('T02-25 M 挡自动 ISO：相机补上缺的光', () => {
  const r = resolve(createCamera({ mode: 'M', apertureLabel: 'f/5.6', shutterLabel: '1/1000', isoAuto: true }), ev(12));
  assert.equal(r.iso, 800);
  assert.equal(r.meterStops, 0);
  assert.equal(r.ecApplied, 0);
});

test('T02-26 M 挡自动 ISO + 曝光补偿 +1 EV', () => {
  const r = resolve(createCamera({ mode: 'M', apertureLabel: 'f/5.6', shutterLabel: '1/1000', isoAuto: true, ecSteps: 3 }), ev(12));
  assert.equal(r.iso, 1600);
  assert.equal(r.meterStops, 0);
  assert.equal(r.ecApplied, 1);
});

test('T02-27 M 挡自动 ISO：到顶还不够', () => {
  const r = resolve(createCamera({ mode: 'M', apertureLabel: 'f/22', shutterLabel: '1/8000', isoAuto: true }), ev(-2));
  assert.equal(r.iso, 64000);
  // 曝光指示在这里不钳 ±5，所以可以比 −5 更小
  const expected = snapToThird(brightnessStops(22, BODY.shutters[indexOfLabel(BODY.shutters, '1/8000')].v, 64000, -2));
  near(r.meterStops, expected, 1e-9);
  assert.ok(r.meterStops < -5);
  assert.equal(r.outOfRange, 'under');
});

test('T02-28 readout 的字段', () => {
  const r = readout(createCamera({ mode: 'S', apertureLabel: 'f/11', shutterLabel: '1/125', iso: 400, ecSteps: -4, metering: 'center' }));
  assert.deepEqual(Object.keys(r).sort(), [
    'aperture', 'apertureLabel', 'ecLabel', 'ecSteps', 'iso', 'isoAuto', 'isoLabel', 'metering', 'mode', 'shutter', 'shutterLabel',
  ].sort());
  assert.equal(r.aperture, 11);
  assert.equal(r.shutter, BODY.shutters[indexOfLabel(BODY.shutters, '1/125')].v);
  assert.equal(r.isoLabel, '400');
  assert.equal(r.ecLabel, '-1.3');
  assert.equal(r.metering, 'center');
});

test('T02-29 所有函数都不修改传入的状态', () => {
  const s = setMode(createCamera({ isoAuto: true }), 'A');
  const copy = structuredClone(s);
  rotateMainDial(s, 1, ev(12));
  rotateSubDial(s, 1, ev(12));
  rotateSubDial(s, 1, ev(12), { iso: true });
  rotateMainDial(s, 1, ev(12), { ec: true });
  resolve(s, ev(12));
  readout(s);
  setMetering(s, 'spot');
  toggleIsoAuto(s);
  setMode(s, 'M');
  assert.deepEqual(s, copy);
});

test('T02-30 非法的拨盘方向抛错', () => {
  assert.throws(() => rotateMainDial(createCamera(), 2, ev(12)));
  assert.throws(() => rotateSubDial(createCamera(), 0, ev(12)));
});

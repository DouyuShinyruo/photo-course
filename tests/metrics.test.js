// 任务判定的契约测试。【不许修改】任务 T05 的验收标准：本文件全过。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateConditions, evaluateMission, CONDITION_DEFAULTS } from '../src/sim/metrics.js';

const ctx = (patch = {}) => ({
  shot: { mode: 'A', aperture: 4, shutter: 1 / 250, iso: 100, ecSteps: 0 },
  frame: {
    lightStops: 0.5, brightnessStops: 0.1, noiseSigma: 0.005, shakePx: 0, motionPx: 0.5,
    blurPx: { subject: 0.3, background: 8, far: 20 },
  },
  stats: { clippedHigh: 0, clippedLow: 0.01 },
  regions: { subject: { meanLuma: 0.5 }, snow: { meanLuma: 0.9 } },
  ...patch,
});

const framePatch = (patch) => ({ frame: { ...ctx().frame, ...patch } });
const one = (cond, c = ctx()) => evaluateConditions([cond], c).checks[0];

test('T05-01 brightness：亮度在范围内', () => {
  const ok = one({ type: 'brightness' });
  assert.equal(ok.passed, true);
  assert.equal(ok.value, 0.1);
  assert.deepEqual({ ...ok.target }, { withinStops: 0.67 });
  const bad = one({ type: 'brightness' }, ctx(framePatch({ brightnessStops: -1 })));
  assert.equal(bad.passed, false);
  assert.equal(bad.value, -1);
  assert.equal(one({ type: 'brightness', withinStops: 1 }, ctx(framePatch({ brightnessStops: -1 }))).passed, true);
});

test('T05-02 exposure：亮度的上下限，缺的一端不限制', () => {
  assert.equal(one({ type: 'exposure', min: 0, max: 1 }).passed, true);
  assert.equal(one({ type: 'exposure', min: 0.5 }).passed, false);
  assert.equal(one({ type: 'exposure', max: -1 }).passed, false);
  assert.equal(one({ type: 'exposure' }).passed, true);
  assert.equal(one({ type: 'exposure', min: -0.5, max: 0.5 }).value, 0.1);
});

test('T05-03 light：进光量下限', () => {
  assert.equal(one({ type: 'light', minStops: 1 }).passed, false);
  assert.equal(one({ type: 'light', minStops: 0.2 }).passed, true);
});

test('T05-04 noClipHigh / noClipLow：剪切比例上限', () => {
  assert.equal(one({ type: 'noClipHigh' }).passed, true);
  assert.equal(one({ type: 'noClipHigh' }, ctx({ stats: { clippedHigh: 0.05, clippedLow: 0 } })).passed, false);
  assert.equal(one({ type: 'noClipHigh', maxFraction: 0.1 }, ctx({ stats: { clippedHigh: 0.05, clippedLow: 0 } })).passed, true);
  assert.equal(one({ type: 'noClipLow' }).passed, true);
  assert.equal(one({ type: 'noClipLow' }, ctx({ stats: { clippedHigh: 0, clippedLow: 0.2 } })).passed, false);
});

test('T05-05 luma：某个区域的平均亮度', () => {
  assert.equal(one({ type: 'luma', region: 'snow', min: 0.8 }).passed, true);
  assert.equal(one({ type: 'luma', region: 'snow', min: 0.95 }).passed, false);
  assert.equal(one({ type: 'luma', region: 'subject', min: 0.4, max: 0.6 }).passed, true);
  assert.equal(one({ type: 'luma', region: 'snow', min: 0.8 }).value, 0.9);
  assert.throws(() => one({ type: 'luma', region: 'moon', min: 0.8 }));
  assert.throws(() => one({ type: 'luma', min: 0.8 }));
});

test('T05-06 subjectSharp：主体不能被景深、运动或抖动糊掉', () => {
  assert.equal(one({ type: 'subjectSharp' }).passed, true);
  assert.equal(one({ type: 'subjectSharp' }, ctx(framePatch({ motionPx: 2 }))).passed, false);
  assert.equal(one({ type: 'subjectSharp' }, ctx(framePatch({ shakePx: 2 }))).passed, false);
  assert.equal(one({ type: 'subjectSharp' }, ctx(framePatch({ blurPx: { subject: 3, background: 20, far: 30 } }))).passed, false);
  assert.equal(one({ type: 'subjectSharp' }, ctx(framePatch({ motionPx: 2 }))).value, 2);
});

test('T05-07 frozen / motionBlur：运动模糊的上下限', () => {
  assert.equal(one({ type: 'frozen' }).passed, true);
  assert.equal(one({ type: 'frozen' }, ctx(framePatch({ motionPx: 2 }))).passed, false);
  assert.equal(one({ type: 'motionBlur' }).passed, false);
  assert.equal(one({ type: 'motionBlur' }, ctx(framePatch({ motionPx: 8 }))).passed, true);
  assert.equal(one({ type: 'frozen', maxMotionPx: 3 }, ctx(framePatch({ motionPx: 2 }))).passed, true);
});

test('T05-08 backgroundBlur / deepFocus：背景的模糊量', () => {
  assert.equal(one({ type: 'backgroundBlur' }).passed, true);
  assert.equal(one({ type: 'backgroundBlur' }, ctx(framePatch({ blurPx: { subject: 0, background: 2, far: 20 } }))).passed, false);
  assert.equal(one({ type: 'deepFocus' }, ctx(framePatch({ blurPx: { subject: 0, background: 0.8, far: 20 } }))).passed, true);
  assert.equal(one({ type: 'deepFocus' }).passed, false);
});

test('T05-09 steady：手持不能抖', () => {
  assert.equal(one({ type: 'steady' }).passed, true);
  assert.equal(one({ type: 'steady' }, ctx(framePatch({ shakePx: 2 }))).passed, false);
});

test('T05-10 noise：噪点上限', () => {
  assert.equal(one({ type: 'noise' }).passed, true);
  assert.equal(one({ type: 'noise' }, ctx(framePatch({ noiseSigma: 0.03 }))).passed, false);
  assert.equal(one({ type: 'noise', maxSigma: 0.05 }, ctx(framePatch({ noiseSigma: 0.03 }))).passed, true);
});

test('T05-11 settings：对拍摄设定的约束，写到的项都要满足', () => {
  assert.equal(one({ type: 'settings' }).passed, true);
  assert.equal(one({ type: 'settings', mode: 'A' }).passed, true);
  assert.equal(one({ type: 'settings', mode: 'M' }).passed, false);
  assert.equal(one({ type: 'settings', apertureMax: 4 }).passed, true);
  assert.equal(one({ type: 'settings', apertureMin: 5.6 }).passed, false);
  assert.equal(one({ type: 'settings', shutterMax: 1 / 125 }).passed, true, '1/250 不比 1/125 慢');
  assert.equal(one({ type: 'settings', shutterMin: 1 / 125 }).passed, false);
  assert.equal(one({ type: 'settings', isoMax: 100 }).passed, true);
  assert.equal(one({ type: 'settings', isoMax: 50 }).passed, false);
  assert.equal(one({ type: 'settings', isoMin: 400 }).passed, false);
  assert.equal(one({ type: 'settings', mode: 'A', apertureMax: 4, isoMax: 100, shutterMin: 1 / 500 }).passed, true);
  assert.equal(one({ type: 'settings', mode: 'A', apertureMax: 4, isoMax: 100, shutterMin: 1 / 500 }).value.mode, 'A');
});

test('T05-12 evaluateConditions：顺序不变，全部通过才 passed', () => {
  const result = evaluateConditions(
    [{ type: 'frozen' }, { type: 'motionBlur' }, { type: 'steady' }],
    ctx(),
  );
  assert.equal(result.checks.length, 3);
  assert.deepEqual(result.checks.map((c) => c.type), ['frozen', 'motionBlur', 'steady']);
  assert.equal(result.checks[1].passed, false);
  assert.equal(result.passed, false);
  assert.equal(evaluateConditions([{ type: 'frozen' }, { type: 'steady' }], ctx()).passed, true);
  assert.equal(evaluateConditions([], ctx()).passed, true);
});

test('T05-13 evaluateMission 带上任务的 id 和标题', () => {
  const m = evaluateMission({ id: 'demo', title: '示例', conditions: [{ type: 'steady' }] }, ctx());
  assert.equal(m.id, 'demo');
  assert.equal(m.title, '示例');
  assert.equal(m.passed, true);
  assert.equal(m.checks.length, 1);
});

test('T05-14 未知条件和缺数据都抛错，不静默判为不通过', () => {
  assert.throws(() => one({ type: 'magic' }), /magic/);
  assert.throws(() => one({ type: 'brightness' }, { shot: ctx().shot }));
  assert.throws(() => one({ type: 'noClipHigh' }, { shot: ctx().shot, frame: ctx().frame }));
});

test('T05-15 每种条件都有默认值表', () => {
  for (const type of ['brightness', 'exposure', 'light', 'noClipHigh', 'noClipLow', 'luma', 'subjectSharp',
    'frozen', 'motionBlur', 'backgroundBlur', 'deepFocus', 'steady', 'noise', 'settings']) {
    assert.ok(CONDITION_DEFAULTS[type], '缺默认值：' + type);
  }
});

// 【重做 R05，docs/STAGES-2-6.md 4.1】任务灯的纯函数部分：evaluateGoals。
// 页面部分（attachGoals）的检查在试玩脚本的调试场景里（tools/playtest.mjs）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGoals } from '../src/widgets/goals.js';

test('R-05-01 / R-05-02 eq：等于就通过，不等就不通过，value 是实际值', () => {
  const goals = [{ id: 'g', title: '让白墙变回中性', checks: [{ key: 'cast', label: '白平衡', eq: 'neutral' }] }];
  const [hit] = evaluateGoals(goals, { cast: 'neutral' });
  assert.equal(hit.passed, true);
  assert.equal(hit.checks[0].passed, true);
  assert.equal(hit.checks[0].value, 'neutral');
  const [miss] = evaluateGoals(goals, { cast: 'warm' });
  assert.equal(miss.passed, false);
  assert.equal(miss.checks[0].value, 'warm');
  assert.equal(miss.checks[0].target, 'neutral');
});

test('R-05-03 min / max：范围两端都含', () => {
  const goals = [{ id: 'g', title: '留 3 到 5 张', checks: [{ key: 'n', label: '张数', min: 3, max: 5 }] }];
  for (const [n, want] of [[2, false], [3, true], [5, true], [6, false]]) {
    assert.equal(evaluateGoals(goals, { n })[0].passed, want, `n = ${n}`);
  }
  // 只给一端
  const atLeast = [{ id: 'g', title: '至少三张', checks: [{ key: 'n', label: '张数', min: 3 }] }];
  assert.equal(evaluateGoals(atLeast, { n: 3 })[0].passed, true);
  assert.equal(evaluateGoals(atLeast, { n: 2.5 })[0].passed, false);
  assert.equal(evaluateGoals(atLeast, { n: 100 })[0].passed, true);
});

test('R-05-05 in：在列表里就通过', () => {
  const goals = [{ id: 'g', title: '选一格', checks: [{ key: 'x', label: '格子', in: ['a', 'b'] }] }];
  assert.equal(evaluateGoals(goals, { x: 'b' })[0].passed, true);
  assert.equal(evaluateGoals(goals, { x: 'c' })[0].passed, false);
});

test('R-05-06 取不到字段、或者字段是 NaN：不通过，也不抛错', () => {
  const goals = [
    { id: 'g', title: '两种都要过', checks: [{ key: 'a', label: '甲', eq: 1 }, { key: 'b', label: '乙', min: 2 }] },
  ];
  assert.equal(evaluateGoals(goals, {})[0].passed, false);
  assert.equal(evaluateGoals(goals, { a: NaN, b: NaN })[0].passed, false);
  assert.equal(evaluateGoals(goals, undefined)[0].passed, false);
  // 一个通过一个不通过：任务不通过
  const [r] = evaluateGoals(goals, { a: 1 });
  assert.equal(r.checks[0].passed, true);
  assert.equal(r.checks[1].passed, false);
  assert.equal(r.passed, false);
  // 布尔和 null 是合法的值
  assert.equal(evaluateGoals([{ id: 'g', title: '在框里', checks: [{ key: 'in', label: '在框里', eq: true }] }], { in: false })[0].passed, false);
  assert.equal(evaluateGoals([{ id: 'g', title: '在框里', checks: [{ key: 'in', label: '在框里', eq: true }] }], { in: true })[0].passed, true);
});

test('R-05-07 写错的 goals 抛 Error', () => {
  const ok = { key: 'a', label: '甲', eq: 1 };
  assert.throws(() => evaluateGoals('nope', {}), /数组/);
  assert.throws(() => evaluateGoals([{ id: 'g', title: '空条件', checks: [] }], {}), /至少要有一个条件/);
  assert.throws(() => evaluateGoals([{ title: '没有 id', checks: [ok] }], {}), /id/);
  assert.throws(() => evaluateGoals([{ id: 'g', checks: [ok] }], {}), /title/);
  assert.throws(() => evaluateGoals([{ id: 'g', title: '键不是字符串', checks: [{ key: 1, label: '甲', eq: 1 }] }], {}), /条件/);
  assert.throws(() => evaluateGoals([{ id: 'g', title: '什么都没给', checks: [{ key: 'a', label: '甲' }] }], {}), /缺 eq/);
  assert.throws(() => evaluateGoals([{ id: 'g', title: '混用', checks: [{ key: 'a', label: '甲', eq: 1, min: 0 }] }], {}), /混用/);
  assert.throws(() => evaluateGoals([{ id: 'g', title: 'min 不是数', checks: [{ key: 'a', label: '甲', min: 'x' }] }], {}), /min/);
  assert.throws(() => evaluateGoals([{ id: 'g', title: 'in 不是数组', checks: [{ key: 'a', label: '甲', in: 'x' }] }], {}), /in/);
});

test('R-05-11 结果和 goals 等长同序，多个任务各判各的', () => {
  const goals = [
    { id: 'g1', title: '一', hint: '提示', checks: [{ key: 'a', label: '甲', eq: 1 }] },
    { id: 'g2', title: '二', checks: [{ key: 'b', label: '乙', min: 1 }] },
  ];
  const result = evaluateGoals(goals, { a: 1, b: 0 });
  assert.deepEqual(
    result.map((r) => [r.id, r.passed]),
    [['g1', true], ['g2', false]],
  );
});

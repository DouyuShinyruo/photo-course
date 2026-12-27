// 组件里纯函数的单元测试。由主智能体编写，不许改。【重做第 2 波，docs/STAGES-2-6.md 11.3】
// 每个组件把“算”的部分放进自己的子目录（不碰 DOM），这里在 Node 里直接测。
// 组件还没做的时候，对应的测试因为导入失败而不过——这是有意的，做完就绿。
import { test } from 'node:test';
import assert from 'node:assert/strict';

const near = (actual, expected, tol, msg = '') =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg} 期望 ${expected} ±${tol}，实际 ${actual}`);

// ── R15 取景裁切器 ────────────────────────────────────────────────────────────

test('R-15-01 取景裁切器：越界的框收回图里', async () => {
  const { clampRect, MIN_SIZE } = await import('../src/widgets/crop-frame/geometry.js');
  assert.equal(MIN_SIZE, 0.05);
  const moved = clampRect({ x: -0.2, y: 0.9, w: 0.5, h: 0.4 });
  near(moved.x, 0, 1e-9, '左边越界：贴回左边');
  near(moved.y, 0.6, 1e-9, '下边越界：大小不变，往上挪到贴底');
  near(moved.w, 0.5, 1e-9);
  near(moved.h, 0.4, 1e-9);
  const huge = clampRect({ x: 0.3, y: 0.3, w: 0.9, h: 0.9 });
  assert.ok(huge.x >= -1e-9 && huge.y >= -1e-9 && huge.x + huge.w <= 1 + 1e-9 && huge.y + huge.h <= 1 + 1e-9, '比图还大的框缩到图里');
  const tiny = clampRect({ x: 0.5, y: 0.5, w: 0.01, h: 0.01 });
  near(tiny.w, 0.05, 1e-9, '最小边长 0.05');
  near(tiny.h, 0.05, 1e-9, '最小边长 0.05');
});

test('R-15-02 取景裁切器：锁了比例，从角上拖比例不变', async () => {
  const { resizeFromHandle } = await import('../src/widgets/crop-frame/geometry.js');
  const rect = { x: 0.2, y: 0.2, w: 0.4, h: 0.2667 };
  const locked = resizeFromHandle(rect, 'se', 0.1, 0.2, 1.5);
  near(locked.w / locked.h, 1.5, 0.01, '比例还是 1.5');
  assert.ok(locked.w > rect.w, '往右下拖是放大');
  near(locked.x, rect.x, 1e-9, '拖右下角，左上角不动');
  near(locked.y, rect.y, 1e-9, '拖右下角，左上角不动');
  const free = resizeFromHandle(rect, 'se', 0.1, 0.2, null);
  near(free.w, 0.5, 1e-9, '不锁比例：宽跟着横向位移走');
  near(free.h, 0.4667, 1e-9, '不锁比例：高跟着纵向位移走');
  const west = resizeFromHandle(rect, 'w', 0.1, 0, null);
  near(west.x, 0.3, 1e-9, '拖左边：左边往右挪');
  near(west.w, 0.3, 1e-9, '拖左边：宽度变小');
  near(west.x + west.w, 0.6, 1e-9, '拖左边：右边不动');
});

test('R-15-03 取景裁切器：到三分线交点的距离', async () => {
  const { thirdDistance } = await import('../src/widgets/crop-frame/geometry.js');
  assert.ok(thirdDistance(0.667, 0.333) < 0.01, '右上交点附近');
  assert.ok(thirdDistance(0.333, 0.667) < 0.01, '左下交点附近');
  assert.ok(thirdDistance(0.5, 0.5) > 0.1, '正中离任何交点都远');
  assert.equal(thirdDistance(1 / 3, 2 / 3), 0, '正好在交点上');
});

// ── R16 时间线画廊 ────────────────────────────────────────────────────────────

test('R-16-01 时间线：按年份排好，同年的保持原顺序', async () => {
  const { orderItems } = await import('../src/widgets/timeline/model.js');
  const items = [
    { year: 1930, name: 'b' },
    { year: 1920, name: 'a1' },
    { year: 1930, name: 'c' },
    { year: 1920, name: 'a2' },
  ];
  const out = orderItems(items);
  assert.deepEqual(out.map((i) => i.name), ['a1', 'a2', 'b', 'c']);
  assert.deepEqual(items.map((i) => i.name), ['b', 'a1', 'c', 'a2'], '不改原数组');
});

// ── R19 回看板 ────────────────────────────────────────────────────────────────

const RB_LIST = [
  { id: 'a', title: '甲', stage: 2, order: 3, sections: [{ type: 'assignment', card: { goal: '作业甲' } }] },
  { id: 'b', title: '乙', stage: 1, order: 10, sections: [{ type: 'prose', html: 'x' }] },
  { id: 'c', title: '丙', stage: 2, order: 1, sections: [{ type: 'assignment', card: { goal: '作业丙' } }] },
  { id: 'd', title: '丁', stage: 3, order: 1, sections: [{ type: 'assignment', card: { goal: '作业丁' } }] },
];

test('R-19-01 回看板：只列有作业的课文，按阶段和课次排', async () => {
  const { buildItems } = await import('../src/widgets/review-board/model.js');
  const out = buildItems(RB_LIST);
  assert.deepEqual(out.map((i) => i.id), ['c', 'a', 'd']);
  assert.deepEqual(out.map((i) => i.goal), ['作业丙', '作业甲', '作业丁'], '带上作业的目标');
  assert.deepEqual(out.map((i) => i.stage), [2, 2, 3]);
  assert.deepEqual(out.map((i) => i.title), ['丙', '甲', '丁']);
});

test('R-19-02 回看板：只看指定阶段', async () => {
  const { buildItems } = await import('../src/widgets/review-board/model.js');
  assert.deepEqual(buildItems(RB_LIST, [2]).map((i) => i.id), ['c', 'a']);
  assert.deepEqual(buildItems(RB_LIST, [3]).map((i) => i.id), ['d']);
  assert.deepEqual(buildItems(RB_LIST, []).map((i) => i.id), [], '空的阶段列表什么都不列');
  assert.deepEqual(buildItems(RB_LIST, undefined).map((i) => i.id), ['c', 'a', 'd'], '不给阶段就是全部');
  assert.deepEqual(buildItems(RB_LIST, undefined, ['a']).map((i) => i.id), ['c', 'd'], 'exclude 里的课文不列（选修）');
  assert.deepEqual(buildItems(RB_LIST, [2], ['c', 'a']).map((i) => i.id), [], '全都排除掉就是空');
  assert.deepEqual(buildItems(RB_LIST, [2], 'c').map((i) => i.id), ['c', 'a'], 'exclude 不是数组就忽略');
});

// ── R20 用光实验室 ────────────────────────────────────────────────────────────

test('R-20-01 用光实验室：软硬只看光源大小', async () => {
  const { softnessOf } = await import('../src/widgets/light-lab/shading.js');
  assert.ok(softnessOf(0.1) < 0.33, '小光源是硬光');
  assert.ok(softnessOf(0.5) >= 0.66, '半大的光源是软光');
  assert.equal(softnessOf(0.25), 0.5, '中挡');
  assert.equal(softnessOf(0), 0);
  assert.equal(softnessOf(1), 1);
  assert.equal(softnessOf(2), 1, '超过 1 也封在 1');
});

test('R-20-02 用光实验室：方位角换成光位名', async () => {
  const { positionOf } = await import('../src/widgets/light-lab/shading.js');
  const names = [350, 10, 95, 185, 260, 125].map(positionOf);
  assert.deepEqual(names, ['front', 'front', 'right', 'back', 'left', 'between']);
  assert.equal(positionOf(-10), 'front', '负角度和超过 360 的都先折回 0 到 360');
  assert.equal(positionOf(370), 'front');
});

test('R-20-03 用光实验室：朗伯光照的方向约定', async () => {
  const { shade } = await import('../src/widgets/light-lab/shading.js');
  const light = (azimuth, elevation, power = 1) => ({ azimuth, elevation, power });
  near(shade(0, 0, 1, light(0, 0)), 1, 1e-9, '顺光打在朝向观者的面上：全亮');
  near(shade(0, 0, 1, light(180, 0)), 0, 1e-9, '逆光打在朝向观者的面上：不亮');
  near(shade(1, 0, 0, light(90, 0)), 1, 1e-9, '右侧光打在朝右的面上：全亮');
  near(shade(0, 1, 0, light(0, 90)), 1, 1e-9, '顶光打在朝上的面上：全亮');
  near(shade(0, 0, 1, light(0, 0, 1.6)), 1.6, 1e-9, '强度直接乘上去');
  near(shade(0, 0, 1, light(0, 0, 0.5)), 0.5, 1e-9);
  const diagonal = shade(1, 0, 0, light(90, 45));
  near(diagonal, Math.SQRT1_2, 1e-9, '45 度高处、正侧面的光，朝右的面得到 cos45');
  near(shade(0, 0, 1, light(90, 45)), 0, 1e-9, '正侧面的光不管多高，都照不到朝向观者的面');
  near(shade(0, 1, 0, light(90, 45)), Math.SQRT1_2, 1e-9, '朝上的面同样得到 cos45');
  assert.ok(shade(-1, 0, 0, light(90, 0)) === 0, '背光面是 0，不出负数');
});

// ── R21 局部实验室 ────────────────────────────────────────────────────────────

test('R-21-01 局部实验室：径向蒙版的权重', async () => {
  const { radialWeight } = await import('../src/widgets/local-lab/mask.js');
  assert.equal(radialWeight(0.5, 0.5, 0.5, 0.5, 0.2, 0.2, 0.5), 1, '圆心是 1');
  assert.equal(radialWeight(0.5, 0.5, 0.5, 0.5, 0.2, 0.2, 0), 1);
  assert.equal(radialWeight(0.9, 0.5, 0.5, 0.5, 0.2, 0.2, 0.5), 0, '离中心两倍半径处是 0');
  assert.equal(radialWeight(0.71, 0.5, 0.5, 0.5, 0.2, 0.2, 0), 0, '没有羽化：出了椭圆就是 0（d = 1.05）');
  const mid = radialWeight(0.75, 0.5, 0.5, 0.5, 0.2, 0.2, 0.5);
  assert.ok(mid > 0 && mid < 1, `羽化带里（1.25 倍半径）是中间值（实际 ${mid}）`);
  assert.equal(radialWeight(0.7, 0.5, 0.5, 0.5, 0.2, 0.2, 0.5), 1, '羽化带从椭圆边缘往外算：边缘上还是 1');
  assert.equal(radialWeight(0.5, 0.3, 0.5, 0.5, 0.2, 0.2, 0), 1, '椭圆：纵向半径也是 0.2，这点在边上');
  assert.equal(radialWeight(0.5, 0.2, 0.5, 0.5, 0.2, 0.2, 0), 0, '椭圆：纵向超出一点就是 0');
});

test('R-21-02 局部实验室：幅度按权重作用在亮度上', async () => {
  const { applyAmount, linearWeight } = await import('../src/widgets/local-lab/mask.js');
  near(applyAmount(0.5, 1, 1), 1.0, 1e-9, '提亮一挡：乘 2');
  near(applyAmount(0.5, 1, 0), 0.5, 1e-9, '权重 0：不变');
  near(applyAmount(0.5, 1, 0.5), 0.5 * Math.SQRT2, 1e-9, '权重一半：半挡');
  near(applyAmount(0.8, -1, 1), 0.4, 1e-9, '压暗一挡：乘 1/2');
  assert.equal(applyAmount(0.8, 2, 1), 1, '封在 1');
  near(applyAmount(0.2, -3, 1), 0.025, 1e-12, '小幅压暗不封 0');
  near(applyAmount(0.1, -9, 1), 0.1 * 2 ** -9, 1e-12, '大幅压暗只做乘法，不强行归零（画面里很暗的像素不能被压没）');
  assert.equal(linearWeight(0.2, 0.5, 0.2, 'below'), 0, '线性蒙版：分界线以上、羽化带以外是 0');
  assert.equal(linearWeight(0.8, 0.5, 0.2, 'below'), 1, 'below：分界线以下受作用');
  assert.equal(linearWeight(0.8, 0.5, 0.2, 'above'), 0, 'above：分界线以下不受作用');
  assert.equal(linearWeight(0.2, 0.5, 0.2, 'above'), 1);
});

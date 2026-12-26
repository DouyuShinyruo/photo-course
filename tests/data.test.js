// 课程数据的校验：每篇课文、术语表、机身镜头档案、亮度表、资源清单。
// 课文写错了这里会报，按提示改数据，不要改这个文件。
// D-01 到 D-07 是第 0 波的。【R 开头的是重做阶段 2–6 时加的（docs/STAGES-2-6.md），由主会话维护。】
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { LESSONS } from '../data/lessons/index.js';
import { GLOSSARY } from '../data/glossary.js';
import { STAGES } from '../data/course.js';
import { EV_TABLE, ev100Of } from '../data/ev-table.js';
import { BODY, LENS, indexOfLabel } from '../src/sim/profiles.js';
import { validateLesson } from '../src/core/schema.js';
import { isAllowedLicense } from '../src/core/assets.js';

const indexOf = (list, label) => indexOfLabel(list, label);

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const ASSETS = path.join(ROOT, 'assets');
const toOs = (rel) => path.join(ASSETS, ...rel.split('/'));

test('D-01 每篇课文都合法', () => {
  assert.ok(Object.keys(LESSONS).length > 0, '一篇课文都没有');
  const assetExists = (rel) => existsSync(toOs(rel));
  for (const lesson of Object.values(LESSONS)) {
    assert.deepEqual(validateLesson(lesson, { glossary: GLOSSARY, lessons: LESSONS, assetExists }), []);
  }
});

test('D-02 课的编号不重复，阶段存在，文件都已注册', () => {
  const seen = new Set();
  for (const l of Object.values(LESSONS)) {
    const key = `${l.stage}.${l.order}`;
    assert.ok(!seen.has(key), `课号重复: ${key}`);
    seen.add(key);
    assert.ok(STAGES.some((s) => s.id === l.stage), `${l.id}: stage ${l.stage} 不存在`);
  }
  const files = readdirSync(path.join(ROOT, 'data', 'lessons')).filter((f) => f.endsWith('.js') && f !== 'index.js');
  for (const f of files) {
    const id = f.replace(/\.js$/, '');
    assert.ok(LESSONS[id], `data/lessons/${f} 没有登记到 data/lessons/index.js`);
    assert.equal(LESSONS[id].id, id, `data/lessons/${f} 里的 id 应该是 ${id}`);
  }
});

test('D-03 术语表', () => {
  assert.ok(Object.keys(GLOSSARY).length >= 20);
  for (const [id, g] of Object.entries(GLOSSARY)) {
    assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `术语 id 不合法: ${id}`);
    assert.ok(typeof g.term === 'string' && g.term.trim(), `${id} 缺 term`);
    assert.ok(typeof g.def === 'string' && g.def.trim(), `${id} 缺 def`);
  }
});

test('D-04 机身档案：Z5II', () => {
  assert.equal(BODY.id, 'nikon-z5ii');
  assert.deepEqual([...BODY.modes], ['P', 'S', 'A', 'M']);
  assert.equal(BODY.shutters.length, 55);
  assert.equal(BODY.isos.length, 29);
  assert.equal(BODY.shutters[0].label, '1/8000');
  assert.equal(BODY.shutters.at(-1).label, '30"');
  assert.equal(BODY.isos[0].v, 100);
  assert.equal(BODY.isos.at(-1).v, 64000);
  const labels = (list) => list.map((x) => x.label);
  assert.equal(new Set(labels(BODY.shutters)).size, BODY.shutters.length, '快门标签重复');
  assert.equal(new Set(labels(BODY.isos)).size, BODY.isos.length, 'ISO 标签重复');
  for (let i = 1; i < BODY.shutters.length; i++) assert.ok(BODY.shutters[i].v > BODY.shutters[i - 1].v, '快门应从快到慢排列');
  for (let i = 1; i < BODY.isos.length; i++) assert.ok(BODY.isos[i].v > BODY.isos[i - 1].v, 'ISO 应从小到大排列');
  // 每格精确 1/3 挡（显示值是标称的，v 是真实秒数）
  for (let i = 1; i < BODY.shutters.length; i++) {
    const ratio = BODY.shutters[i].v / BODY.shutters[i - 1].v;
    assert.ok(Math.abs(Math.log2(ratio) - 1 / 3) < 1e-9, `快门 ${BODY.shutters[i].label} 不是 1/3 挡`);
  }
  assert.equal(BODY.shutters[indexOf(BODY.shutters, '1"')].v, 1);
  assert.ok(Math.abs(BODY.shutters[indexOf(BODY.shutters, '1/60')].v - 1 / 64) < 1e-12, '1/60 那一格实际是 1/64 秒');
  assert.ok(Math.abs(BODY.shutters[indexOf(BODY.shutters, '30"')].v - 32) < 1e-9);
  const d = BODY.defaults;
  assert.ok(labels(BODY.shutters).includes(d.shutterLabel), '默认快门不在刻度里');
  assert.ok(labels(BODY.isos).includes(String(d.iso)), '默认 ISO 不在刻度里');
  assert.ok(labels(BODY.shutters).includes(d.autoIsoMinShutterLabel), '自动 ISO 的最低快门不在刻度里');
  assert.ok(BODY.metering.some((m) => m.id === d.metering), '默认测光模式不存在');
  assert.ok(d.ecSteps >= BODY.ec.minSteps && d.ecSteps <= BODY.ec.maxSteps);
  assert.deepEqual(Object.keys(BODY.dials.main).sort(), ['A', 'M', 'P', 'S']);
  assert.deepEqual(Object.keys(BODY.dials.sub).sort(), ['A', 'M', 'P', 'S']);
});

test('D-05 镜头档案：NIKKOR Z 24-120mm f/4 S', () => {
  assert.equal(LENS.apertures.length, 16);
  assert.equal(LENS.apertures[0].label, 'f/4');
  assert.equal(LENS.apertures.at(-1).label, 'f/22');
  assert.equal(LENS.focalMinMm, 24);
  assert.equal(LENS.focalMaxMm, 120);
  assert.equal(new Set(LENS.apertures.map((a) => a.label)).size, LENS.apertures.length, '光圈标签重复');
  for (let i = 1; i < LENS.apertures.length; i++) assert.ok(LENS.apertures[i].v > LENS.apertures[i - 1].v, '光圈应从小到大排列');
  const a = (label) => LENS.apertures.find((x) => x.label === label).v;
  assert.equal(a('f/4'), 4);
  assert.equal(a('f/5.6'), 5.6);
  assert.equal(a('f/16'), 16);
});

test('D-06 场景亮度表', () => {
  assert.equal(new Set(EV_TABLE.map((e) => e.id)).size, EV_TABLE.length);
  for (const e of EV_TABLE) {
    assert.ok(Number.isInteger(e.ev100) && e.ev100 >= 0 && e.ev100 <= 20, `${e.id} 的 EV100 不合法`);
    assert.ok(e.name && e.example, `${e.id} 缺名称或例子`);
  }
  for (let i = 1; i < EV_TABLE.length; i++) assert.ok(EV_TABLE[i].ev100 <= EV_TABLE[i - 1].ev100, '亮度表应从亮到暗排列');
  assert.equal(ev100Of('sunnyNoon'), 15);
  assert.equal(ev100Of('nightStreet'), 4);
  assert.throws(() => ev100Of('nope'), /未知场景/);
});

test('D-07 资源清单', () => {
  const file = path.join(ASSETS, 'manifest.json');
  assert.ok(existsSync(file), '缺 assets/manifest.json');
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  assert.ok(Array.isArray(manifest), 'manifest.json 必须是数组');
  const KINDS = ['scene-base', 'depth', 'sprite', 'figure', 'manual'];
  const listed = new Set();
  for (const e of manifest) {
    const where = `manifest 里的 ${e && e.file}`;
    for (const k of ['file', 'kind', 'title', 'author', 'source', 'license', 'accessed']) {
      assert.ok(typeof e[k] === 'string' && e[k].trim(), `${where}: 缺 ${k}`);
    }
    assert.match(e.file, /^(scenes|figures|manual)\/[^\s]+\.(jpe?g|png|webp)$/i, `${where}: file 要写成 scenes/… figures/… 或 manual/… 的路径`);
    assert.ok(KINDS.includes(e.kind), `${where}: kind 只能是 ${KINDS.join(' / ')}`);
    // 说明书截图（manual）可以进仓库，不受许可规则约束；它只能在 manual/ 目录里，别的图不能放进去
    if (e.kind === 'manual') assert.ok(e.file.startsWith('manual/'), `${where}: 说明书截图要放在 manual/ 目录`);
    else if (e.own === true) {
      // 课程自己画的图随课程内容授权（D-47）：许可必须正好是 CC BY-NC-SA 4.0，作者写“课程自绘”
      assert.equal(e.license, 'CC BY-NC-SA 4.0', `${where}: 自绘的图许可要写 CC BY-NC-SA 4.0`);
      assert.equal(e.author, '课程自绘', `${where}: 自绘的图 author 要写“课程自绘”`);
    } else {
      assert.notEqual(e.license, 'CC BY-NC-SA 4.0', `${where}: 别人的图不收 CC BY-NC-SA（带相同方式共享）`);
      assert.ok(!e.file.startsWith('manual/'), `${where}: manual/ 目录里的图，kind 必须是 manual`);
      assert.ok(isAllowedLicense(e.license), `${where}: 许可「${e.license}」不能用（只收 CC0、公有领域、CC BY、CC BY-NC）`);
    }
    assert.match(e.accessed, /^\d{4}-\d{2}-\d{2}$/, `${where}: accessed 要写成 YYYY-MM-DD`);
    assert.ok(!listed.has(e.file), `${where}: 重复登记`);
    listed.add(e.file);
    assert.ok(existsSync(toOs(e.file)), `${where}: 文件不存在`);
  }
  // assets 下的图片都要登记（private 目录除外，那是本机私人文件）
  const walk = (dir) =>
    readdirSync(dir).flatMap((name) => {
      const p = path.join(dir, name);
      if (name === 'private' || name.startsWith('.')) return [];
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
  for (const p of walk(ASSETS)) {
    if (!/\.(jpe?g|png|webp)$/i.test(p)) continue;
    const rel = path.relative(ASSETS, p).split(path.sep).join('/');
    assert.ok(listed.has(rel), `assets/${rel} 没有登记到 manifest.json`);
  }
});

// ── 重做阶段 2–6 加的检查（docs/STAGES-2-6.md 第 3 节、第 5 节）────────────────

/** 一课里所有要作答的题：开场的直觉题加小测题。直觉题没有 id，用 question-N 代替。 */
const allQuestions = (l) =>
  l.sections
    .filter((s) => s.type === 'question')
    .map((s, i) => ({ id: `question-${i + 1}`, ...s }))
    .concat(l.questions || []);

/** 复习抽题的数量（D-39）：普通课 1 到 3 道，收尾课 6 道。 */
const reviewFor = (l) => (l.id.endsWith('-review') ? 6 : Math.min(3, 1 + Math.floor((l.order - 1) / 3)));

test('R-01-1 小测和直觉题的正确答案要错开位置', () => {
  for (const l of Object.values(LESSONS)) {
    const qs = allQuestions(l);
    const counts = [0, 0, 0, 0];
    for (const q of qs) counts[q.answer] += 1;
    const limit = Math.max(2, Math.ceil(qs.length / 2));
    const worst = Math.max(...counts);
    assert.ok(worst <= limit, `${l.id}: ${qs.length} 道题里有 ${worst} 道的正确答案在同一个位置，上限是 ${limit}`);
  }
});

test('R-01-2 正确答案不能总是最长的那个选项', () => {
  for (const l of Object.values(LESSONS)) {
    const qs = allQuestions(l);
    const longest = qs.filter((q) => {
      const right = q.options[q.answer].length;
      return q.options.every((o) => o.length <= right) && q.options.filter((o) => o.length === right).length === 1;
    });
    assert.ok(longest.length <= qs.length - 2, `${l.id}: ${qs.length} 道题里有 ${longest.length} 道的正确答案是唯一最长的选项，至少要有 2 道不是`);
  }
});

test('R-01-3 干扰项不能比正确选项短太多', () => {
  for (const l of Object.values(LESSONS)) {
    for (const q of allQuestions(l)) {
      const right = q.options[q.answer].length;
      const others = q.options.filter((_, i) => i !== q.answer);
      const avg = others.reduce((a, o) => a + o.length, 0) / others.length;
      assert.ok(avg >= right * 0.7, `${l.id} ${q.id}: 干扰项平均 ${avg.toFixed(0)} 字，不到正确选项 ${right} 字的七成`);
    }
  }
});

test('R-01-4 小测题 3 到 4 个互不相同的选项，解析不少于 30 字', () => {
  for (const l of Object.values(LESSONS)) {
    for (const q of l.questions || []) {
      assert.ok(q.options.length >= 3 && q.options.length <= 4, `${l.id} ${q.id}: 选项要有 3 到 4 个，现在是 ${q.options.length} 个`);
      assert.equal(new Set(q.options).size, q.options.length, `${l.id} ${q.id}: 选项有重复`);
      assert.ok(q.explain.trim().length >= 30, `${l.id} ${q.id}: 解析太短（${q.explain.trim().length} 字），要说清为什么`);
    }
  }
});

test('R-01-5 复习抽题的数量按规则', () => {
  for (const l of Object.values(LESSONS)) {
    const quiz = l.sections.find((s) => s.type === 'quiz');
    if (!quiz) continue;
    assert.equal(quiz.review || 0, reviewFor(l), `${l.id}: review 应该是 ${reviewFor(l)}`);
  }
});

test('R-03-1 副线段落都带了角色', () => {
  // 这三课是手法课或选修，没有副线 A
  const NO_A = new Set(['2-6-stability', '3-9-flash-filters', '4-5-output']);
  for (const l of Object.values(LESSONS)) {
    const roles = l.sections.map((s) => s.role);
    if (l.id === '1-10-review' || (l.stage >= 2 && l.id.endsWith('-review'))) {
      assert.ok(roles.includes('history'), `${l.id}: 收尾课要有摄影史一讲（role: 'history'）`);
      assert.ok(roles.includes('review'), `${l.id}: 收尾课要有回看（role: 'review'）`);
      continue;
    }
    if (l.stage < 2) continue;
    assert.ok(roles.includes('sideline-b'), `${l.id}: 缺读片段落（role: 'sideline-b'）`);
    if (!NO_A.has(l.id)) assert.ok(roles.includes('sideline-a'), `${l.id}: 缺构图段落（role: 'sideline-a'）`);
  }
});

/** 支持任务灯的组件。阶段 2–6 用到它们时必须带 goals。 */
const GOAL_WIDGETS = new Set([
  'focal-sim', 'dof-calculator', 'shake-demo', 'light-lab', 'time-slider', 'wb-lab', 'color-board', 'curve-lab',
  'crop-frame', 'local-lab', 'contact-sheet', 'sequence-sorter', 'form-template', 'booklet-print', 'review-board',
  'workflow-steps', 'timeline', 'bucket-demo', 'stops-slider', 'histogram-lab',
]);
/** 算“有互动”的组件。 */
const INTERACTIVE_WIDGETS = new Set([...GOAL_WIDGETS, 'camera-lab', 'ab-choice', 'hotspot']);

test('R-05-10 任务灯：阶段 2–6 的互动组件都带 goals，至少 2 个任务、3 个条件', () => {
  for (const l of Object.values(LESSONS)) {
    if (l.stage < 2) continue;
    for (const s of l.sections) {
      if (s.type !== 'widget' || !GOAL_WIDGETS.has(s.widget)) continue;
      const goals = s.config.goals || [];
      const checks = goals.reduce((a, g) => a + (g.checks || []).length, 0);
      assert.ok(goals.length >= 2 && checks >= 3, `${l.id} 的 ${s.widget}（${s.id}）: goals 要有至少 2 个任务、合计 3 个条件，现在是 ${goals.length} 个任务、${checks} 个条件`);
      for (const g of goals) {
        assert.ok(g.id && g.title && Array.isArray(g.checks) && g.checks.length, `${l.id} 的 ${s.id}: 每个任务要有 id、title 和至少一个条件`);
      }
    }
    // 相机实验室：至少一个任务，每个任务至少 3 个条件
    for (const s of l.sections.filter((x) => x.type === 'widget' && x.widget === 'camera-lab')) {
      const missions = s.config.missions || [];
      assert.ok(missions.length >= 1, `${l.id} 的相机实验室（${s.id}）至少要有一个任务`);
      for (const m of missions) assert.ok((m.conditions || []).length >= 3, `${l.id} 的任务 ${m.id}: 至少 3 个条件`);
    }
  }
});

test('R-03-3 阶段 2–6 每一课都有互动', () => {
  for (const l of Object.values(LESSONS)) {
    if (l.stage < 2) continue;
    const n = l.sections.filter((s) => s.type === 'widget' && INTERACTIVE_WIDGETS.has(s.widget)).length;
    assert.ok(n >= 1, `${l.id}: 没有互动组件`);
  }
});

test('R-06-07 相机实验室的逐课解锁配置（D-41）', () => {
  const ALL = ['aperture', 'shutter', 'program', 'iso', 'isoAuto', 'ec', 'metering'];
  const expected = {
    '1-2-aperture': { modes: ['P', 'A'], controls: ['aperture'] },
    '1-3-shutter': { modes: ['P', 'S', 'A'], controls: ['aperture', 'shutter'] },
    '1-4-iso': { modes: ['P', 'S', 'A'], controls: ['aperture', 'shutter', 'iso'] },
    '1-6-modes': { modes: ['P', 'S', 'A', 'M'], controls: ['aperture', 'shutter', 'program', 'iso'] },
    '1-7-metering': { modes: ['P', 'S', 'A', 'M'], controls: ['aperture', 'shutter', 'program', 'iso', 'ec', 'metering'] },
    '1-9-manual-auto-iso': { modes: ['P', 'S', 'A', 'M'], controls: ALL },
  };
  for (const l of Object.values(LESSONS)) {
    for (const s of l.sections.filter((x) => x.type === 'widget' && x.widget === 'camera-lab')) {
      const u = s.config.unlock;
      if (expected[l.id]) {
        assert.deepEqual(u, expected[l.id], `${l.id} 的相机实验室（${s.id}）unlock 配置不对`);
      } else {
        assert.equal(u, undefined, `${l.id} 的相机实验室（${s.id}）不应该写 unlock（阶段 2 起全部解锁）`);
      }
      if (u) for (const c of u.controls) assert.ok(ALL.includes(c), `${l.id}: 不认识的控件 ${c}`);
    }
  }
});

test('R-09-1 自绘素材的许可规则', () => {
  assert.equal(isAllowedLicense('CC BY-NC-SA 4.0', true), true);
  assert.equal(isAllowedLicense('CC0', true), false, '自绘的图不该标 CC0');
  assert.equal(isAllowedLicense('CC BY-NC-SA 4.0', false), false, '别人的图不收带相同方式共享的');
  assert.equal(isAllowedLicense('CC BY-NC 4.0', false), true);
});

test('R-52 镜头规格的口径（D-52）', () => {
  // 课文里不许把 0.35 米和 120 端绑在一起
  for (const l of Object.values(LESSONS)) {
    const text = JSON.stringify(l);
    assert.ok(!/120\s*(端|mm|毫米)?[^。]{0,12}(靠近到|贴到|最近)|最近对焦距离全焦段约\s*0\.35/.test(text), `${l.id}: 出现了“120 端 + 0.35 米”这种说法（D-52）`);
  }
});

// 【第 0 波已通过，不要改】课程数据的校验：每篇课文、术语表、机身镜头档案、亮度表、资源清单。
// 课文写错了这里会报，按提示改数据，不要改这个文件。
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
    else {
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

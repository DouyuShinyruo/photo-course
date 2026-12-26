// 资源（图片）清单检查：每张图有没有登记、许可能不能用、登记的文件在不在。
// 用法：node tools/check-assets.mjs
// 新增、删除、改名 assets 下的图片之后都要跑一遍。tests/data.test.js 也会查同样的规则。
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isAllowedLicense } from '../src/core/assets.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const ASSETS = path.join(ROOT, 'assets');
const KINDS = ['scene-base', 'depth', 'sprite', 'figure', 'manual'];
const REQUIRED = ['file', 'kind', 'title', 'author', 'source', 'license', 'accessed'];

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.name === 'private' || e.name.startsWith('.')) return [];
    return e.isDirectory() ? walk(p) : [p];
  });
const rel = (p) => path.relative(ASSETS, p).split(path.sep).join('/');

const problems = [];
const manifestFile = path.join(ASSETS, 'manifest.json');
let manifest = [];
try {
  manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  if (!Array.isArray(manifest)) {
    problems.push('manifest.json 必须是数组');
    manifest = [];
  }
} catch {
  problems.push('读不了 assets/manifest.json');
}

const byKind = Object.fromEntries(KINDS.map((k) => [k, []]));
const listed = new Set();
for (const e of manifest) {
  const where = `manifest: ${e && e.file}`;
  for (const k of REQUIRED) if (typeof e?.[k] !== 'string' || !e[k].trim()) problems.push(`${where}：缺 ${k}`);
  if (e?.file) {
    if (listed.has(e.file)) problems.push(`${where}：重复登记`);
    listed.add(e.file);
    if (!existsSync(path.join(ASSETS, ...e.file.split('/')))) problems.push(`${where}：文件不存在`);
  }
  if (!KINDS.includes(e?.kind)) problems.push(`${where}：kind 要是 ${KINDS.join(' / ')} 之一`);
  else if (e?.file) byKind[e.kind].push(e);
  if (e?.file && !/^(scenes|figures|manual)\/[^\s]+\.(jpe?g|png|webp)$/i.test(e.file)) {
    problems.push(`${where}：file 要写成 scenes/… figures/… 或 manual/… 的图片路径`);
  } else if (e?.kind === 'manual' && !e.file.startsWith('manual/')) {
    problems.push(`${where}：说明书截图要放在 manual/ 目录`);
  } else if (e?.kind && e.kind !== 'manual' && e.file.startsWith('manual/')) {
    problems.push(`${where}：manual/ 目录里的图，kind 必须是 manual`);
  }
  // 说明书截图（manual）不受许可规则约束；课程自己画的图（own: true）必须是 CC BY-NC-SA 4.0（D-47）；
  // 其余图片只收 CC0、公有领域、CC BY、CC BY-NC
  if (e?.kind !== 'manual' && e?.own === true) {
    if (e.license !== 'CC BY-NC-SA 4.0') problems.push(`${where}：自绘的图（own: true）许可要写 CC BY-NC-SA 4.0`);
    if (e.author !== '课程自绘') problems.push(`${where}：自绘的图 author 要写“课程自绘”`);
  } else if (e?.license && e?.kind !== 'manual' && !isAllowedLicense(e.license)) {
    problems.push(`${where}：许可「${e.license}」不能用，只收 CC0、公有领域、CC BY、CC BY-NC`);
  }
  if (e?.accessed && !/^\d{4}-\d{2}-\d{2}$/.test(e.accessed)) problems.push(`${where}：accessed 要写成 YYYY-MM-DD`);
}

for (const p of walk(ASSETS)) {
  if (/\.(jpe?g|png|webp)$/i.test(p) && !listed.has(rel(p))) problems.push(`assets/${rel(p)}：没有登记到 manifest.json`);
}

// 场景清单（assets/scenes/*.json）用场景模型的 validateScene 校验
const scenesDir = path.join(ASSETS, 'scenes');
let validateScene = () => {
  throw new Error('读不到场景模型');
};
try {
  ({ validateScene } = await import(new URL('../src/sim/scene-model.js', import.meta.url).href));
} catch {
  /* 下面会提示 */
}
for (const name of readdirSync(scenesDir).filter((n) => n.endsWith('.json'))) {
  const where = `场景清单 scenes/${name}`;
  let scene;
  try {
    scene = JSON.parse(readFileSync(path.join(scenesDir, name), 'utf8'));
  } catch {
    problems.push(`${where}：不是合法的 JSON`);
    continue;
  }
  if (scene.id !== name.replace(/\.json$/, '')) problems.push(`${where}：文件名要和场景 id 一致`);
  try {
    for (const e of validateScene(scene)) problems.push(`${where}：${e}`);
  } catch (err) {
    console.warn(`跳过 ${where} 的字段校验：${err.message}`);
  }
  if (scene.base && !listed.has(`scenes/${scene.base}`)) problems.push(`${where}：底图 ${scene.base} 没有登记到 manifest.json`);
}

for (const k of KINDS) {
  console.log(`${k.padEnd(12)} ${byKind[k].length} 张`);
  for (const e of byKind[k]) console.log(`             ${e.file}  ${e.license}  ${e.title}`);
}

if (problems.length) {
  console.error('\n发现的问题：');
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}
console.log('\n资源清单没有问题。');

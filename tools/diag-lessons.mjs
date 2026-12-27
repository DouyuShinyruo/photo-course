// 课文体检：逐课列出内容标准里能自动检查的各条哪里不过。写课文的人自检、主会话验收都用它。
// 用法：node tools/diag-lessons.mjs            全部课文
//       node tools/diag-lessons.mjs 2 5        只看阶段 2 和阶段 5
//       node tools/diag-lessons.mjs --brief    只列不过的课
// 和 tests/data.test.js 里的同名检查保持一致；这里多了几条测试里没有的（配图是否登记、术语是否存在、任务条件名是否认识）。
// 有任何一处不过时退出码是 1。
import process from 'node:process';
import { LESSONS } from '../data/lessons/index.js';
import { GLOSSARY } from '../data/glossary.js';
import { validateLesson } from '../src/core/schema.js';
import { widgetTypes } from '../src/widgets/index.js';

const argv = process.argv.slice(2);
const stages = argv.filter((a) => /^\d+$/.test(a)).map(Number);
const brief = argv.includes('--brief');
const manifestFiles = new Set(JSON.parse((await import('node:fs')).readFileSync(new URL('../assets/manifest.json', import.meta.url), 'utf8')).map((e) => e.file));

const NO_A = new Set(['2-6-stability', '3-9-flash-filters', '4-5-output']);
const GOAL_WIDGETS = new Set([
  'focal-sim', 'dof-calculator', 'shake-demo', 'light-lab', 'time-slider', 'wb-lab', 'color-board', 'curve-lab',
  'crop-frame', 'local-lab', 'contact-sheet', 'sequence-sorter', 'form-template', 'booklet-print', 'review-board',
  'workflow-steps', 'timeline', 'bucket-demo', 'stops-slider', 'histogram-lab',
]);
const INTERACTIVE = new Set([...GOAL_WIDGETS, 'camera-lab', 'ab-choice', 'hotspot']);
const CONDITION_TYPES = new Set(['brightness', 'exposure', 'light', 'noClipHigh', 'noClipLow', 'luma', 'subjectSharp', 'frozen', 'motionBlur', 'backgroundBlur', 'deepFocus', 'steady', 'noise', 'settings']);
const reviewFor = (l) => (l.id.endsWith('-review') ? 6 : Math.min(3, 1 + Math.floor((l.order - 1) / 3)));
const registered = new Set(widgetTypes());

let bad = 0;
const out = [];
for (const l of Object.values(LESSONS)) {
  if (stages.length && !stages.includes(l.stage)) continue;
  const p = [];
  for (const e of validateLesson(l)) p.push(`✗结构 ${e}`);
  const roles = l.sections.map((s) => s.role);
  const isReview = l.id === '1-10-review' || (l.stage >= 2 && l.id.endsWith('-review'));
  if (isReview) {
    if (!roles.includes('history')) p.push("✗R-03-1 收尾课要有摄影史一讲（role: 'history'）");
    if (!roles.includes('review')) p.push("✗R-03-1 收尾课要有回看（role: 'review'）");
  } else if (l.stage >= 2) {
    if (!roles.includes('sideline-b')) p.push("✗R-03-1 缺读片段落（role: 'sideline-b'）");
    if (!NO_A.has(l.id) && !roles.includes('sideline-a')) p.push("✗R-03-1 缺构图段落（role: 'sideline-a'）");
  }
  for (const s of l.sections) {
    if (s.type === 'figure' && !manifestFiles.has(String(s.src || '').replace(/^assets\//, ''))) p.push(`✗配图 ${s.src} 还没在 assets/manifest.json 里登记`);
    if (s.type === 'widget' && !registered.has(s.widget)) p.push(`✗组件 ${s.widget} 还没做好`);
    if (s.type === 'widget' && l.stage >= 2 && GOAL_WIDGETS.has(s.widget)) {
      const goals = s.config.goals || [];
      const checks = goals.reduce((a, g) => a + (g.checks || []).length, 0);
      if (!(goals.length >= 2 && checks >= 3)) p.push(`✗R-05-10 ${s.widget}（${s.id}）: goals 要有至少 2 个任务、合计 3 个条件，现在是 ${goals.length} 个任务、${checks} 个条件`);
      for (const g of goals) {
        if (!(g.id && g.title && Array.isArray(g.checks) && g.checks.length)) p.push(`✗R-05-10 ${s.id}: 每个任务要有 id、title 和至少一个条件`);
        for (const c of g.checks || []) if (!c.label) p.push(`✗任务灯 ${s.id} 的任务 ${g.id}: 条件 ${c.key} 缺 label（面板上显示的名字）`);
      }
    }
    if (s.type === 'widget' && s.widget === 'camera-lab') {
      if (l.stage >= 2 && s.config.unlock) p.push(`✗R-06-07 阶段 2 起不该写 unlock`);
      const missions = s.config.missions || [];
      if (l.stage >= 2 && !missions.length) p.push(`✗R-05-10 相机实验室（${s.id}）至少要有一个任务`);
      for (const m of missions) {
        if ((m.conditions || []).length < 3) p.push(`✗R-05-10 任务 ${m.id}: 至少 3 个条件`);
        for (const c of m.conditions || []) if (!CONDITION_TYPES.has(c.type)) p.push(`✗任务 ${m.id}: 不认识的条件类型 ${c.type}`);
      }
    }
  }
  if (l.stage >= 2 && !l.sections.some((s) => s.type === 'widget' && INTERACTIVE.has(s.widget))) p.push('✗R-03-3 这一课没有互动组件');
  const quiz = l.sections.find((s) => s.type === 'quiz');
  if (quiz && (quiz.review || 0) !== reviewFor(l)) p.push(`✗R-01-5 review 是 ${quiz.review || 0}，应为 ${reviewFor(l)}`);
  const text = JSON.stringify(l);
  if (/120\s*(端|mm|毫米)?[^。]{0,12}(靠近到|贴到|最近)|最近对焦距离全焦段约\s*0\.35/.test(text)) p.push('✗R-52 出现了“120 端 + 0.35 米”这种说法');
  if (!/^\d+$/.test(String(l.durationMin)) || l.durationMin < 30 || l.durationMin > 45) p.push(`✗5.7 durationMin 是 ${l.durationMin}，应在 30–45 之间`);
  if (l.status !== 'ready') p.push(`△ status 还是 '${l.status}'（定稿要改成 'ready'）`);
  const terms = new Set();
  for (const m of text.matchAll(/\{\{([a-z0-9-]+)\}\}/g)) terms.add(m[1]);
  const missing = [...terms].filter((t) => !GLOSSARY[t]);
  if (missing.length) p.push(`✗术语表里没有：${missing.join('、')}`);
  bad += p.filter((x) => x.startsWith('✗')).length;
  if (brief && !p.length) continue;
  out.push(`${p.length ? (p.some((x) => x.startsWith('✗')) ? '✗' : '△') : '✓'} ${l.id}  ${l.title || ''}`);
  out.push(...p.map((x) => `    ${x}`));
}
console.log(out.join('\n'));
console.log(bad ? `\n${bad} 处不过（小测质量另见 node tools/diag-quiz.mjs）。` : '\n全部通过（小测质量另见 node tools/diag-quiz.mjs）。');
process.exit(bad ? 1 : 0);

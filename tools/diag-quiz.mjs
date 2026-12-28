// 小测质量诊断：把 tests/data.test.js 里 R-01 的五条规则逐课展开，列出每一处不过的地方和改法线索。
// 用法：node tools/diag-quiz.mjs                 全部课文
//       node tools/diag-quiz.mjs 1 3              只看阶段 1 和阶段 3
// 有任何一处不过时退出码是 1（写课文的人自检用）。
import process from 'node:process';
import { LESSONS } from '../data/lessons/index.js';

const stages = process.argv.slice(2).map(Number).filter((n) => !Number.isNaN(n));
const allQuestions = (l) =>
  l.sections
    .filter((s) => s.type === 'question')
    .map((s, i) => ({ id: `question-${i + 1}`, ...s }))
    .concat(l.questions || []);
/** 复习抽题的数量（D-39）：普通课 1 到 3 道，收尾课 6 道。 */
const reviewFor = (l) => (l.id.endsWith('-review') ? 6 : Math.min(3, 1 + Math.floor((l.order - 1) / 3)));

let bad = 0;
const lines = [];
for (const l of Object.values(LESSONS)) {
  if (stages.length && !stages.includes(l.stage)) continue;
  const qs = allQuestions(l);
  const counts = [0, 0, 0, 0];
  for (const q of qs) counts[q.answer] += 1;
  const limit = Math.max(2, Math.ceil(qs.length / 2));
  const worst = Math.max(...counts);
  const quiz = l.sections.find((s) => s.type === 'quiz');
  const review = quiz ? quiz.review || 0 : null;
  const problems = [];
  if (worst > limit) problems.push(`✗R-01-1 ${worst} 道题的正确答案在同一个位置，上限 ${limit}`);
  if (quiz && review !== reviewFor(l)) problems.push(`✗R-01-5 review 是 ${review}，应为 ${reviewFor(l)}`);
  let longest = 0;
  for (const q of qs) {
    const right = q.options[q.answer].length;
    const isLongest = q.options.every((o) => o.length <= right) && q.options.filter((o) => o.length === right).length === 1;
    if (isLongest) longest += 1;
    const others = q.options.filter((_, i) => i !== q.answer);
    const avg = others.reduce((a, o) => a + o.length, 0) / others.length;
    const flags = [];
    if (avg < right * 0.7) flags.push(`✗R-01-3 干扰项平均 ${avg.toFixed(0)} 字，不到正确选项 ${right} 字的七成`);
    if ('explain' in q && q.explain.trim().length < 30) flags.push(`✗R-01-4 解析只有 ${q.explain.trim().length} 字`);
    if (flags.length) {
      problems.push(`    ${q.id}: 选项字数 [${q.options.map((o) => o.length).join(',')}] 答案在第 ${q.answer + 1} 个　${flags.join('；')}`);
    }
  }
  if (longest > qs.length - 2) problems.push(`✗R-01-2 ${longest} 道题的正确答案是唯一最长的选项，上限 ${qs.length - 2}（至少 ${qs.length - longest} 道要改成并列最长或更短）`);
  if (!quiz) problems.push('（这一课没有小测）');
  lines.push(`${problems.length ? '✗' : '✓'} ${l.id}  题数 ${qs.length}  答案位置 ${qs.map((q) => q.answer + 1).join(' ')}`);
  lines.push(...problems);
  bad += problems.filter((p) => p.includes('✗')).length;   // 逐题的行是缩进的，按“含 ✗”数，别漏掉
}
console.log(lines.join('\n'));
console.log(bad ? `\n${bad} 处不过。` : '\n全部通过。');
process.exit(bad ? 1 : 0);

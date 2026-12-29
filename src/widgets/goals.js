// 任务灯。【重做 R05，docs/STAGES-2-6.md 4.1】
// 所有互动组件共用的一块“任务 + 条件”面板，对应主计划 3.2 的第 3 步：
// 多个条件同时满足才过关，边调边亮灯。相机实验室有自己的任务面板，不走这里。
//
// config.goals = [
//   { id, title, hint?, checks: [ { key, label, eq }, { key, label, min, max }, { key, label, in: [...] } ] },
// ]
//   id / title / hint / label 都是课文内容，写在课文里，组件代码里不许出现。
//   key 是组件 getState() 返回对象里的一级字段名。
//   条件三种写法：{ eq } 等于；{ min, max } 范围（可以只给一端，含端点）；{ in } 在列表里。
//   state 里取不到这个字段（undefined）或是 NaN：这一条不通过，面板上显示“—”。
//   面板上显示的是现在的取值：布尔值显示成“是 / 否”，数字最多两位小数。取值是组件内部的英文代号时
//   （比如手稳程度的 steady / normal / shaky），给条件加 names: { steady: '手稳', … }，面板换成中文；判定不受影响。
//
// evaluateGoals(goals, state)  纯函数，Node 里也能跑：
//   → [{ id, title, passed, checks: [{ key, value, passed, target }] }]，和 goals 等长同序
//   goals 不是数组、任务没有 id 或 title、checks 为空、条件写错：抛 Error，不要静默判成不通过。
//
// attachGoals(root, config, ctx, getState) → { el, refresh } | null     要 DOM
//   在 root 里画任务面板；组件每次状态变了调一次 refresh()。
//   某个任务第一次全部通过时，调用一次 ctx.markResult(ctx.widgetId, { passed: [那个任务的 id] })。
//   可选 config.holdGoals: true，或单个任务写 hold: true：这一盏亮过就保持亮——之后学员换了设置、条件不再成立，
//   这一行留着达成时的读数，li 上多一个 data-held="true"。给焦段、时刻这种“单选”的组件用（几盏灯互相排斥，
//   不这样的话换一档前一盏就灭）。默认不保持：排序器“导出”这类任务，状态变了灯灭了才对。
//   config 里没有 goals：返回 null，什么都不画。
//   钩子：[data-role="goal-panel"] > [data-role="goal-list"] > li[data-goal="id"][data-passed="true|false"]
//         条件：li[data-check="key"][data-passed="true|false"]

import { el } from '../core/dom.js';
import { widgetStyle } from './style.js';

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function evalCheck(check, state, where) {
  if (!isObj(check) || typeof check.key !== 'string' || !check.key) throw new Error(`${where}：条件要写成 { key, label, eq } 或 { key, label, min, max } 或 { key, label, in }`);
  const withEq = has(check, 'eq');
  const withMin = has(check, 'min');
  const withMax = has(check, 'max');
  const withIn = has(check, 'in');
  if (withEq && (withMin || withMax || withIn)) throw new Error(`${where}：eq 不能和 min / max / in 混用`);
  if (!withEq && !withMin && !withMax && !withIn) throw new Error(`${where}：条件缺 eq、min、max 或 in`);
  if (withMin && typeof check.min !== 'number') throw new Error(`${where}：min 要是数字`);
  if (withMax && typeof check.max !== 'number') throw new Error(`${where}：max 要是数字`);
  if (withIn && !Array.isArray(check.in)) throw new Error(`${where}：in 要是数组`);

  const value = isObj(state) ? state[check.key] : undefined;
  let passed = false;
  if (value !== undefined && !(typeof value === 'number' && Number.isNaN(value))) {
    if (withEq) passed = value === check.eq;
    else if (withIn) passed = check.in.includes(value);
    else if (typeof value === 'number') passed = (!withMin || value >= check.min) && (!withMax || value <= check.max);
  }
  const target = withEq ? check.eq : withIn ? check.in : { ...(withMin ? { min: check.min } : {}), ...(withMax ? { max: check.max } : {}) };
  return { key: check.key, value: value === undefined ? null : value, passed, target };
}

/** 逐条判定。见文件头。 */
export function evaluateGoals(goals, state = {}) {
  if (!Array.isArray(goals)) throw new Error('goals 必须是数组');
  return goals.map((goal, gi) => {
    const where = `goals[${gi}]${goal && goal.id ? `（${goal.id}）` : ''}`;
    if (!isObj(goal) || typeof goal.id !== 'string' || !goal.id) throw new Error(`${where}：任务要有 id`);
    if (typeof goal.title !== 'string' || !goal.title.trim()) throw new Error(`${where}：任务要有 title`);
    if (!Array.isArray(goal.checks) || !goal.checks.length) throw new Error(`${where}：任务至少要有一个条件`);
    const checks = goal.checks.map((c, ci) => evalCheck(c, state, `${where} 的第 ${ci + 1} 个条件`));
    return { id: goal.id, title: goal.title, passed: checks.every((c) => c.passed), checks };
  });
}

const CSS = `
  .goal-panel { margin-top: 14px; border: 1px solid var(--line); border-left: 4px solid var(--c-ec); border-radius: 0 var(--radius) var(--radius) 0; background: var(--paper); padding: 10px 14px; }
  .goal-head { margin: 0 0 6px; font-weight: 600; font-size: 14px; color: var(--muted); }
  .goal-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .goal-list > li { padding-left: 22px; position: relative; }
  .goal-list > li::before { content: "○"; position: absolute; left: 0; top: 0; color: var(--muted); font-weight: 700; }
  .goal-list > li[data-passed="true"]::before { content: "●"; color: var(--c-ec); }
  .goal-title { font-weight: 600; }
  .goal-list > li[data-passed="true"] .goal-title { color: var(--c-ec); }
  .goal-checks { list-style: none; margin: 2px 0 0; padding: 0; font-size: 14px; display: grid; gap: 2px; }
  .goal-checks li { color: var(--muted); }
  .goal-checks li[data-passed="true"] { color: var(--c-ec); }
  .goal-checks li[data-passed="false"] { color: var(--c-meter); }
  .goal-hint { margin: 4px 0 0; font-size: 13px; color: var(--muted); }
  .goal-hint[hidden] { display: none; }
`;

// names：可选的“取值 → 显示文字”对照，见文件头
const show = (v, names) => {
  if (v === null) return '—';
  if (typeof v === 'boolean') return v ? '是' : '否';
  if (typeof v === 'string' && isObj(names) && has(names, v)) return String(names[v]);
  if (typeof v === 'number') return String(Math.round(v * 100) / 100);
  if (Array.isArray(v)) return v.map((x) => show(x, names)).join(' / ');
  if (isObj(v)) return Object.entries(v).map(([k, x]) => `${k} ${show(x, names)}`).join('，');
  return String(v);
};

/** 画任务面板。见文件头。 */
export function attachGoals(root, config, ctx, getState) {
  const goals = config && config.goals;
  if (!goals) return null;
  widgetStyle('goals', CSS);

  const panel = el('div', { class: 'goal-panel', dataset: { role: 'goal-panel' } });
  const progress = el('span', { dataset: { role: 'goal-progress' } });
  panel.append(el('p', { class: 'goal-head' }, '任务 ', progress));
  const list = el('ul', { dataset: { role: 'goal-list' } });
  const rows = goals.map((goal) => {
    const li = el('li', { dataset: { goal: goal.id, passed: 'false' } });
    li.append(el('span', { class: 'goal-title', text: goal.title }));
    const checks = el('ul', { class: 'goal-checks' });
    const checkEls = goal.checks.map((check) => {
      const row = el('li', { dataset: { check: check.key, passed: 'false' } });
      checks.append(row);
      return row;
    });
    li.append(checks);
    const hint = el('p', { class: 'goal-hint', hidden: true, text: goal.hint || '' });
    if (goal.hint) li.append(hint);
    list.append(li);
    return { goal, li, checkEls, hint };
  });
  panel.append(list);
  root.append(panel);

  const reported = new Set();      // 报过成绩的任务
  const litOnce = new Set();      // 亮过的任务
  function refresh() {
    const result = evaluateGoals(goals, getState());
    let passedCount = 0;
    const newly = [];
    result.forEach((r, i) => {
      const row = rows[i];
      if (r.passed) litOnce.add(r.id);
      const held = !r.passed && litOnce.has(r.id) && (has(row.goal, 'hold') ? !!row.goal.hold : !!(config && config.holdGoals));
      row.li.dataset.passed = String(r.passed || held);
      row.li.dataset.held = String(held);
      if (r.passed || held) passedCount += 1;
      if (held) return;   // 亮过的灯保持亮，行里留着达成时的读数
      r.checks.forEach((c, ci) => {
        const node = row.checkEls[ci];
        const check = row.goal.checks[ci];
        const label = check.label || c.key;
        node.dataset.passed = String(c.passed);
        node.textContent = `${label}：${show(c.value, check.names)} · ${c.passed ? '通过' : '未通过'}`;
      });
      if (row.hint) row.hint.hidden = r.passed;
      if (r.passed && !reported.has(r.id)) {
        reported.add(r.id);
        newly.push(r.id);
      }
    });
    progress.textContent = `${passedCount} / ${result.length}`;
    for (const id of newly) if (ctx && typeof ctx.markResult === 'function') ctx.markResult(ctx.widgetId, { passed: [id] });
    return result;
  }

  refresh();
  return { el: panel, refresh };
}

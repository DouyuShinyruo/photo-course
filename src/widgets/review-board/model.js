// 回看板的纯计算。【重做 R19，docs/STAGES-2-6.md 11.3】不碰 DOM，Node 里也能测
// （tests/widgets.test.js 的 R-19-01、R-19-02）。
//
// buildItems(list, stages, exclude) → [{ id, title, stage, order, goal }]
//   list    排好序的全部课文（ctx.list），每一项有 id、title、stage、order、sections
//   stages  阶段编号数组。省略或 undefined 是全部阶段；空数组什么都不列
//   exclude 不列进来的课文 id 数组（选修课的作业不算进回看）。可省略
//   只返回含 type: 'assignment' 段的课文，goal 是作业卡的 card.goal
//   按 stage 从小到大、再按 order 从小到大排，同序保持 list 里的先后。不改原数组
//
// groupByStage(items) → [{ stage, items }]   按阶段归组，stage 从小到大；组内保持 items 里的顺序
//
// SCORES                            打分的五档：[1, 2, 3, 4, 5]
// cleanEntry(v) → { score, note } | null
//                                   score 是 1 到 5 的整数，没打分是 null；note 是字符串。
//                                   两样都没有时返回 null（这一条不用存）
// cleanDraft(v) → { [课文 id]: { score, note } }
//                                   整理一份草稿。不是对象、条目不成形的丢掉，不抛错
// summarize(items, entries) → { total, rated, notes, byStage, done }   和组件 getState() 的形状一样
//   rated   打过分的项数
//   notes   评语不是空白的项数（和打没打分无关）
//   byStage { [阶段]: { total, rated } }
//   done    全部评过。一项都没有时是 false：没有东西可评，不算完成

export const SCORES = Object.freeze([1, 2, 3, 4, 5]);

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 挑出有作业的课文并排好序。见文件头。 */
export function buildItems(list, stages, exclude) {
  let wanted = null;
  const skipped = new Set(Array.isArray(exclude) ? exclude.map(String) : []);
  if (stages !== undefined && stages !== null) {
    // 写错类型（比如漏了方括号）直接报出来：悄悄当成“全部”会把别的阶段也列上去
    if (!Array.isArray(stages)) throw new Error('review-board 的 stages 要写成阶段编号的数组');
    // 按字符串比：数据里写成 '2' 和写成 2 是同一个阶段
    wanted = new Set(stages.map(String));
  }
  return (Array.isArray(list) ? list : [])
    .map((lesson) => {
      if (!isObj(lesson) || typeof lesson.id !== 'string') return null;
      const sections = Array.isArray(lesson.sections) ? lesson.sections : [];
      const first = sections.find((s) => isObj(s) && s.type === 'assignment');
      if (!first) return null;
      if (wanted && !wanted.has(String(lesson.stage))) return null;
      if (skipped.has(String(lesson.id))) return null;
      const card = isObj(first.card) ? first.card : {};
      return {
        id: lesson.id,
        title: typeof lesson.title === 'string' ? lesson.title : '',
        stage: lesson.stage,
        order: lesson.order,
        goal: typeof card.goal === 'string' ? card.goal : '',
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.stage - b.stage || a.order - b.order);
}

/** 按阶段归组。见文件头。 */
export function groupByStage(items) {
  const groups = [];
  const byKey = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    if (!isObj(item)) continue;
    const key = String(item.stage);
    let group = byKey.get(key);
    if (!group) {
      group = { stage: item.stage, items: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups.sort((a, b) => a.stage - b.stage);
}

/** 整理草稿里的一条。见文件头。 */
export function cleanEntry(value) {
  if (!isObj(value)) return null;
  const raw = value.score;
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
  const score = Number.isInteger(n) && SCORES.includes(n) ? n : null;
  const note = typeof value.note === 'string' ? value.note : '';
  return score === null && note === '' ? null : { score, note };
}

/** 整理整份草稿。见文件头。 */
export function cleanDraft(value) {
  // 不带原型的对象：课文 id 拿来当键，不会撞上 Object.prototype 上的成员
  const out = Object.create(null);
  if (!isObj(value)) return out;
  for (const [id, entry] of Object.entries(value)) {
    const clean = cleanEntry(entry);
    if (clean) out[id] = clean;
  }
  return out;
}

/** 算回看板的状态。见文件头。 */
export function summarize(items, entries) {
  const table = isObj(entries) ? entries : {};
  const list = Array.isArray(items) ? items : [];
  const byStage = {};
  let rated = 0;
  let notes = 0;
  for (const item of list) {
    const row = (byStage[String(item.stage)] ||= { total: 0, rated: 0 });
    row.total += 1;
    const entry = table[item.id];
    if (!isObj(entry)) continue;
    if (entry.score != null) {
      rated += 1;
      row.rated += 1;
    }
    if (entry.note.trim() !== '') notes += 1;
  }
  return { total: list.length, rated, notes, byStage, done: list.length > 0 && rated === list.length };
}

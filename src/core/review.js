// 复习题：每课小测前面，从以前学过的课里抽几道旧题。

/**
 * 挑 n 道复习题。只从 currentId 之前的课里挑（按 list 的顺序），不挑本课的题。
 * 排序规则：先挑上次答错的，再挑做过的次数少的；完全一样时保持课程顺序，所以结果是确定的。
 * 返回的题目是原题的拷贝，多一个 from 字段（出处课的标题）。
 */
export function pickReviewQuestions(list, store, currentId, n = 2) {
  const cur = list.find((l) => l.id === currentId);
  if (!cur || n <= 0) return [];
  const quiz = store.getState().quiz;
  const candidates = [];
  for (const l of list) {
    if (l === cur) break;
    for (const q of l.questions || []) {
      const s = quiz[q.id];
      candidates.push({ ...q, from: l.title, wrong: !!s && s.correct < s.total, seen: s ? s.total : 0 });
    }
  }
  candidates.sort((a, b) => Number(b.wrong) - Number(a.wrong) || a.seen - b.seen);
  return candidates.slice(0, n).map(({ wrong, seen, ...q }) => q);
}

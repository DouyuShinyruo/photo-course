// 解锁规则：一课的前置课都标记学完了，这一课才打开。

/** 按阶段、再按课序排好的一课列表。 */
export function orderedLessons(lessons) {
  return Object.values(lessons).sort((a, b) => a.stage - b.stage || a.order - b.order);
}

/** 前置课 id。课文里写了非空的 prereq 就用它，否则默认是顺序上的前一课。 */
export function prereqOf(lesson, list) {
  if (Array.isArray(lesson.prereq) && lesson.prereq.length) return lesson.prereq;
  const i = list.findIndex((l) => l.id === lesson.id);
  return i > 0 ? [list[i - 1].id] : [];
}

export function isUnlocked(lesson, list, store) {
  return prereqOf(lesson, list).every((id) => store.isCompleted(id));
}

/** 上一课和下一课，没有时为 null。 */
export function neighbors(list, id) {
  const i = list.findIndex((l) => l.id === id);
  return {
    prev: i > 0 ? list[i - 1] : null,
    next: i >= 0 && i < list.length - 1 ? list[i + 1] : null,
  };
}

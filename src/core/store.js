// 学习进度。存在浏览器的 localStorage 里，没有账号。
// 数据形状（版本 1）：{ v: 1, completed: [], checks: {}, quiz: {} }
//   completed  学完的课 id
//   checks     设置清单的勾选：{ 课id: { 条目id: true } }
//   quiz       每道题的作答记录：{ 题id: { correct, total } }

export const STORAGE_KEY = 'photo-course.v1';

export function emptyState() {
  return { v: 1, completed: [], checks: {}, quiz: {} };
}

/** 测试用的内存存储，接口和 localStorage 一样。 */
export function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  };
}

/** 浏览器里的 localStorage；不可用时返回 null。 */
export function defaultStorage() {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function load(storage) {
  try {
    const raw = storage && storage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const s = JSON.parse(raw);
    if (!s || s.v !== 1) return emptyState();
    return { ...emptyState(), ...s };
  } catch {
    return emptyState();
  }
}

/** 创建进度存储。storage 传 null 表示不持久化。 */
export function createStore(storage) {
  let state = load(storage);
  const save = () => {
    try {
      if (storage) storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* 存不了就算了，不影响这次使用 */
    }
  };
  return {
    getState: () => state,
    isCompleted: (id) => state.completed.includes(id),
    completeLesson(id) {
      if (!state.completed.includes(id)) state.completed.push(id);
      save();
    },
    isChecked: (lessonId, itemId) => !!(state.checks[lessonId] && state.checks[lessonId][itemId]),
    setCheck(lessonId, itemId, value) {
      state.checks[lessonId] = state.checks[lessonId] || {};
      state.checks[lessonId][itemId] = !!value;
      save();
    },
    recordQuiz(questionId, correct) {
      const q = (state.quiz[questionId] = state.quiz[questionId] || { correct: 0, total: 0 });
      q.total += 1;
      if (correct) q.correct += 1;
      save();
    },
    reset() {
      state = emptyState();
      save();
    },
  };
}

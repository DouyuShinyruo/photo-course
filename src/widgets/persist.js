// 表单草稿的存取。【重做 R08，docs/STAGES-2-6.md 4.4】D-50
// 草稿存在 localStorage 的一个独立键里（photo-course.drafts.v1 → { <key>: <值> }），
// 不动进度存储（src/core/store.js，photo-course.v1）的形状，所以 C-02 测试锁着的东西不受影响。
//
//   const drafts = createDraftStore(storage, key?)   用给定的 storage 对象工作（Node 测试用）；两项都可省略
//   drafts.load(key) → 值 | null          没有这份草稿、存储坏了、存的不是 JSON：都返回 null，不抛错
//   drafts.save(key, 值) → true | false   值必须能转成 JSON（undefined、循环引用返回 false）；写不进去返回 false
//   drafts.clear(key) → true | false
// 页面上的组件直接用导出的 loadDraft / saveDraft / clearDraft（用浏览器的 localStorage）。

const DEFAULT_KEY = 'photo-course.drafts.v1';

const nullStorage = {
  getItem: () => null,
  setItem: () => false,
  removeItem: () => false,
};

const browserStorage = () => {
  try {
    return globalThis.localStorage || nullStorage;
  } catch {
    return nullStorage;
  }
};

export function createDraftStore(storage = browserStorage(), key = DEFAULT_KEY) {
  const read = () => {
    try {
      const raw = storage.getItem(key);
      const obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
    } catch {
      return {};
    }
  };
  const write = (obj) => {
    try {
      storage.setItem(key, JSON.stringify(obj));
      return true;
    } catch {
      return false;
    }
  };
  const copy = (value) => {
    // 先序列化再还原：循环引用、函数这类存不了的东西在这里挡下来
    let text;
    try {
      text = JSON.stringify(value);
    } catch {
      return undefined;
    }
    if (text === undefined) return undefined;
    try {
      return JSON.parse(text);
    } catch {
      return undefined;
    }
  };
  return {
    load(k) {
      const obj = read();
      return Object.prototype.hasOwnProperty.call(obj, k) ? obj[k] : null;
    },
    save(k, value) {
      const safe = copy(value);
      if (safe === undefined) return false;
      const obj = read();
      obj[k] = safe;
      return write(obj);
    },
    clear(k) {
      const obj = read();
      if (!Object.prototype.hasOwnProperty.call(obj, k)) return true;
      delete obj[k];
      return write(obj);
    },
  };
}

export const loadDraft = (key) => createDraftStore().load(key);
export const saveDraft = (key, value) => createDraftStore().save(key, value);
export const clearDraft = (key) => createDraftStore().clear(key);

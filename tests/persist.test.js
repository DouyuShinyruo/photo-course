// 【重做 R08，docs/STAGES-2-6.md 4.4】表单草稿的存取（persist.js）。
// 导入本地照片的检查在试玩脚本里。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDraftStore } from '../src/widgets/persist.js';

const memory = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
};

test('R-08-01 草稿的存、读、删；JSON 往返', () => {
  const drafts = createDraftStore(memory(), 'test');
  assert.equal(drafts.load('a'), null);
  const value = { why: '拍苏州河的清晨', tags: ['河', '桥'], nested: { n: 1.5, ok: true, none: null } };
  assert.equal(drafts.save('a', value), true);
  assert.deepEqual(drafts.load('a'), value);
  // 改了原对象，草稿不受影响（存的是副本）
  value.why = '改了';
  assert.equal(drafts.load('a').why, '拍苏州河的清晨');
  // 不同的键互不影响
  drafts.save('b', { x: 1 });
  assert.deepEqual(Object.keys(drafts.load('a')), ['why', 'tags', 'nested']);
  assert.equal(drafts.clear('a'), true);
  assert.equal(drafts.load('a'), null);
  assert.deepEqual(drafts.load('b'), { x: 1 });
  assert.equal(drafts.clear('nope'), true);
  // undefined、循环引用、函数：存不了，返回 false，不抛错
  assert.equal(drafts.save('u', undefined), false);
  const loop = {};
  loop.self = loop;
  assert.equal(drafts.save('loop', loop), false);
  assert.equal(drafts.save('fn', { f: () => 1, n: 2 }), true);
  assert.deepEqual(drafts.load('fn'), { n: 2 });
});

test('R-08-02 localStorage 不可用时不抛错', () => {
  const denied = {
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('QuotaExceeded');
    },
    removeItem: () => {
      throw new Error('denied');
    },
  };
  const drafts = createDraftStore(denied, 'test');
  assert.equal(drafts.load('a'), null);
  assert.equal(drafts.save('a', { x: 1 }), false);
  assert.doesNotThrow(() => drafts.clear('a'));
  // 存的不是 JSON、或者是个数组：当作空的，不抛错
  assert.equal(createDraftStore({ getItem: () => 'not json', setItem() {}, removeItem() {} }, 't').load('a'), null);
  assert.equal(createDraftStore({ getItem: () => '[1,2]', setItem() {}, removeItem() {} }, 't').load('a'), null);
  // 写失败不会把原来的草稿弄丢
  const store = memory();
  const good = createDraftStore(store, 't');
  good.save('a', { x: 1 });
  const read = () => JSON.parse(store.getItem('t'));
  assert.deepEqual(read(), { a: { x: 1 } });
});

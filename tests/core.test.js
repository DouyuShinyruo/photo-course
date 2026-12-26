// 【第 0 波已通过，不要改】应用外壳里不碰 DOM 的部分：路由、进度存储、解锁、复习抽题、
// 课文校验、资源许可规则、小测状态机、组件注册表。
// 2026-12-26 经负责人同意：C-10 的“草稿允许缺图”改用 {...eye, status:'draft'} 样本，不再要求 0-1-eye 保持 draft。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessonPath, parseHash } from '../src/core/router.js';
import { STORAGE_KEY, createStore, emptyState, memoryStorage } from '../src/core/store.js';
import { isUnlocked, neighbors, orderedLessons, prereqOf } from '../src/core/progress.js';
import { pickReviewQuestions } from '../src/core/review.js';
import { assetRefs, termIds, validateLesson } from '../src/core/schema.js';
import { assetUrl, creditText, findAsset, isAllowedLicense, setManifest } from '../src/core/assets.js';
import { buildQuizQuestions, createQuizModel, getWidget, register, widgetTypes } from '../src/widgets/index.js';
import eye from '../data/lessons/0-1-eye.js';
import { GLOSSARY } from '../data/glossary.js';

// ---------- 路由 ----------

test('C-01 路由：解析地址栏', () => {
  assert.deepEqual(parseHash(''), { name: 'map' });
  assert.deepEqual(parseHash('#/'), { name: 'map' });
  assert.deepEqual(parseHash('#/guide'), { name: 'guide' });
  assert.deepEqual(parseHash('#/lesson/0-1-eye'), { name: 'lesson', id: '0-1-eye' });
  assert.deepEqual(parseHash('#/lesson/0-1-eye/extra'), { name: 'lesson', id: '0-1-eye' });
  assert.deepEqual(parseHash('#/lesson/'), { name: 'map' });
  assert.deepEqual(parseHash('#/nope'), { name: 'map' });
  assert.deepEqual(parseHash(null), { name: 'map' });
  assert.equal(lessonPath('0-1-eye'), '#/lesson/0-1-eye');
  assert.deepEqual(parseHash(lessonPath('1-2-three')), { name: 'lesson', id: '1-2-three' });
});

// ---------- 进度存储 ----------

test('C-02 进度存储：初始为空，标记学完只记一次，能持久化', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  assert.deepEqual(store.getState(), emptyState());
  assert.equal(store.isCompleted('a'), false);
  store.completeLesson('a');
  store.completeLesson('a');
  assert.deepEqual(store.getState().completed, ['a']);
  assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)), { v: 1, completed: ['a'], checks: {}, quiz: {} });
  const again = createStore(storage);
  assert.equal(again.isCompleted('a'), true);
});

test('C-03 进度存储：损坏或版本不对的数据当空处理，不抛错', () => {
  const storage = memoryStorage();
  storage.setItem(STORAGE_KEY, '{not json');
  assert.deepEqual(createStore(storage).getState(), emptyState());
  storage.setItem(STORAGE_KEY, JSON.stringify({ v: 99, completed: ['a'] }));
  assert.deepEqual(createStore(storage).getState(), emptyState());
  storage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, completed: ['a'] }));
  assert.deepEqual(createStore(storage).getState(), { ...emptyState(), completed: ['a'] });
});

test('C-04 进度存储：不持久化也能用', () => {
  const store = createStore(null);
  store.completeLesson('a');
  store.setCheck('a', 'assign-1', true);
  assert.equal(store.isCompleted('a'), true);
  assert.equal(store.isChecked('a', 'assign-1'), true);
  store.reset();
  assert.equal(store.isCompleted('a'), false);
  assert.equal(store.isChecked('a', 'assign-1'), false);
});

test('C-05 进度存储：清单勾选和答题记录', () => {
  const store = createStore(memoryStorage());
  assert.equal(store.isChecked('a', 'assign-1'), false);
  store.setCheck('a', 'assign-1', true);
  assert.equal(store.isChecked('a', 'assign-1'), true);
  assert.equal(store.isChecked('b', 'assign-1'), false);
  store.setCheck('a', 'assign-1', false);
  assert.equal(store.isChecked('a', 'assign-1'), false);
  store.recordQuiz('q1', true);
  store.recordQuiz('q1', false);
  store.recordQuiz('q1', false);
  assert.deepEqual(store.getState().quiz.q1, { correct: 1, total: 3 });
});

// ---------- 解锁 ----------

const lesson = (id, stage, order, questions = [], extra = {}) => ({ id, stage, order, title: `课 ${id}`, prereq: [], questions, ...extra });
const q = (id) => ({ id, prompt: `题 ${id}`, options: ['甲', '乙'], answer: 0, explain: '解释' });

test('C-06 解锁：排序、前置课、上一课下一课', () => {
  const list = orderedLessons({ d: lesson('d', 1, 2), b: lesson('b', 0, 2), c: lesson('c', 1, 1, [], { prereq: ['a'] }), a: lesson('a', 0, 1) });
  assert.deepEqual(list.map((l) => l.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(prereqOf(list[0], list), []);
  assert.deepEqual(prereqOf(list[1], list), ['a']);
  assert.deepEqual(prereqOf(list[2], list), ['a'], '写了 prereq 就按 prereq');
  assert.deepEqual(neighbors(list, 'b'), { prev: list[0], next: list[2] });
  assert.deepEqual(neighbors(list, 'a'), { prev: null, next: list[1] });
  assert.deepEqual(neighbors(list, 'd'), { prev: list[2], next: null });
  const store = createStore(null);
  assert.equal(isUnlocked(list[0], list, store), true);
  assert.equal(isUnlocked(list[1], list, store), false);
  store.completeLesson('a');
  assert.equal(isUnlocked(list[1], list, store), true);
  assert.equal(isUnlocked(list[2], list, store), true);
  assert.equal(isUnlocked(list[3], list, store), false);
});

// ---------- 复习抽题 ----------

test('C-07 复习抽题：第一课没有复习题', () => {
  const list = [lesson('a', 0, 1, [q('q-a1')]), lesson('b', 0, 2, [q('q-b1')])];
  assert.deepEqual(pickReviewQuestions(list, createStore(null), 'a', 2), []);
  assert.deepEqual(pickReviewQuestions(list, createStore(null), 'nope', 2), []);
});

test('C-08 复习抽题：只抽前面的课，先抽答错的，再抽做得少的', () => {
  const list = [
    lesson('a', 0, 1, [q('q-a1'), q('q-a2')]),
    lesson('b', 0, 2, [q('q-b1'), q('q-b2')]),
    lesson('c', 1, 1, [q('q-c1')]),
    lesson('d', 1, 2, [q('q-d1')]),
  ];
  const store = createStore(null);
  store.recordQuiz('q-a1', true);
  store.recordQuiz('q-b2', false);
  const picked = pickReviewQuestions(list, store, 'c', 3);
  assert.deepEqual(picked.map((x) => x.id), ['q-b2', 'q-a2', 'q-b1']);
  assert.ok(picked.every((x) => typeof x.from === 'string' && !('wrong' in x) && !('seen' in x)));
  assert.equal(picked[0].from, '课 b');
  assert.deepEqual(pickReviewQuestions(list, store, 'c', 3), picked, '同样的输入结果相同');
  assert.deepEqual(pickReviewQuestions(list, store, 'c', 99).map((x) => x.id), ['q-b2', 'q-a2', 'q-b1', 'q-a1']);
  assert.deepEqual(pickReviewQuestions(list, store, 'c', 0), []);
});

// ---------- 课文校验 ----------

test('C-09 课文校验：样例课文合法', () => {
  assert.deepEqual(validateLesson(eye, { glossary: GLOSSARY, lessons: { [eye.id]: eye } }), []);
  assert.equal(assetRefs(eye).length, 6);
  assert.deepEqual([...termIds(eye)], ['subject']);
});

test('C-10 课文校验：ready 的课文引用的图片必须存在', () => {
  const ready = { ...eye, status: 'ready' };
  const errors = validateLesson(ready, { assetExists: () => false });
  assert.equal(errors.length, 1);
  for (const ref of assetRefs(eye)) assert.ok(errors[0].includes(ref), errors[0]);
  assert.deepEqual(validateLesson(ready, { assetExists: () => true }), []);
  const draft = { ...eye, status: 'draft' };
  assert.deepEqual(validateLesson(draft, { assetExists: () => false }), [], '草稿允许缺图');
});

test('C-11 课文校验：各种错误的提示', () => {
  const lessons = { [eye.id]: eye };
  const expectError = (l, re) => {
    const errors = validateLesson(l, { glossary: GLOSSARY, lessons });
    assert.ok(errors.some((e) => re.test(e)), `期望 /${re.source}/，实际：${errors.join(' | ')}`);
  };
  const withSections = (fn) => ({ ...eye, sections: fn(eye.sections) });
  const only = (type, patch) => (s) => s.map((x) => (x.type === type ? { ...x, ...patch } : x));
  const widgets = eye.sections.filter((s) => s.type === 'widget');

  expectError({ ...eye, id: 'Bad Id' }, /id 只能/);
  expectError({ ...eye, stage: -1 }, /stage/);
  expectError({ ...eye, order: 0 }, /order/);
  expectError({ ...eye, status: 'published' }, /status/);
  expectError({ ...eye, durationMin: 0 }, /durationMin/);
  expectError({ ...eye, prereq: ['nope'] }, /不存在的课/);
  expectError({ ...eye, prereq: ['0-1-eye'] }, /不能写自己/);
  expectError({ ...eye, sections: [] }, /sections 不能为空/);
  expectError(withSections((s) => [...s, { type: 'video' }]), /未知的段落类型/);
  expectError(withSections(only('quiz', { ids: ['ghost'] })), /本课没有的题目/);
  expectError(withSections(only('widget', { id: widgets[0].id })), /组件 id 重复/);
  expectError(withSections(only('widget', { config: undefined })), /缺 config/);
  expectError(withSections(only('question', { answer: 9 })), /answer 超出范围/);
  expectError(withSections(only('question', { options: ['只有一项'] })), /options 至少两项/);
  expectError(withSections(only('prose', { html: '<p>{{nobody}}</p>' })), /不是术语表里的术语/);
  expectError(withSections((s) => [...s, { type: 'figure', src: '../secret.jpg', alt: '图' }]), /src 必须/);
  expectError(withSections((s) => [...s, { type: 'figure', src: 'figures/a.jpg' }]), /缺 alt/);
  expectError(withSections(only('assignment', { card: { ...eye.sections.find((x) => x.type === 'assignment').card, checklist: [] } })), /checklist 至少一项/);
  expectError(withSections(only('assignment', { card: { ...eye.sections.find((x) => x.type === 'assignment').card, shots: 0 } })), /shots 必须/);
  expectError(withSections((s) => [...s, { type: 'table', head: ['a', 'b'], rows: [['1']] }]), /每行的格数/);
  expectError({ ...eye, questions: [{ ...eye.questions[0], explain: '' }, eye.questions[1], eye.questions[2]] }, /缺 explain/);

  const other = { ...eye, id: '0-2-other' };
  const errors = validateLesson(other, { lessons: { [eye.id]: eye, [other.id]: other } });
  assert.ok(errors.some((e) => /题目 id 和别的课重复/.test(e)), errors.join(' | '));
});

// ---------- 资源清单与许可 ----------

test('C-12 资源：哪些许可能用', () => {
  for (const ok of ['CC0', 'CC0 1.0', 'Public domain', 'Public Domain Mark 1.0', 'PDM', 'CC BY 4.0', 'CC BY 2.0', 'CC BY 3.0', 'CC BY-NC 4.0']) {
    assert.equal(isAllowedLicense(ok), true, ok);
  }
  for (const no of ['CC BY-SA 4.0', 'CC BY-NC-SA 4.0', 'CC BY-NC-ND 4.0', 'CC BY-ND 3.0', '', null, 'All rights reserved', 'Copyright']) {
    assert.equal(isAllowedLicense(no), false, String(no));
  }
});

test('C-13 资源：路径、查找和署名', () => {
  assert.equal(assetUrl(' /scenes/a.jpg '), 'assets/scenes/a.jpg');
  assert.equal(assetUrl('assets/scenes/a.jpg'), 'assets/scenes/a.jpg');
  setManifest([{ file: 'scenes/a.jpg', kind: 'scene-base', title: '街景', author: '某人', license: 'CC0' }]);
  assert.equal(findAsset('assets/scenes/a.jpg').title, '街景');
  assert.equal(findAsset('scenes/missing.jpg'), null);
  assert.equal(creditText(findAsset('scenes/a.jpg')), '街景 · 某人 · CC0');
  assert.equal(creditText(null), '');
  setManifest([]);
});

// ---------- 小测 ----------

const qs = [q('q1'), q('q2'), q('q3')];
qs[1].answer = 1;

test('C-14 小测状态机：一道题只能答一次，答完才能下一题', () => {
  const m = createQuizModel(qs);
  assert.equal(m.waiting, true);
  assert.equal(m.next(), false, '没答不能下一题');
  assert.equal(m.answer(0), true);
  assert.equal(m.answer(0), null, '答过就不能再答');
  assert.equal(m.next(), true);
  assert.equal(m.question.id, 'q2');
  assert.equal(m.answer(0), false);
  assert.equal(m.next(), true);
  assert.equal(m.answer(1), false);
  assert.equal(m.next(), true);
  assert.equal(m.done, true);
  assert.equal(m.question, null);
  assert.equal(m.answer(0), null);
  assert.equal(m.next(), false);
  assert.deepEqual(m.answers, [
    { id: 'q1', picked: 0, correct: true },
    { id: 'q2', picked: 0, correct: false },
    { id: 'q3', picked: 1, correct: false },
  ]);
  assert.deepEqual(m.roundAnswers, m.answers);
});

test('C-15 小测状态机：只重做错题', () => {
  const m = createQuizModel(qs);
  m.answer(0);
  m.next();
  m.answer(1);
  m.next();
  m.answer(0);
  m.next();
  assert.equal(m.retryWrong(), false, '全对时没有错题可重做');
  assert.equal(m.round, 1);

  const n = createQuizModel(qs);
  n.answer(1); // 错
  n.next();
  n.answer(1); // 对
  n.next();
  n.answer(1); // 错（q3 的正确答案是 0）
  n.next();
  assert.equal(n.retryWrong(), true);
  assert.equal(n.round, 2);
  assert.deepEqual(n.questions.map((x) => x.id), ['q1', 'q3']);
  assert.equal(n.index, 0);
  assert.equal(n.waiting, true);
  n.answer(0);
  n.next();
  n.answer(0);
  n.next();
  assert.equal(n.done, true);
  assert.equal(n.answers.length, 5);
  assert.equal(n.roundAnswers.length, 2);
  assert.equal(n.retryWrong(), false);
});

test('C-16 组题：本课题在前，复习题在最前', () => {
  const list = [lesson('a', 0, 1, [q('q-a1'), q('q-a2')]), lesson('b', 0, 2, [q('q-b1'), q('q-b2'), q('q-b3')])];
  const store = createStore(null);
  const ctx = { lesson: list[1], list, store };
  assert.deepEqual(buildQuizQuestions({ ids: ['q-b2', 'q-b1'] }, ctx).map((x) => x.id), ['q-b2', 'q-b1']);
  assert.deepEqual(buildQuizQuestions({ ids: ['q-b1'], review: 2 }, ctx).map((x) => x.id), ['q-a1', 'q-a2', 'q-b1']);
  assert.throws(() => buildQuizQuestions({ ids: ['ghost'] }, ctx), /ghost/);
  assert.deepEqual(buildQuizQuestions({}, ctx), []);
});

// ---------- 组件注册表 ----------

test('C-17 组件注册表', () => {
  assert.ok(widgetTypes().includes('quiz'));
  assert.equal(typeof getWidget('quiz'), 'function');
  assert.equal(getWidget('nope'), null);
  assert.throws(() => register('quiz', () => {}), /重复注册/);
  assert.throws(() => register('bad', 'not a function'), /不是函数/);
});

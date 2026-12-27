// 回看板。【重做 R19，docs/STAGES-2-6.md 11.3】阶段收尾课里用：把这一阶段每课的实拍作业列出来，
// 逐项重新打分，写一句“现在会怎么改”。
//
// config: {
//   stages?: [阶段编号],        只列这些阶段的作业；省略时是全部阶段
//   exclude?: [课文 id],         不列进来的课文（选修课的作业不算进回看）
//   labels?: [五个字符串],      打分按钮上的字，依次是 1 到 5 分；省略时是 不行 / 将就 / 可以 / 满意 / 自豪
//   notePlaceholder?: 字符串,   评语输入框的提示语；省略时是“现在会怎么改”
//   goals?: [...],              任务灯（goals.js）
// }
// 行为：
//   从 ctx.list 里挑出有作业段、阶段在范围内的课文（review-board/model.js 的 buildItems），按阶段分组。
//   每一项显示课文标题和作业的目标，一行五个打分按钮，一个单行输入框。每个阶段一条进度（已评 n / 共 m）。
//   打分立刻存草稿；评语停笔 300 毫秒存一次，输入框离开焦点、组件卸载时把还没存的也存下来。
//   草稿键 `${ctx.lesson.id}/review-board`，值是 { [课文 id]: { score, note } }：
//     score 是 1 到 5 的整数，没打分是 null；note 是评语原文。挂载时回填。
//   一项都没有（范围里没有带作业的课）时显示一句提示，不报错。
// getState() → { total, rated, notes, byStage: { [阶段]: { total, rated } }, done }
//   done 是全部评过；一项都没有时是 false。
// 钩子（data-role）：
//   rb-stage（data-stage）              阶段块
//   rb-progress（data-stage）           阶段进度，文字是“已评 n / 共 m”
//   rb-item（data-lesson、data-rated）  一项作业，data-rated 是 "true" 表示打过分的
//   rb-rate（data-lesson、data-score）  打分按钮；选中的那个 aria-pressed="true"、data-on="true"
//   rb-note（data-lesson）              评语输入框
//   rb-empty                            一项都没有时的提示

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';
import { attachGoals } from './goals.js';
import { loadDraft, saveDraft } from './persist.js';
import { SCORES, buildItems, cleanDraft, groupByStage, summarize } from './review-board/model.js';

const DEFAULT_LABELS = Object.freeze(['不行', '将就', '可以', '满意', '自豪']);
const DEFAULT_PLACEHOLDER = '现在会怎么改';
const EMPTY_TEXT = '这个范围里还没有带作业的课。';
const NOTE_DELAY = 300;

const CSS = `
  .review-board { display: flex; flex-direction: column; gap: 20px; }
  .review-board .rb-stage { display: flex; flex-direction: column; gap: 8px; }
  .review-board .rb-stage-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 16px; }
  .review-board .rb-stage-title { margin: 0; font-size: 16px; line-height: 1.5; }
  .review-board .rb-progress { color: var(--muted); font-size: 14px; font-variant-numeric: tabular-nums; }
  .review-board .rb-progress[data-done="true"] { color: var(--c-ec); font-weight: 600; }
  .review-board .rb-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  .review-board .rb-item { border: 1px solid var(--line); border-left: 4px solid var(--line); border-radius: 8px; background: var(--paper); padding: 10px 14px 12px; display: grid; gap: 6px; }
  .review-board .rb-item[data-rated="true"] { border-left-color: var(--accent); }
  .review-board .rb-title { margin: 0; font-weight: 600; line-height: 1.5; }
  .review-board .rb-goal { margin: 0; color: var(--muted); font-size: 14px; line-height: 1.6; }
  .review-board .rb-scale { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; max-width: 440px; margin-top: 4px; }
  .review-board .rb-btn { font: inherit; font-size: 14px; line-height: 1.4; min-height: 36px; padding: 5px 4px; border: 1px solid var(--line); border-radius: 999px; background: var(--paper); color: var(--ink); }
  .review-board .rb-btn:hover { border-color: var(--accent); color: var(--accent); }
  .review-board .rb-btn:focus-visible, .review-board .rb-note:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .review-board .rb-btn[aria-pressed="true"], .review-board .rb-btn[aria-pressed="true"]:hover { border-color: var(--accent); background: var(--accent); color: var(--accent-ink); font-weight: 600; }
  /* 低分和高分各用自己的颜色：一长串作业里一眼看得出哪几次要重拍 */
  .review-board .rb-btn[data-score="1"][aria-pressed="true"] { border-color: var(--c-meter); background: var(--c-meter); }
  .review-board .rb-btn[data-score="4"][aria-pressed="true"], .review-board .rb-btn[data-score="5"][aria-pressed="true"] { border-color: var(--c-ec); background: var(--c-ec); }
  .review-board .rb-note { width: 100%; font: inherit; font-size: 14px; line-height: 1.5; padding: 6px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); color: var(--ink); }
  .review-board .rb-note::placeholder { color: var(--muted); opacity: 1; }
  .review-board .rb-empty { margin: 0; color: var(--muted); }
  @media (max-width: 480px) {
    .review-board .rb-item { padding: 10px 10px 12px; }
    .review-board .rb-scale { gap: 4px; }
  }
  @media print {
    .review-board .rb-item { break-inside: avoid; }
    /* 纸上多半印不出底色：在选中的那个前面打一个勾 */
    .review-board .rb-btn[aria-pressed="true"]::before { content: "✓ "; }
  }
`;

function mount(container, config, ctx) {
  // 注入要放在 mount 里：试玩脚本会在 Node 里 import 本文件，顶层碰 document 会崩
  widgetStyle('review-board', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });

  const items = buildItems(ctx.list || [ctx.lesson], config.stages, config.exclude);
  // 草稿按“哪一课里的回看板”存：阶段收尾课里评的和 6.5 里评的互不覆盖
  const lessonId = ctx.lesson && ctx.lesson.id;
  const draftKey = lessonId ? `${lessonId}/review-board` : null;
  const entries = draftKey ? cleanDraft(loadDraft(draftKey)) : Object.create(null);

  const custom = Array.isArray(config.labels) ? config.labels : [];
  const labels = SCORES.map((_, i) => (typeof custom[i] === 'string' && custom[i].trim() ? custom[i] : DEFAULT_LABELS[i]));
  const placeholder =
    typeof config.notePlaceholder === 'string' && config.notePlaceholder.trim() ? config.notePlaceholder : DEFAULT_PLACEHOLDER;

  let noteTimer = null;
  let noteDirty = false;
  const rows = new Map();
  const bars = [];
  // 上一次画上去的分数：没变的项不用再动它的按钮
  const shown = new Map();

  const root = el('div', { class: 'review-board', dataset: { role: 'review-board' } });

  function buildRow(item) {
    const entry = entries[item.id];
    const li = el('li', { class: 'rb-item', dataset: { role: 'rb-item', lesson: item.id } });
    li.append(el('p', { class: 'rb-title', text: item.title }), el('p', { class: 'rb-goal', text: item.goal }));
    // 五个按钮是一组单选：role="group" 加按钮上的 aria-pressed，读屏软件读得出选了第几个
    const scale = el('div', { class: 'rb-scale', role: 'group', 'aria-label': item.title ? `给《${item.title}》打分` : '打分' });
    const buttons = {};
    SCORES.forEach((score, i) => {
      const btn = el('button', { type: 'button', class: 'rb-btn', dataset: { role: 'rb-rate', lesson: item.id, score: String(score) } }, labels[i]);
      buttons[score] = btn;
      scale.append(btn);
    });
    const input = el('input', {
      type: 'text',
      class: 'rb-note',
      dataset: { role: 'rb-note', lesson: item.id },
      placeholder,
      'aria-label': placeholder,
      autocomplete: 'off',
    });
    input.value = entry ? entry.note : '';
    li.append(scale, input);
    return { li, buttons };
  }

  for (const group of groupByStage(items)) {
    const bar = el('span', { class: 'rb-progress', dataset: { role: 'rb-progress', stage: String(group.stage) } });
    const section = el('section', { class: 'rb-stage', dataset: { role: 'rb-stage', stage: String(group.stage) } });
    section.append(el('div', { class: 'rb-stage-head' }, el('h4', { class: 'rb-stage-title', text: `阶段 ${group.stage}` }), bar));
    const list = el('ol', { class: 'rb-list' });
    for (const item of group.items) {
      const row = buildRow(item);
      rows.set(item.id, row);
      list.append(row.li);
    }
    section.append(list);
    root.append(section);
    bars.push({ stage: group.stage, el: bar });
  }
  if (!items.length) root.append(el('p', { class: 'rb-empty', dataset: { role: 'rb-empty' }, text: EMPTY_TEXT }));
  container.replaceChildren(root);

  const scoreOf = (id) => (entries[id] ? entries[id].score : null);

  function save() {
    if (draftKey) saveDraft(draftKey, entries);
  }

  function rate(id, score) {
    if (!rows.has(id) || !SCORES.includes(score)) return;
    const entry = (entries[id] ||= { score: null, note: '' });
    if (entry.score === score) return;
    entry.score = score;
    save();
    render();
  }

  function setNote(id, text) {
    if (!rows.has(id)) return;
    const entry = entries[id];
    // 值没变（光标进了输入框又离开也会触发 change）：不重存
    if ((entry ? entry.note : '') === text) return;
    if (text === '' && (!entry || entry.score === null)) {
      // 分数和评语都空了，这一条就不留着占地方
      delete entries[id];
    } else {
      (entries[id] ||= { score: null, note: '' }).note = text;
    }
    noteDirty = true;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(flushNote, NOTE_DELAY);
    render();
  }

  function flushNote() {
    clearTimeout(noteTimer);
    noteTimer = null;
    if (!noteDirty) return;
    noteDirty = false;
    save();
  }

  function render() {
    for (const item of items) {
      const score = scoreOf(item.id);
      if (shown.get(item.id) === score) continue;
      shown.set(item.id, score);
      const row = rows.get(item.id);
      row.li.dataset.rated = String(score !== null);
      for (const s of SCORES) {
        const picked = s === score;
        row.buttons[s].setAttribute('aria-pressed', String(picked));
        row.buttons[s].dataset.on = String(picked);
      }
    }
    const state = summarize(items, entries);
    for (const bar of bars) {
      const row = state.byStage[String(bar.stage)];
      bar.el.textContent = `已评 ${row.rated} / 共 ${row.total}`;
      bar.el.dataset.done = String(row.rated === row.total);
    }
    if (goals) goals.refresh();
  }

  // 监听挂在根上（事件委托）：每项六个控件，四五十项时比逐个挂省事
  on(root, 'click', (e) => {
    const btn = e.target.closest('[data-role="rb-rate"]');
    if (btn) rate(btn.dataset.lesson, Number(btn.dataset.score));
  });
  on(root, 'input', (e) => {
    const input = e.target.closest('[data-role="rb-note"]');
    if (input) setNote(input.dataset.lesson, input.value);
  });
  // 中文输入法组字时 input 会一路派发（中间状态由防抖兜着，不急着存）；组完再按最终的文字记一次，
  // 因为有的浏览器在 compositionend 之后不再派发 input
  on(root, 'compositionend', (e) => {
    const input = e.target.closest('[data-role="rb-note"]');
    if (input) setNote(input.dataset.lesson, input.value);
  });
  // 点别处、按回车都会让输入框离开焦点并触发 change：这时不用再等 300 毫秒。
  // 先按输入框里现在的值记一次，值变过却没有 input 事件的（输入法的某些替换）也不会存成旧字
  on(root, 'change', (e) => {
    const input = e.target.closest('[data-role="rb-note"]');
    if (!input) return;
    setNote(input.dataset.lesson, input.value);
    flushNote();
  });

  const goals = attachGoals(root, config, ctx, () => summarize(items, entries));
  render();

  return {
    destroy() {
      // 还没到 300 毫秒的评语先存下来再取消定时器：刚打完字就切课，最后一个字不能丢
      flushNote();
      ac.abort();
      container.replaceChildren();
    },
    getState() {
      return summarize(items, entries);
    },
  };
}

register('review-board', mount);

// 小测组件。【第 0 波已完成】所有组件的参考实现：新组件照这个文件的样子写。
//
// config: {
//   ids:    本课 questions 里的题目 id，按这个顺序出题
//   review: 从以前学过的课里抽几道复习题，放在本课题目前面。可省略，默认 0
// }
//
// 行为：
//   一次只显示一道题。选中后立刻判定，标出对错和正确选项，显示解析，出现“下一题”。
//   每道题第一次作答就记进 store（recordQuiz）。全部答完后显示成绩；有错题时可以“只重做错题”。
//   getState() → { index, total, round, done, answers: [{ id, picked, correct }] }
//     index / total 是本轮里的位置；answers 是所有轮次的作答。

import { el, escapeHtml } from '../core/dom.js';
import { renderTerms } from '../core/glossary-ui.js';
import { pickReviewQuestions } from '../core/review.js';
import { register } from './registry.js';

/** 组出这次的题目：复习题在前，本课的题在后。 */
export function buildQuizQuestions(config, ctx) {
  const own = (config.ids || []).map((id) => {
    const q = ((ctx.lesson && ctx.lesson.questions) || []).find((x) => x.id === id);
    if (!q) throw new Error(`小测引用了本课没有的题目: ${id}`);
    return q;
  });
  const review = config.review ? pickReviewQuestions(ctx.list || [ctx.lesson], ctx.store, ctx.lesson.id, config.review) : [];
  return [...review, ...own];
}

/** 答题过程的状态机，不碰 DOM，方便测试。 */
export function createQuizModel(questions) {
  let list = questions.slice();
  let index = 0;
  let roundStart = 0;
  let round = 1;
  const answers = [];
  return {
    get questions() {
      return list.slice();
    },
    get question() {
      return list[index] || null;
    },
    get index() {
      return index;
    },
    get total() {
      return list.length;
    },
    get round() {
      return round;
    },
    get done() {
      return index >= list.length;
    },
    /** 当前题还没答时为 true。 */
    get waiting() {
      return !this.done && answers.length === roundStart + index;
    },
    get answers() {
      return answers.map((a) => ({ ...a }));
    },
    /** 本轮的作答。 */
    get roundAnswers() {
      return answers.slice(roundStart).map((a) => ({ ...a }));
    },
    /** 答题，返回是否答对。当前题已经答过或已经结束时返回 null。 */
    answer(picked) {
      if (!this.waiting) return null;
      const q = list[index];
      const correct = picked === q.answer;
      answers.push({ id: q.id, picked, correct });
      return correct;
    },
    /** 到下一题。当前题答过才有效。 */
    next() {
      if (this.waiting || this.done) return false;
      index += 1;
      return true;
    },
    /** 只用本轮的错题再来一轮。没有错题时返回 false。 */
    retryWrong() {
      const wrongIds = this.roundAnswers.filter((a) => !a.correct).map((a) => a.id);
      if (!wrongIds.length) return false;
      list = wrongIds.map((id) => list.find((q) => q.id === id));
      index = 0;
      roundStart = answers.length;
      round += 1;
      return true;
    },
  };
}

function mount(container, config, ctx) {
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const questions = buildQuizQuestions(config, ctx);
  const model = createQuizModel(questions);
  const root = el('div', { class: 'quiz', dataset: { role: 'quiz' } });
  container.replaceChildren(root);

  function render() {
    root.replaceChildren();
    if (!questions.length) {
      root.append(el('p', { class: 'quiz-progress', text: '这一课还没有题目。' }));
      return;
    }
    if (model.done) return renderSummary();

    const q = model.question;
    root.append(el('p', { class: 'quiz-progress', text: `第 ${model.index + 1} / ${model.total} 题` }));
    const box = el('div', { class: 'question', dataset: { role: 'quiz-question', id: q.id } });
    if (q.from) box.append(el('p', { class: 'quiz-from', text: `复习 · 来自《${q.from}》` }));
    box.append(el('p', { class: 'prompt', text: q.prompt }));

    const options = el('div', { class: 'options' });
    const explain = el('div', { class: 'reveal', hidden: true });
    const nextBtn = el('button', { class: 'btn secondary', type: 'button', dataset: { role: 'quiz-next' }, hidden: true });
    on(nextBtn, 'click', () => {
      model.next();
      render();
    });

    q.options.forEach((text, i) => {
      const b = el('button', { type: 'button', dataset: { option: String(i) } }, text);
      on(b, 'click', () => {
        const correct = model.answer(i);
        if (correct === null) return;
        ctx.store.recordQuiz(q.id, correct);
        for (const btn of options.children) {
          btn.disabled = true;
          const n = Number(btn.dataset.option);
          if (n === q.answer) btn.dataset.correct = 'true';
          if (n === i && !correct) btn.dataset.wrong = 'true';
        }
        box.dataset.answered = String(i);
        box.dataset.correct = String(correct);
        // 解析是纯文字：先转义再替换术语，和开场题的解析一样
        explain.replaceChildren(
          el('span', { text: correct ? '答对了。' : '不对。' }),
          el('span', { html: renderTerms(escapeHtml(q.explain), ctx.glossary) }),
        );
        explain.hidden = false;
        nextBtn.textContent = model.index === model.total - 1 ? '看结果' : '下一题';
        nextBtn.hidden = false;
        nextBtn.focus();
      });
      options.append(b);
    });

    box.append(options, explain, nextBtn);
    root.append(box);
  }

  function renderSummary() {
    const roundAnswers = model.roundAnswers;
    const correct = roundAnswers.filter((a) => a.correct).length;
    const box = el('div', { class: 'quiz-summary', dataset: { role: 'quiz-summary', correct: String(correct), total: String(roundAnswers.length) } });
    box.append(el('p', {}, `这一轮答对 ${correct} / ${roundAnswers.length} 题。`));
    if (correct < roundAnswers.length) {
      const retry = el('button', { class: 'btn secondary', type: 'button', dataset: { role: 'quiz-retry' }, text: '只重做错题' });
      on(retry, 'click', () => {
        if (model.retryWrong()) render();
      });
      box.append(retry);
    }
    root.replaceChildren(box);
    ctx.markResult(ctx.widgetId, { correct, total: roundAnswers.length, round: model.round });
  }

  render();
  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState() {
      return {
        index: model.index,
        total: model.total,
        round: model.round,
        done: model.done,
        answers: model.answers,
      };
    },
  };
}

register('quiz', mount);

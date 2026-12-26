// 对比选择器 ab-choice。【T08】
//
// config: {
//   prompt: 提问文字，例如 '哪一张更好？'
//   pairs:  [ { a: { src, alt }, b: { src, alt }, better: 'a' | 'b', why: '理由' } ]
//           src 是相对 assets/ 的路径；ctx.manifest 里没有登记的图显示占位框，
//           连请求都不发（清单里找不到就是不存在）
// }
//
// 行为：
//   一对一对地出示两张图，让人选“哪一张更好”。选完锁住选项，标出正确的一侧，
//   揭示对错和理由（why），出现“下一组”。全部做完给出成绩，
//   并调用 ctx.markResult(widgetId, { correct, total })。
//   getState() → { index, total, answers: [{ index, picked: 'a' | 'b', correct }], done }

import { el } from '../core/dom.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

// 样式在 mount() 里注入而不是模块顶层：试玩脚本会在 Node 里 import 组件总入口，
// 顶层碰 document 会把整个入口拖崩。
const CSS = `
  .ab-choice .ab-progress { color: var(--muted); font-size: 14px; margin: 0 0 8px; }
  .ab-choice .ab-prompt { font-weight: 600; margin: 0 0 12px; }
  .ab-choice .ab-options { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  @media (max-width: 640px) { .ab-choice .ab-options { grid-template-columns: 1fr; } }
  .ab-choice .ab-option { display: flex; flex-direction: column; gap: 8px; padding: 10px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--paper); color: inherit; font: inherit; text-align: left; }
  .ab-choice .ab-option:hover { border-color: var(--accent); }
  .ab-choice .ab-option:disabled { cursor: default; opacity: 1; }
  .ab-choice .ab-option img { display: block; width: 100%; aspect-ratio: 3 / 2; object-fit: cover; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); }
  .ab-choice .ab-option[data-correct] { border-color: var(--c-ec); background: #e6f4ec; }
  .ab-choice .ab-option[data-wrong] { border-color: var(--c-meter); background: #fbe9eb; }
  .ab-choice .ab-caption { display: flex; gap: 8px; align-items: baseline; }
  .ab-choice .ab-tag { font-family: var(--mono); font-weight: 700; }
  .ab-choice .ab-alt { color: var(--muted); font-size: 13px; }
  .ab-choice .ab-missing { display: flex; align-items: center; justify-content: center; width: 100%; aspect-ratio: 3 / 2; border: 2px dashed var(--line); border-radius: 8px; color: var(--muted); background: repeating-linear-gradient(45deg, #fbfaf7, #fbfaf7 12px, #f5f3ee 12px, #f5f3ee 24px); }
  .ab-choice .ab-why { margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--line); }
  .ab-choice .btn { margin-top: 12px; }
  .ab-choice .ab-summary { border: 1px solid var(--line); border-radius: var(--radius); padding: 14px 20px; background: #f1eee7; font-weight: 600; }
  .ab-choice .ab-empty { color: var(--muted); }
`;

/** 清单里登记过的图才算存在。路径归一化和 src/core/assets.js 一致（去掉首尾斜杠和 assets/ 前缀）。 */
function inManifest(manifest, src) {
  if (!Array.isArray(manifest)) return false;
  const file = String(src).trim().replace(/^\/+|\/+$/g, '').replace(/^assets\//, '');
  return manifest.some((e) => e && e.file === file);
}

function mount(container, config, ctx) {
  widgetStyle('ab-choice', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const pairs = Array.isArray(config.pairs) ? config.pairs : [];
  const root = el('div', { class: 'ab-choice', dataset: { role: 'ab-choice' } });
  container.replaceChildren(root);

  let index = 0;
  const answers = [];

  /** 一张选项图：清单里有就出 <img>，没有就出占位框。占位框不发请求，调试台上才不会报 404。 */
  function media(item) {
    if (inManifest(ctx.manifest, item.src)) {
      return el('img', { src: ctx.assetUrl(item.src), alt: item.alt || '' });
    }
    return el('div', { class: 'ab-missing', dataset: { role: 'ab-missing' }, text: '图片暂缺' });
  }

  function render() {
    root.replaceChildren();
    if (!pairs.length) {
      root.append(el('p', { class: 'ab-empty', text: '这一课没有对比图。' }));
      return;
    }
    if (index >= pairs.length) return renderSummary();
    renderPair();
  }

  function renderPair() {
    const pair = pairs[index];
    root.append(el('p', { class: 'ab-progress', text: `第 ${index + 1} / ${pairs.length} 组` }));
    const box = el('div', { class: 'ab-pair', dataset: { role: 'ab-pair' } });
    if (config.prompt) box.append(el('p', { class: 'ab-prompt', text: config.prompt }));

    const options = el('div', { class: 'ab-options' });
    const why = el('div', { class: 'ab-why', dataset: { role: 'ab-why' }, hidden: true });
    const nextBtn = el('button', { class: 'btn secondary', type: 'button', dataset: { role: 'ab-next' }, hidden: true });
    on(nextBtn, 'click', () => {
      if (answers.length <= index) return; // 这一组还没选，不往下走
      index += 1;
      render();
    });

    for (const side of ['a', 'b']) {
      const item = pair[side] || {};
      const b = el(
        'button',
        { class: 'ab-option', type: 'button', dataset: { option: side } },
        media(item),
        el(
          'span',
          { class: 'ab-caption' },
          el('span', { class: 'ab-tag', text: side.toUpperCase() }),
          item.alt ? el('span', { class: 'ab-alt', text: item.alt }) : null,
        ),
      );
      on(b, 'click', () => {
        if (answers.length > index) return; // 已经选过，锁住这一组
        const correct = side === pair.better;
        answers.push({ index, picked: side, correct });
        for (const other of options.children) {
          other.disabled = true;
          if (other.dataset.option === pair.better) other.dataset.correct = 'true';
          if (other.dataset.option === side && !correct) other.dataset.wrong = 'true';
        }
        why.textContent = (correct ? '答对了。' : '不对。') + (pair.why || '');
        why.hidden = false;
        nextBtn.textContent = index === pairs.length - 1 ? '看结果' : '下一组';
        nextBtn.hidden = false;
        nextBtn.focus();
      });
      options.append(b);
    }

    box.append(options, why, nextBtn);
    root.append(box);
  }

  function renderSummary() {
    const correct = answers.filter((a) => a.correct).length;
    const box = el('div', {
      class: 'ab-summary',
      dataset: { role: 'ab-summary', correct: String(correct), total: String(pairs.length) },
    });
    box.append(el('p', { text: `答对 ${correct} / ${pairs.length} 组。` }));
    root.replaceChildren(box);
    ctx.markResult(ctx.widgetId, { correct, total: pairs.length });
  }

  render();
  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState() {
      return {
        index,
        total: pairs.length,
        answers: answers.map((a) => ({ ...a })),
        done: index >= pairs.length,
      };
    },
  };
}

register('ab-choice', mount);

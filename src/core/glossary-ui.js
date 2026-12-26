// 术语表界面：课文里的 {{术语id}} 变成带虚线的词，点开显示解释。
import { el, escapeHtml } from './dom.js';

/** 把正文里的 {{术语id}} 换成可点击的词。术语表里没有的 id 原样保留，方便发现错误。 */
export function renderTerms(html, glossary) {
  return String(html).replace(/\{\{([a-z0-9-]+)\}\}/g, (m, id) => {
    const g = glossary[id];
    if (!g) return m;
    return `<span class="term" data-term="${id}" tabindex="0" role="button" title="点击看解释">${escapeHtml(g.term)}</span>`;
  });
}

let modal = null;

function ensureModal() {
  if (modal) return modal;
  const closeBtn = el('button', { class: 'close', type: 'button', 'aria-label': '关闭', text: '×', onclick: closeTerm });
  const card = el('div', { class: 'card', role: 'dialog', 'aria-modal': 'true' }, closeBtn, el('h3'), el('p'));
  modal = el('div', { id: 'glossary-modal', hidden: true }, card);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeTerm();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeTerm();
  });
  document.body.append(modal);
  return modal;
}

export function openTerm(id, glossary) {
  const g = glossary[id];
  if (!g) return;
  const m = ensureModal();
  const [h3, p] = m.querySelectorAll('.card h3, .card p');
  h3.replaceChildren(g.term, g.en ? el('span', { class: 'en', text: g.en }) : null);
  p.textContent = g.def;
  m.hidden = false;
  m.querySelector('.close').focus();
}

export function closeTerm() {
  if (modal) modal.hidden = true;
}

/** 给 root 里的所有术语词绑定点击和回车。返回取消绑定的函数。 */
export function initTerms(root, glossary) {
  const ac = new AbortController();
  const opts = { signal: ac.signal };
  const hit = (e) => {
    const t = e.target instanceof Element ? e.target.closest('.term[data-term]') : null;
    if (t && root.contains(t)) return t;
    return null;
  };
  root.addEventListener(
    'click',
    (e) => {
      const t = hit(e);
      if (t) openTerm(t.dataset.term, glossary);
    },
    opts,
  );
  root.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const t = hit(e);
      if (t) {
        e.preventDefault();
        openTerm(t.dataset.term, glossary);
      }
    },
    opts,
  );
  return () => ac.abort();
}

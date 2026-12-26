// 把一篇课文数据摆成页面。这里只管“摆”，互动都交给组件（src/widgets）。
import { el, escapeHtml } from './dom.js';
import { initTerms, renderTerms } from './glossary-ui.js';
import { assetUrl, creditText, findAsset } from './assets.js';
import { isUnlocked, neighbors, prereqOf } from './progress.js';
import { lessonPath } from './router.js';
import { mountWidget } from '../widgets/registry.js';
import { stageTitle } from '../../data/course.js';

/**
 * view = {
 *   store        进度存储
 *   list         排好序的全部课文
 *   glossary     术语表
 *   widgetCtx    传给组件的 ctx（见 src/widgets/registry.js 文件头）
 *   assetExists  (rel) => boolean
 *   onProgress   () => void  进度变化后刷新侧栏和课程地图
 * }
 * 返回 { el, destroy }，页面切走时必须调 destroy。
 */
export function renderLesson(lesson, view) {
  const handles = [];
  const root = el('article', { class: 'lesson', dataset: { lesson: lesson.id } });
  root.append(head(lesson, view));

  lesson.sections.forEach((section, i) => {
    const wrap = el('section', { class: 'section', dataset: { section: String(i + 1), type: section.type } });
    const handle = renderSection(section, lesson, view, wrap);
    if (handle) handles.push(handle);
    root.append(wrap);
  });

  root.append(foot(lesson, view));
  const stopTerms = initTerms(root, view.glossary);
  return {
    el: root,
    destroy() {
      for (const h of handles) if (h && typeof h.destroy === 'function') h.destroy();
      stopTerms();
    },
  };
}

function head(lesson, view) {
  const done = view.store.isCompleted(lesson.id);
  const box = el('header', { class: 'lesson-head' });
  box.append(el('p', { class: 'kicker', text: `${stageTitle(lesson.stage)} · 第 ${lesson.order} 课` }));
  box.append(el('h1', { text: lesson.title }));
  const meta = el('p', { class: 'meta', dataset: { role: 'lesson-meta' } });
  meta.append(el('span', { text: `约 ${lesson.durationMin} 分钟` }));
  if (lesson.status === 'draft') meta.append(el('span', { class: 'badge-draft', text: '草稿：配图和互动还在做' }));
  if (done) meta.append(el('span', { class: 'badge-done', text: '已学完' }));
  box.append(meta);
  if (!isUnlocked(lesson, view.list, view.store)) {
    const missing = prereqOf(lesson, view.list)
      .filter((id) => !view.store.isCompleted(id))
      .map((id) => (view.list.find((l) => l.id === id) || {}).title || id);
    box.append(el('p', { class: 'notice', text: `前置课《${missing.join('》《')}》还没标记学完。可以先看，但建议按顺序来。` }));
  }
  return box;
}

function renderSection(section, lesson, view, wrap) {
  // 副线和阶段收尾课里的段落带 role：左上角加一个小标签，让读者知道这一段是干什么的（D-46）
  if (section.role) {
    wrap.dataset.roleSection = section.role;
    wrap.prepend(el('span', { class: 'role-chip', dataset: { role: 'role-chip' }, text: ROLE_LABELS[section.role] || section.role }));
  }
  switch (section.type) {
    case 'question':
      return wrap.append(opener(section, view));
    case 'prose':
      return wrap.append(el('div', { class: 'prose', html: renderTerms(section.html, view.glossary) }));
    case 'figure':
      return wrap.append(figure(section, view));
    case 'widget':
      return placeWidget(section.widget, section.id, section.config, lesson, view, wrap);
    case 'quiz':
      // 小测是一种固定的段落类型，内部用的是 quiz 组件
      return placeWidget('quiz', 'quiz', { ids: section.ids, review: section.review || 0 }, lesson, view, wrap);
    case 'keyidea':
      return wrap.append(el('aside', { class: 'keyidea' }, el('p', {}, el('strong', { text: '记住：' }), section.text)));
    case 'assignment':
      return wrap.append(assignment(section.card, lesson, view));
    case 'table':
      return wrap.append(dataTable(section.caption, section.head || [], section.rows));
    default:
      return wrap.append(el('div', { class: 'widget-placeholder', html: `未知的段落类型：<code>${escapeHtml(section.type)}</code>` }));
  }
}

/** 往段落里放一个互动组件，返回组件的句柄（页面切走时要 destroy）。 */
function placeWidget(type, widgetId, config, lesson, view, wrap) {
  const box = el('div', { class: 'widget-box', dataset: { widget: type, widgetId } });
  const mount = el('div', { class: 'widget-mount' });
  box.append(mount);
  wrap.append(box);
  return mountWidget(type, mount, config, { ...view.widgetCtx, lesson, widgetId });
}

/** 开头那道“先凭直觉选”的题：不记进度，只为让人先想一下。解析里的 {{术语}} 和正文一样渲染成可点的词。 */
function opener(section, view) {
  const box = el('div', { class: 'question', dataset: { role: 'opener' } });
  box.append(el('p', { class: 'prompt', text: section.prompt }));
  const options = el('div', { class: 'options' });
  const reveal = el('div', { class: 'reveal', hidden: true });
  section.options.forEach((text, i) => {
    const b = el('button', { type: 'button', dataset: { option: String(i) } }, text);
    b.addEventListener('click', () => {
      if (box.dataset.answered != null) return;
      box.dataset.answered = String(i);
      for (const btn of options.children) {
        btn.disabled = true;
        if (Number(btn.dataset.option) === section.answer) btn.dataset.correct = 'true';
      }
      if (i !== section.answer) b.dataset.wrong = 'true';
      // 解析是纯文字：先转义再替换术语，课文里写不了的标签不会被当成标签
      reveal.replaceChildren(
        el('span', { text: i === section.answer ? '选对了。' : '换个角度想想。' }),
        el('span', { html: renderTerms(escapeHtml(section.reveal), view.glossary) }),
      );
      reveal.hidden = false;
    });
    options.append(b);
  });
  box.append(options, reveal);
  return box;
}

const ROLE_LABELS = {
  'sideline-a': '构图一小段',
  'sideline-b': '读片',
  history: '摄影史',
  review: '回看',
};

function figure(section, view) {
  const fig = el('figure', { class: 'figure', dataset: { role: 'figure', src: section.src } });
  if (view.assetExists && !view.assetExists(section.src)) {
    fig.classList.add('missing');
    fig.append(
      el('div', { class: 'widget-placeholder' }, '配图还没准备好：', el('code', {}, section.src), el('br'), section.alt),
    );
    return fig;
  }
  fig.append(el('img', { src: assetUrl(section.src), alt: section.alt || '', loading: 'lazy' }));
  const credit = creditText(findAsset(section.src));
  fig.append(el('figcaption', {}, section.caption ? section.caption + ' ' : '', credit ? `图：${credit}` : ''));
  return fig;
}

function assignment(card, lesson, view) {
  const elCard = el('div', { class: 'assignment-card', dataset: { role: 'assignment' } });
  elCard.append(el('header', {}, '实拍作业'));
  const body = el('div', { class: 'body' });
  body.append(el('p', { class: 'goal', text: card.goal }));
  body.append(el('p', { class: 'spot', text: `${card.spot} · 约 ${card.minutes} 分钟 · ${card.shots} 张` }));
  if (card.constraints.length) body.append(el('ul', { class: 'constraints' }, card.constraints.map((t) => el('li', { text: t }))));

  const list = el('ul', { class: 'checklist', dataset: { role: 'assignment-checklist' } });
  card.checklist.forEach((text, i) => {
    const itemId = `assign-${i + 1}`;
    const cb = el('input', { type: 'checkbox', dataset: { item: itemId } });
    cb.checked = view.store.isChecked(lesson.id, itemId);
    cb.addEventListener('change', () => {
      view.store.setCheck(lesson.id, itemId, cb.checked);
      view.onProgress();
    });
    list.append(el('li', {}, el('label', {}, cb, el('span', { text }))));
  });
  body.append(list);
  // 评图三步的提醒（主计划第 10 节）每次作业都一样，统一加在这里；项目阶段的交付卡可以写 review: false 关掉
  if (card.review !== false) {
    body.append(el('p', { class: 'assignment-review', dataset: { role: 'assignment-review' } }, '拍完：按清单自评 → 精选 3–5 张，导出一张联系表 → 发给我评。'));
  }
  elCard.append(body);
  return elCard;
}

/** data-table：head 可以是空数组（没有表头）。 */
function dataTable(caption, head, rows) {
  const t = el('table', { class: 'data' });
  if (caption) t.append(el('caption', { text: caption }));
  if (head.length) t.append(el('thead', {}, el('tr', {}, head.map((h) => el('th', { scope: 'col', text: h })))));
  t.append(el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c) => el('td', { text: c }))))));
  return t;
}

function foot(lesson, view) {
  const { prev, next } = neighbors(view.list, lesson.id);
  const pager = el('nav', { class: 'pager', 'aria-label': '翻课' });
  if (prev) pager.append(el('a', { class: 'btn secondary', href: lessonPath(prev.id), title: prev.title, text: '← 上一课' }));
  pager.append(el('a', { href: '#/', text: '课程地图' }));
  if (next) pager.append(el('a', { class: 'btn secondary', href: lessonPath(next.id), title: next.title, text: '下一课 →' }));

  const done = el('button', { class: 'btn', type: 'button', dataset: { role: 'complete-lesson' } });
  const refresh = () => {
    const finished = view.store.isCompleted(lesson.id);
    done.disabled = finished;
    done.textContent = finished ? '这一课已标记学完' : '学完了，标记完成';
  };
  done.addEventListener('click', () => {
    view.store.completeLesson(lesson.id);
    view.onProgress();
    refresh();
  });
  refresh();
  return el('footer', { class: 'lesson-foot' }, pager, done);
}

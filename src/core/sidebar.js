// 左侧目录：按阶段分组，标出当前课、已学完和未解锁的课。
import { el } from './dom.js';
import { isUnlocked } from './progress.js';
import { lessonPath } from './router.js';
import { STAGES } from '../../data/course.js';

export function renderSidebar(container, { list, store, current }) {
  container.replaceChildren();
  for (const stage of STAGES) {
    const items = list.filter((l) => l.stage === stage.id);
    if (!items.length) continue;
    container.append(el('h3', {}, stage.title));
    const ol = el('ol');
    for (const l of items) {
      const unlocked = isUnlocked(l, list, store);
      const done = store.isCompleted(l.id);
      const cls = [current === l.id ? 'active' : '', unlocked ? '' : 'locked', done ? 'done' : ''].filter(Boolean).join(' ');
      ol.append(el('li', {}, el('a', { class: cls, href: lessonPath(l.id), text: `${l.stage}.${l.order} ${l.title}` })));
    }
    container.append(ol);
  }
}

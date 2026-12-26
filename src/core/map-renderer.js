// 课程地图页：全部课按阶段列出，带解锁状态。
import { el } from './dom.js';
import { isUnlocked } from './progress.js';
import { lessonPath } from './router.js';
import { STAGES } from '../../data/course.js';

export function renderMap({ list, store }) {
  const done = list.filter((l) => store.isCompleted(l.id)).length;
  const page = el('div', { class: 'page map', dataset: { role: 'map' } });
  page.append(el('h1', { text: '摄影系统课' }));
  page.append(
    el('p', {
      class: 'lead',
      text: `共 ${list.length} 课，已学完 ${done} 课。一课标记学完后，下一课才会解锁。`,
    }),
  );

  for (const stage of STAGES) {
    const items = list.filter((l) => l.stage === stage.id);
    const block = el('section', { class: 'stage-block', dataset: { stage: String(stage.id) } });
    block.append(el('h2', {}, `${stage.id}  ${stage.title}`, stage.subtitle ? el('small', { text: stage.subtitle }) : null));
    if (!items.length) {
      block.append(el('div', { class: 'lesson-row empty' }, el('span', { class: 'state', text: '待编写' })));
    }
    for (const l of items) {
      const unlocked = isUnlocked(l, list, store);
      const finished = store.isCompleted(l.id);
      const row = el('div', {
        class: 'lesson-row' + (unlocked ? '' : ' locked') + (finished ? ' done' : ''),
        dataset: { lesson: l.id, locked: unlocked ? 'false' : 'true' },
      });
      row.append(el('span', { class: 'num', text: `${l.stage}.${l.order}` }));
      row.append(el('a', { href: lessonPath(l.id), text: l.title }));
      if (l.status === 'draft') row.append(el('span', { class: 'badge-draft', text: '草稿' }));
      row.append(
        el('span', { class: 'state' + (finished ? ' done' : ''), text: finished ? '已学完' : unlocked ? `约 ${l.durationMin} 分钟` : '未解锁' }),
      );
      block.append(row);
    }
    page.append(block);
  }
  return page;
}

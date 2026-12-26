// 速查表页：全部由课程数据生成，不手工维护。
import { el } from './dom.js';
import { EV_TABLE } from '../../data/ev-table.js';
import { BODY } from '../sim/profiles.js';

const DIAL_NAMES = {
  shutter: '快门速度',
  aperture: '光圈',
  programShift: '柔性程序（偏移程序）',
  iso: 'ISO',
  ec: '曝光补偿',
  toggleAutoIso: '切换自动 ISO 开关',
};

export function renderGuide({ list }) {
  const page = el('div', { class: 'page guide', dataset: { role: 'guide' } });
  page.append(el('h1', { text: '速查表' }));
  page.append(el('p', { class: 'lead', text: '这一页由课程数据自动生成。每课的“现场卡片”学完后会出现在下面。' }));

  page.append(
    section('常见场景有多亮', table(['场景', 'EV100', '例子'], EV_TABLE.map((e) => [e.name, String(e.ev100), e.example]))),
  );

  page.append(
    section(
      `${BODY.model}：拨轮管什么`,
      table(
        ['模式', '主指令拨轮', '副指令拨轮', '按住 ISO 键转主拨轮', '按住曝光补偿键转主拨轮'],
        BODY.modes.map((m) => [
          m,
          DIAL_NAMES[BODY.dials.main[m]] || '—',
          DIAL_NAMES[BODY.dials.sub[m]] || '—',
          DIAL_NAMES[BODY.dials.holdIso.main],
          DIAL_NAMES[BODY.dials.holdEc.main],
        ]),
      ),
    ),
  );

  for (const l of list) {
    for (const g of l.fieldGuide || []) {
      page.append(section(`${l.stage}.${l.order} ${g.topic}`, table([], g.rows)));
    }
  }
  return page;
}

function section(title, node) {
  return el('section', { class: 'section' }, el('h2', { text: title }), node);
}

function table(head, rows) {
  const t = el('table', { class: 'data' });
  if (head.length) t.append(el('thead', {}, el('tr', {}, head.map((h) => el('th', { scope: 'col', text: h })))));
  t.append(el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c) => el('td', { text: c }))))));
  return t;
}

// 等效曝光滑轨。【T13】【重做 R22，docs/STAGES-2-6.md 11.3】亮度锁定：拖一个控件，其余控件自动补偿，把亮度拉回初始值——同一个曝光，几组等效设定。
//
// config: {
//   initial:  { apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100 }   // 可省略，缺的用机身默认设定（body.defaults）
//   controls: ['aperture', 'shutter', 'iso']                               // 可省略，默认三个都能拖；只决定出现哪些拖动按钮
//   goals: [...]                                                           // 任务灯（goals.js），可省略；有就接上，状态变了调 refresh()
// }
//
// 行为：
//   每按一下 +/- 走一格（1/3 挡）。“+”沿刻度数值变大的方向，和 camera.js 拨盘的 dir=+1 一致：
//   光圈收小（f 数变大）、快门放慢（快门刻度从快到慢，所以按“+”是往慢走、进光更多）、ISO 提高。
//   场景亮度定为“初始设定正好曝光恰当”，所以初始亮度 = log2(ISO/100)，ISO 100 时是 0；锁定目标就是这个初始亮度。
//   补偿顺序固定：拖光圈 → 快门、ISO；拖快门 → 光圈、ISO；拖 ISO → 光圈、快门。controls 只管能拖哪些，不影响补偿。
//   每个补偿控件一次走一格，走到亮度回到锁定格（snapToThird 相等）为止；一步越过锁定格就退回并换下一个控件；
//   到刻度尽头就换下一个；全都补不回来时这一下不算：恢复原状、显示“到头了”，亮度仍然锁定。
//   （重做 R22 只接了任务灯，以上行为不变。）
//
// getState() → { aperture, shutter, iso, brightnessStops, locked }
//   aperture / shutter / iso 是刻度数值（f 数、秒、ISO），同 camera.resolve 的约定；
//   brightnessStops 是 snapToThird 后的值，方便精确比较；locked = |亮度 − 初始亮度| ≤ 1/6 挡。

import { el } from '../core/dom.js';
import { brightnessStops, evOfSetting, formatThird, snapToThird } from '../sim/exposure.js';
import { indexOfLabel } from '../sim/profiles.js';
import { attachGoals } from './goals.js';
import { register } from './registry.js';
import { widgetStyle } from './style.js';

const CSS = `
  .stops-slider { display: flex; flex-direction: column; gap: 14px; }
  .stops-slider .ss-controls { display: flex; gap: 12px; flex-wrap: wrap; }
  .stops-slider .ss-control { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--paper); }
  .stops-slider .ss-name { font-size: 14px; color: var(--muted); }
  .stops-slider .ss-value { min-width: 58px; text-align: center; font-size: 19px; font-weight: 600; }
  .stops-slider .ss-btn { width: 34px; height: 34px; padding: 0; border: 1px solid currentColor; border-radius: 8px; background: none; color: inherit; font-size: 18px; line-height: 1; cursor: pointer; }
  .stops-slider .ss-btn:hover { background: rgba(31, 35, 40, 0.06); }
  .stops-slider .ss-readout { display: flex; flex-wrap: wrap; gap: 4px 20px; font-size: 15px; }
  .stops-slider .ss-read { white-space: nowrap; }
  .stops-slider .ss-ok { color: var(--c-ec); font-weight: 600; }
  .stops-slider .ss-bad { color: var(--c-meter); font-weight: 600; }
  .stops-slider .ss-limit { margin: 0; padding: 8px 14px; border: 1px solid var(--c-meter); border-radius: var(--radius); color: var(--c-meter); font-weight: 600; background: #faf1f2; }
`;

/** 拖动方向：想让亮度升（+1）或降（-1）一格时，该控件刻度下标应走的方向。光圈是反的：f 数越大越暗。 */
const BRIGHTEN_DIR = { aperture: -1, shutter: 1, iso: 1 };

/** 拖动某一项时，其余控件按这个顺序补偿；被拖的那项不参与。ISO 是最后的补偿手段。 */
const COMPENSATORS = {
  aperture: ['shutter', 'iso'],
  shutter: ['aperture', 'iso'],
  iso: ['aperture', 'shutter'],
};

/** 界面文案。“+”的含义按数值变大方向写进按钮说明，避免“收光圈算不算加”的歧义。 */
const CONTROL_LABEL = {
  aperture: { name: '光圈', plus: '收小一格（f 数变大）', minus: '开大一格（f 数变小）' },
  shutter: { name: '快门', plus: '放慢一格（进光更多）', minus: '加快一格（进光更少）' },
  iso: { name: 'ISO', plus: '提高一格', minus: '降低一格' },
};

/**
 * 曝光状态机，不碰 DOM，方便测试。
 * 锁定目标 = 初始亮度：场景 EV 取“初始设定正好曝光恰当”，所以 ISO 100 时初始亮度是 0。
 * 标称刻度不是精确的 1/3 挡（D-06，光圈 f/11 一带一格能差 0.15 挡），所以补偿按“回到锁定格”
 * 判定（snapToThird 相等），不按“差值归零”判定。
 */
export function createStopsModel(profile, initial = {}) {
  const scales = { aperture: profile.lens.apertures, shutter: profile.body.shutters, iso: profile.body.isos };
  const defaults = profile.body.defaults;
  const state = {
    aperture: indexOfLabel(scales.aperture, initial.apertureLabel || defaults.apertureLabel),
    shutter: indexOfLabel(scales.shutter, initial.shutterLabel || defaults.shutterLabel),
    iso: scales.iso.findIndex((s) => s.v === (initial.iso || defaults.iso)),
  };
  if (state.iso < 0) throw new Error('档案里没有这个 ISO 刻度：' + (initial.iso || defaults.iso));

  const evScene = evOfSetting(scales.aperture[state.aperture].v, scales.shutter[state.shutter].v);
  const target = brightnessStops(scales.aperture[state.aperture].v, scales.shutter[state.shutter].v, scales.iso[state.iso].v, evScene);
  const targetSnapped = snapToThird(target);
  const brightness = () =>
    brightnessStops(scales.aperture[state.aperture].v, scales.shutter[state.shutter].v, scales.iso[state.iso].v, evScene);
  const onTarget = () => snapToThird(brightness()) === targetSnapped;
  const isLocked = () => Math.abs(brightness() - target) <= 1 / 6;

  /** 把亮度拉回锁定格。每个补偿控件一次走一格，到尽头或会越过锁定格就换下一个。补不回来返回 false。 */
  function compensate(dragged) {
    for (const name of COMPENSATORS[dragged]) {
      const scale = scales[name];
      let guard = scale.length + 1; // 防御：最多走完整个刻度
      while (!onTarget() && guard-- > 0) {
        const dev = target - brightness(); // 正 = 还要更亮
        const dir = dev > 0 ? BRIGHTEN_DIR[name] : -BRIGHTEN_DIR[name];
        const next = state[name] + dir;
        if (next < 0 || next >= scale.length) break; // 这个控件到头了，换下一个
        const before = Math.abs(brightness() - target);
        state[name] = next;
        if (!onTarget() && Math.abs(brightness() - target) >= before) {
          state[name] -= dir; // 这一步越过锁定格反而更远：退回，换下一个控件接手
          break;
        }
      }
      if (onTarget()) return true;
    }
    return false;
  }

  /** 用户拖一格。返回 false 表示没动成（控件到头或全都补不回来），状态保持原样。 */
  function step(name, dir) {
    const saved = { ...state };
    const next = state[name] + dir;
    if (next < 0 || next >= scales[name].length) return false; // 被拖的控件自己到头
    state[name] = next;
    if (!compensate(name)) {
      Object.assign(state, saved); // 全都补不回来：这一下不算，亮度保持锁定
      return false;
    }
    return true;
  }

  return {
    step,
    get indices() {
      return { ...state };
    },
    getState() {
      const b = brightness();
      return {
        aperture: scales.aperture[state.aperture].v,
        shutter: scales.shutter[state.shutter].v,
        iso: scales.iso[state.iso].v,
        brightnessStops: snapToThird(b),
        locked: isLocked(),
      };
    },
  };
}

function mount(container, config, ctx) {
  widgetStyle('stops-slider', CSS);
  const ac = new AbortController();
  const on = (node, type, fn) => node.addEventListener(type, fn, { signal: ac.signal });
  const profile = ctx.profile;
  const scales = { aperture: profile.lens.apertures, shutter: profile.body.shutters, iso: profile.body.isos };
  const model = createStopsModel(profile, config.initial);

  // controls 只决定哪些控件出现拖动按钮；补偿始终由其余全部控件完成。
  const known = Object.keys(CONTROL_LABEL);
  for (const name of config.controls || known) {
    if (!known.includes(name)) throw new Error(`stops-slider：controls 里有不认识的控件「${name}」`);
  }
  const controls = [...new Set(config.controls || known)];

  const root = el('div', { class: 'stops-slider', dataset: { role: 'stops-slider' } });
  const valueEls = {};
  const steppers = el('div', { class: 'ss-controls' });
  for (const name of controls) {
    const label = CONTROL_LABEL[name];
    valueEls[name] = el('span', { class: 'ss-value mono', dataset: { role: `${name}-value` } });
    const minus = el('button', { type: 'button', class: 'ss-btn', dataset: { role: `${name}-minus` }, 'aria-label': `${label.name}：${label.minus}` }, '−');
    const plus = el('button', { type: 'button', class: 'ss-btn', dataset: { role: `${name}-plus` }, 'aria-label': `${label.name}：${label.plus}` }, '+');
    on(minus, 'click', () => drag(name, -1));
    on(plus, 'click', () => drag(name, 1));
    steppers.append(el('div', { class: `ss-control c-${name}` }, el('span', { class: 'ss-name' }, label.name), minus, valueEls[name], plus));
  }

  const reads = {};
  const readout = el('div', { class: 'ss-readout', dataset: { role: 'readout' } });
  for (const key of ['aperture', 'shutter', 'iso', 'brightness', 'locked']) {
    reads[key] = el('span', { class: 'ss-read', dataset: { role: `read-${key}` } });
    readout.append(reads[key]);
  }
  const limitNote = el('p', { class: 'ss-limit', dataset: { role: 'limit-note' }, hidden: true }, '到头了：这个方向的补偿空间已经用完，设定保持不变。');

  let limitShown = false;
  let goals = null; // 第一次 render() 时任务面板还没画，所以 refresh 前要判空

  function drag(name, dir) {
    // 没动成（控件到头或全都补不回来）就显示“到头了”；动成了就收起提示。
    limitShown = !model.step(name, dir);
    render();
  }

  function render() {
    const idx = model.indices;
    for (const name of controls) valueEls[name].textContent = scales[name][idx[name]].label;
    const s = model.getState();
    reads.aperture.textContent = `光圈 ${scales.aperture[idx.aperture].label}`;
    reads.shutter.textContent = `快门 ${scales.shutter[idx.shutter].label}`;
    reads.iso.textContent = `ISO ${scales.iso[idx.iso].label}`;
    reads.brightness.textContent = `亮度 ${formatThird(Math.round(s.brightnessStops * 3))} 挡`;
    reads.locked.textContent = s.locked ? '已锁定' : '未锁定';
    reads.locked.classList.toggle('ss-ok', s.locked);
    reads.locked.classList.toggle('ss-bad', !s.locked);
    limitNote.hidden = !limitShown;
    if (goals) goals.refresh();
  }

  root.append(steppers, readout, limitNote);
  container.replaceChildren(root);
  render();
  const getState = () => model.getState();
  goals = attachGoals(root, config, ctx, getState);

  return {
    destroy() {
      ac.abort();
      container.replaceChildren();
    },
    getState,
  };
}

register('stops-slider', mount);

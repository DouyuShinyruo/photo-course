// 相机实验室。【T15 机身与取景 + T16 回放与任务】
//
// config: {
//   sceneId: 'street-noon',                  // 'synth' 或 assets/scenes 里的场景 id
//   initial: { mode: 'P', apertureLabel: 'f/5.6', shutterLabel: '1/60', iso: 100, isoAuto: false, ecSteps: 0 },
//   missions: [ { id, title, conditions: [...], hint } ]   // 可省略；条件字段见 src/sim/metrics.js 文件头
// }
//
// 行为：模式拨盘、主/副指令拨盘、ISO 键、± 键、测光按钮、快门键、回放键、取景画面、信息叠加、曝光指示。
// 所有曝光状态变化都走 camera.js 的纯函数；画面走 frame.js 的 createFrameEngine。
// 按住 ISO / ± 键：鼠标按住或键盘 I / E 按住期间生效（data-held="true"）；快速点一下是锁定按住状态，
// 再点一下松开（方便鼠标/触屏用户；试玩脚本的 click 走的也是这条路）。
// 键盘（组件根上）：Space = 快门，I = 按住 ISO 键，E = 按住 ± 键；滚轮 = 主指令拨盘（deltaY 正为 +1），
// Shift + 滚轮 = 副指令拨盘。
// 回放：按快门存下这一帧；按回放键切换回放面板（RGB 直方图 + 高光闪烁）；不自动播放动画。
// 任务：每次画面更新用 metrics.evaluateMission 判定，条件逐条亮灯；有任务通过时调用
//       ctx.markResult(widgetId, { passed: [通过的任务 id...] })。
//
// 【重做 R06 / R07，docs/STAGES-2-6.md 4.2、4.3】
// config.unlock = { modes: [...], controls: [...] }   两项都可省略，省略的那项是“全锁”（D-41）
//   modes    允许用的挡位，是 'P' 'S' 'A' 'M' 的子集
//   controls 允许用的控件，是这七个名字的子集，每个控件管一件事：
//            'aperture' A、M 挡下的副指令拨盘    'shutter' S、M 挡下的主指令拨盘
//            'program' P 挡下的主指令拨盘（柔性程序）
//            'iso' 按住 ISO 键转主拨盘            'isoAuto' 按住 ISO 键转副拨盘
//            'ec' 按住 ± 键转拨盘                 'metering' 测光按钮
//   没写 unlock：全部解锁。名字不认识：mount 时抛 Error。
//   锁着的挡位按钮和按键 disabled，带 data-locked="true"；读数里对应的值也带 data-locked="true"；
//   对它的滚轮、键盘操作被忽略；鼠标停上去的 title 是 config.lockText（默认“学到后面的课才解锁”）。
// 取景画面：场景没有运动主体时时间固定在 LIVE_TIME。有运动主体（scene.moving 且带 sprite）时，
//   按键行多一个 [data-role="lab-play"]（“动起来 / 停下”），点了时间才往前走（组件规则 3：用户没操作之前
//   不自动播放），画面每 3 个动画帧重画一次。
// 性能：每一次输入只同步更新相机状态和读数；整帧渲染合并到下一个动画帧。
//   getState() 发现还有没画的帧会先画再返回，所以读完状态立刻读到的是最新的。
// 调试用：返回值里多一个 setSettings({ mode, apertureLabel, shutterLabel, iso, isoAuto, ecSteps, metering })，
//   直接把相机设成指定的状态（试玩脚本用它来验证每个任务“能过的解”）。
//
// getState() → { camera, resolved, frame, stats, playing, time, renders,
//                lastShot: { frame, stats, resolved } | null,
//                missions: [{ id, passed, checks }] }

import { el } from '../../core/dom.js';
import { drawToCanvas } from '../../core/image-buffer.js';
import {
  createCamera,
  setMode,
  rotateMainDial,
  rotateSubDial,
  setMetering,
  readout,
  resolve,
  MODES,
} from '../../sim/camera.js';
import { formatThird, snapToThird } from '../../sim/exposure.js';
import { createFrameEngine } from '../../sim/frame.js';
import { rgbHistograms } from '../../sim/histogram.js';
import { evaluateMission } from '../../sim/metrics.js';
import { BODY } from '../../sim/profiles.js';
import { loadScene } from '../scene-loader.js';
import { register } from '../registry.js';
import { widgetStyle } from '../style.js';

const WIDTH = 480;
const HEIGHT = 320;
// 取景画面里的场景时间：让 street-noon 的行人停在画面中间附近，慢门拖影看得见。
const LIVE_TIME = 1.5;
const LIVE_SEED = 1;
// 逐课解锁里认识的控件（D-41）
const UNLOCK_CONTROLS = ['aperture', 'shutter', 'program', 'iso', 'isoAuto', 'ec', 'metering'];
const LOCK_TEXT = '学到后面的课才解锁';
// 播放时每 3 个动画帧画一次，大约每秒 20 帧
const PLAY_EVERY = 3;

const CSS = `
  .camera-lab { display: flex; flex-direction: column; gap: 12px; outline: none; }
  .camera-lab:focus-visible { box-shadow: 0 0 0 3px rgba(47, 111, 143, 0.35); border-radius: 8px; }
  .camera-lab .cl-stage { position: relative; max-width: 480px; }
  .camera-lab .cl-live-canvas { display: block; width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px 8px 0 0; background: #111; }
  .camera-lab .cl-readout { display: flex; flex-wrap: wrap; gap: 4px 14px; background: #1d2126; color: #f2f5f7; font-family: var(--mono); font-size: 14px; padding: 8px 12px; border-left: 1px solid var(--line); border-right: 1px solid var(--line); }
  .camera-lab .cl-readout [data-value] { white-space: nowrap; }
  .camera-lab .cl-readout [data-value="mode"] { font-weight: 700; color: #ffd166; }
  .camera-lab .cl-readout [data-value="aperture"] { color: #f0b45a; }
  .camera-lab .cl-readout [data-value="shutter"] { color: #5fc3dd; }
  .camera-lab .cl-readout [data-value="iso"] { color: #b79cf0; }
  .camera-lab .cl-readout [data-value="ec"] { color: #6fd0a0; }
  .camera-lab .cl-readout [data-value="metering"] { color: #ef8b96; }
  .camera-lab .cl-indicator { display: flex; align-items: center; gap: 8px; padding: 6px 12px 8px; background: #1d2126; color: #cfd6dc; border: 1px solid var(--line); border-top: 0; border-radius: 0 0 8px 8px; }
  .camera-lab .cl-scale { position: relative; flex: 1; height: 22px; background: linear-gradient(90deg, #3b2e2e, #2b3036 50%, #2f3d33); border-radius: 4px; overflow: hidden; }
  .camera-lab .cl-tick { position: absolute; top: 0; bottom: 0; width: 1px; background: rgba(255, 255, 255, 0.28); }
  .camera-lab .cl-zero { position: absolute; top: 0; bottom: 0; width: 2px; background: #ffd166; left: 50%; }
  .camera-lab .cl-marker { position: absolute; top: 3px; width: 6px; height: 16px; margin-left: -3px; background: #fff; border-radius: 2px; box-shadow: 0 0 4px rgba(0, 0, 0, 0.6); }
  .camera-lab .cl-stops { font-family: var(--mono); font-size: 13px; min-width: 46px; text-align: right; }
  .camera-lab .cl-body { display: flex; flex-direction: column; gap: 10px; }
  .camera-lab .cl-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .camera-lab .cl-label { font-size: 13px; color: var(--muted); min-width: 58px; }
  .camera-lab .cl-mode-dial { display: inline-flex; border: 1px solid var(--line); border-radius: 999px; overflow: hidden; background: var(--paper); }
  .camera-lab .cl-mode-dial button { border: 0; background: none; padding: 7px 15px; font-family: var(--mono); font-size: 15px; font-weight: 600; color: var(--muted); }
  .camera-lab .cl-mode-dial button[data-current="true"] { background: var(--ink); color: #fff; }
  .camera-lab .cl-dial { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--line); border-radius: 8px; padding: 3px 6px; background: var(--paper); cursor: pointer; user-select: none; }
  .camera-lab .cl-dial button { width: 30px; height: 30px; padding: 0; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); font-size: 17px; line-height: 1; }
  .camera-lab .cl-dial-name { font-size: 13px; color: var(--muted); padding: 0 2px; }
  .camera-lab .cl-key { border: 1px solid var(--line); border-radius: 8px; background: var(--paper); padding: 7px 12px; font-size: 14px; }
  .camera-lab .cl-key[data-held="true"] { background: var(--ink); color: #fff; border-color: var(--ink); }
  .camera-lab .cl-btn-primary { border: 1px solid var(--accent); background: var(--accent); color: #fff; border-radius: 999px; padding: 8px 18px; font-weight: 600; }
  .camera-lab .cl-btn { border: 1px solid var(--line); background: var(--paper); border-radius: 999px; padding: 8px 16px; }
  .camera-lab .cl-missions { display: flex; flex-direction: column; gap: 8px; }
  .camera-lab .cl-mission { border: 1px solid var(--line); border-radius: 8px; padding: 8px 12px; background: var(--paper); }
  .camera-lab .cl-mission[data-passed="true"] { border-color: var(--c-ec); background: #eef8f2; }
  .camera-lab .cl-mission-title { margin: 0 0 4px; font-weight: 600; }
  .camera-lab .cl-check { font-size: 14px; padding: 2px 0; color: var(--muted); }
  .camera-lab .cl-check[data-passed="true"] { color: #17573a; font-weight: 600; }
  .camera-lab .cl-hint { margin: 4px 0 0; font-size: 13px; color: var(--muted); }
  .camera-lab .cl-playback { border: 1px solid var(--line); border-radius: 8px; padding: 10px; background: #fbfaf7; display: flex; flex-direction: column; gap: 8px; }
  .camera-lab .cl-playback[hidden] { display: none; }
  .camera-lab .cl-playback canvas { display: block; width: 100%; max-width: 480px; height: auto; border: 1px solid var(--line); border-radius: 6px; background: #111; }
  .camera-lab .cl-playback [data-role="playback-histogram"] { background: var(--paper); }
  .camera-lab .cl-playback-status { margin: 0; font-size: 14px; color: var(--muted); }
  .camera-lab .cl-error { color: var(--c-meter); margin: 0; }
  /* 逐课解锁：锁着的控件变灰、带锁形标记 */
  .camera-lab [data-locked="true"] { opacity: 0.45; cursor: not-allowed; }
  .camera-lab .cl-mode-dial button[data-locked="true"]::after { content: " 🔒"; font-size: 11px; }
  .camera-lab .cl-key[data-locked="true"]::after { content: " 🔒"; font-size: 11px; }
  .camera-lab .cl-readout [data-locked="true"] { color: #6b7480 !important; }
  .camera-lab .cl-btn[data-role="lab-play"][data-playing="true"] { background: var(--ink); color: #fff; border-color: var(--ink); }
`;

const CONDITION_LABELS = {
  brightness: '曝光偏差',
  exposure: '亮度范围',
  light: '进光量',
  noClipHigh: '高光不溢出',
  noClipLow: '暗部不死黑',
  luma: '区域亮度',
  subjectSharp: '主体清晰',
  frozen: '凝固动作',
  motionBlur: '出现拖影',
  backgroundBlur: '背景虚化',
  deepFocus: '前后都清晰',
  steady: '没有手抖',
  noise: '噪点可接受',
  settings: '拍摄设置',
};

function fmtNum(v) {
  if (typeof v !== 'number') return String(v);
  if (Number.isInteger(v)) return String(v);
  return String(Math.round(v * 100) / 100);
}

/** 一条条件在面板上的中文说明。 */
function describeCheck(c) {
  const name = CONDITION_LABELS[c.type] || c.type;
  switch (c.type) {
    case 'brightness':
      return `${name} ${fmtNum(c.value)} 挡（允许 ±${fmtNum(c.target.withinStops)}）`;
    case 'exposure':
      return `${name} ${fmtNum(c.value)} 挡`;
    case 'light':
      return `${name} ${fmtNum(c.value)} 挡（至少 ${fmtNum(c.target.minStops)}）`;
    case 'noClipHigh':
    case 'noClipLow':
      return `${name} ${(c.value * 100).toFixed(1)}%（上限 ${(c.target.maxFraction * 100).toFixed(0)}%）`;
    case 'luma':
      return `${name} ${fmtNum(c.value)}（${c.target.region || ''}）`;
    case 'subjectSharp':
    case 'deepFocus':
    case 'steady':
      return `${name} ${fmtNum(c.value)} px（上限 ${fmtNum(c.target.maxPx)}）`;
    case 'frozen':
      return `${name} ${fmtNum(c.value)} px（上限 ${fmtNum(c.target.maxMotionPx)}）`;
    case 'motionBlur':
      return `${name} ${fmtNum(c.value)} px（至少 ${fmtNum(c.target.minMotionPx)}）`;
    case 'backgroundBlur':
      return `${name} ${fmtNum(c.value)} px（至少 ${fmtNum(c.target.minPx)}）`;
    case 'subjectSharpFallback':
      return `${name} ${fmtNum(c.value)} px`;
    case 'noise':
      return `${name} ${(c.value * 100).toFixed(1)}%（上限 ${(c.target.maxSigma * 100).toFixed(1)}%）`;
    case 'settings': {
      const parts = [];
      if (c.value.mode !== undefined) parts.push(`模式 ${c.value.mode}`);
      if (c.value.aperture !== undefined) parts.push(`光圈 f/${c.value.aperture}`);
      if (c.value.shutter !== undefined) parts.push('快门达标');
      if (c.value.iso !== undefined) parts.push(`ISO ${c.value.iso}`);
      return `${name}：${parts.join('，')}`;
    }
    default:
      return `${name} ${fmtNum(c.value)}`;
  }
}

function mount(container, config, ctx) {
  widgetStyle('camera-lab', CSS);
  const ac = new AbortController();
  const on = (node, type, fn, opts) => node.addEventListener(type, fn, { signal: ac.signal, ...opts });
  const sceneId = config.sceneId || 'synth';
  const missionDefs = Array.isArray(config.missions) ? config.missions : [];
  // 逐课解锁（D-41）。mount 时就把名字查一遍，不认识的直接抛错，不要静默当成全解锁。
  const unlock = config.unlock ? { modes: config.unlock.modes || [], controls: config.unlock.controls || [] } : null;
  if (unlock) {
    for (const m of unlock.modes) if (!MODES.includes(m)) throw new Error(`unlock.modes 里有不认识的挡位：${m}`);
    for (const c of unlock.controls) if (!UNLOCK_CONTROLS.includes(c)) throw new Error(`unlock.controls 里有不认识的控件：${c}`);
  }
  const lockText = config.lockText || LOCK_TEXT;
  const locked = (name) => unlock !== null && !unlock.controls.includes(name);
  let camera = createCamera(config.initial || {});
  let sceneObj = null;
  let engine = null;
  let resolved = null;
  let liveOut = null;
  let liveEv100 = null;
  let missionResults = [];
  let lastPassedKey = '';
  let destroyed = false;
  let shotOut = null;
  let shotResolved = null;
  let playbackOpen = false;
  let playbackBlink = false;
  let playbackTimer = null;
  let playbackBase = null;
  let playbackOverlay = null;
  // 渲染合帧与播放（见文件头“性能”“取景画面”）
  let renderPending = false;
  let renderRaf = null;
  let playing = false;
  let playRaf = null;
  let playLast = 0;
  let playFrame = 0;
  let sceneTime = LIVE_TIME;
  let renders = 0;
  let shots = 0;

  // ---------- DOM ----------
  const liveCanvas = el('canvas', { class: 'cl-live-canvas', width: WIDTH, height: HEIGHT });
  const liveWrap = el('div', { class: 'cl-live', dataset: { role: 'liveview' } }, liveCanvas);
  const readoutValues = {};
  const readoutBox = el('div', { class: 'cl-readout', dataset: { role: 'readout' } });
  for (const key of ['mode', 'aperture', 'shutter', 'iso', 'iso-auto', 'ec', 'metering']) {
    const span = el('span', { dataset: { value: key } });
    readoutValues[key] = span;
    readoutBox.append(span);
  }
  const scale = el('div', { class: 'cl-scale' });
  for (let s = -5; s <= 5; s += 1 / 3) {
    if (Math.abs(s) < 1e-6) scale.append(el('span', { class: 'cl-zero' }));
    else scale.append(el('span', { class: 'cl-tick', style: `left:${((s + 5) / 10) * 100}%` }));
  }
  const marker = el('span', { class: 'cl-marker', style: 'left:50%' });
  scale.append(marker);
  const stopsText = el('span', { class: 'cl-stops', dataset: { role: 'stops-text' } });
  const indicator = el(
    'div',
    { class: 'cl-indicator', dataset: { role: 'exposure-indicator', stops: '0' } },
    scale,
    stopsText,
  );
  const stage = el('div', { class: 'cl-stage' }, liveWrap, readoutBox, indicator);

  const modeButtons = {};
  const modeDial = el('div', { class: 'cl-mode-dial', dataset: { role: 'mode-dial' } });
  for (const mode of MODES) {
    const b = el('button', { type: 'button', dataset: { mode }, text: mode });
    if (unlock && !unlock.modes.includes(mode)) {
      b.disabled = true;
      b.dataset.locked = 'true';
      b.title = lockText;
    }
    on(b, 'click', () => {
      camera = setMode(camera, mode);
      requestUpdate();
    });
    modeButtons[mode] = b;
    modeDial.append(b);
  }
  const modeRow = el('div', { class: 'cl-row' }, el('span', { class: 'cl-label' }, '模式'), modeDial);

  const mainDial = el(
    'div',
    { class: 'cl-dial', dataset: { role: 'dial-main' } },
    el('button', { type: 'button', dataset: { dir: '-1' }, 'aria-label': '主指令拨盘减一档' }, '−'),
    el('span', { class: 'cl-dial-name' }, '主指令拨盘'),
    el('button', { type: 'button', dataset: { dir: '1' }, 'aria-label': '主指令拨盘加一档' }, '+'),
  );
  const subDial = el(
    'div',
    { class: 'cl-dial', dataset: { role: 'dial-sub' } },
    el('button', { type: 'button', dataset: { dir: '-1' }, 'aria-label': '副指令拨盘减一档' }, '−'),
    el('span', { class: 'cl-dial-name' }, '副指令拨盘'),
    el('button', { type: 'button', dataset: { dir: '1' }, 'aria-label': '副指令拨盘加一档' }, '+'),
  );
  const dialRow = el('div', { class: 'cl-row' }, el('span', { class: 'cl-label' }, '拨盘'), mainDial, subDial);

  const lockButton = (b, isLocked) => {
    if (!isLocked) return;
    b.disabled = true;
    b.dataset.locked = 'true';
    b.title = lockText;
  };
  const btnIso = el('button', { class: 'cl-key', type: 'button', dataset: { role: 'btn-iso' } }, 'ISO');
  const btnEc = el('button', { class: 'cl-key', type: 'button', dataset: { role: 'btn-ec' } }, '±');
  const btnMeter = el('button', { class: 'cl-key', type: 'button', dataset: { role: 'btn-metering' } }, '测光');
  lockButton(btnIso, locked('iso') && locked('isoAuto'));
  lockButton(btnEc, locked('ec'));
  lockButton(btnMeter, locked('metering'));
  // 场景有运动主体时才显示（见文件头“取景画面”）
  const btnPlay = el('button', { class: 'cl-btn', type: 'button', dataset: { role: 'lab-play', playing: 'false' } }, '▶ 动起来');
  btnPlay.hidden = true;
  const btnShutter = el('button', { class: 'cl-btn-primary', type: 'button', dataset: { role: 'shutter' } }, '快门');
  const btnPlayback = el('button', { class: 'cl-btn', type: 'button', dataset: { role: 'playback' } }, '回放');
  const keyRow = el('div', { class: 'cl-row' }, el('span', { class: 'cl-label' }, '按键'), btnIso, btnEc, btnMeter, btnPlay, btnShutter, btnPlayback);
  const body = el('div', { class: 'cl-body' }, modeRow, dialRow, keyRow);

  const missionPanel = el('div', { class: 'cl-missions', dataset: { role: 'mission-panel' }, hidden: true });

  const playbackStatus = el('p', { class: 'cl-playback-status', dataset: { role: 'playback-status' } }, '还没有照片。');
  const playbackView = el('canvas', { width: WIDTH, height: HEIGHT, dataset: { role: 'playback-view' } });
  const playbackHist = el('canvas', { width: WIDTH, height: 120, dataset: { role: 'playback-histogram' } });
  const playbackPanel = el(
    'div',
    { class: 'cl-playback', dataset: { role: 'playback-panel' }, hidden: true },
    playbackStatus,
    playbackView,
    playbackHist,
  );

  const errorText = el('p', { class: 'cl-error', hidden: true });
  const root = el(
    'div',
    { class: 'camera-lab', dataset: { widget: 'camera-lab' }, tabindex: '0' },
    stage,
    body,
    missionPanel,
    playbackPanel,
    errorText,
  );
  container.replaceChildren(root);

  // ---------- 按住 ISO / ± 键 ----------
  const keyHeld = { iso: false, ec: false };
  const pointerHeld = { iso: false, ec: false };
  const latchHeld = { iso: false, ec: false };
  const pressStart = { iso: 0, ec: 0 };
  const pressDuration = { iso: 999, ec: 999 };
  let held = { iso: false, ec: false };

  function applyHeld() {
    held = {
      iso: keyHeld.iso || pointerHeld.iso || latchHeld.iso,
      ec: keyHeld.ec || pointerHeld.ec || latchHeld.ec,
    };
    for (const [key, btn] of [['iso', btnIso], ['ec', btnEc]]) {
      if (held[key]) btn.dataset.held = 'true';
      else delete btn.dataset.held;
    }
  }

  function bindHoldButton(btn, key) {
    on(btn, 'pointerdown', () => {
      pressStart[key] = performance.now();
      pointerHeld[key] = true;
      applyHeld();
    });
    on(btn, 'pointerup', () => {
      pressDuration[key] = performance.now() - pressStart[key];
      pointerHeld[key] = false;
      applyHeld();
    });
    on(btn, 'pointercancel', () => {
      pressDuration[key] = 999;
      pointerHeld[key] = false;
      applyHeld();
    });
    on(btn, 'click', (e) => {
      // 试玩脚本的 .click() 没有 pointer 过程（detail = 0）；鼠标/触屏短按也算一次锁定，
      // 长按（>250ms）只在按住期间生效，松手不锁。
      if (e.detail === 0 || pressDuration[key] < 250) {
        latchHeld[key] = !latchHeld[key];
        applyHeld();
      }
    });
  }
  bindHoldButton(btnIso, 'iso');
  bindHoldButton(btnEc, 'ec');

  // ---------- 画面更新 ----------
  function currentEv100() {
    if (!engine) return null;
    try {
      return engine.meterEV100(camera.metering);
    } catch {
      return null;
    }
  }

  function drawIndicator() {
    const raw = resolved ? resolved.meterStops : 0;
    const stops = Math.min(5, Math.max(-5, snapToThird(raw)));
    const rounded = Math.round(stops * 100) / 100;
    indicator.dataset.stops = String(rounded);
    marker.style.left = `${((stops + 5) / 10) * 100}%`;
    const steps = Math.round(stops * 3);
    let text = formatThird(steps);
    if (resolved && resolved.outOfRange === 'under') text += ' 欠';
    if (resolved && resolved.outOfRange === 'over') text += ' 过';
    stopsText.textContent = text;
  }

  function drawReadout() {
    const r = readout(camera);
    readoutValues.mode.textContent = camera.mode;
    readoutValues.aperture.textContent = resolved ? resolved.apertureLabel : r.apertureLabel;
    readoutValues.shutter.textContent = resolved ? resolved.shutterLabel : r.shutterLabel;
    readoutValues.iso.textContent = resolved ? resolved.isoLabel : r.isoLabel;
    readoutValues['iso-auto'].textContent = camera.isoAuto ? '自动' : '关';
    readoutValues.ec.textContent = formatThird(camera.ec);
    const m = BODY.metering.find((x) => x.id === camera.metering);
    readoutValues.metering.textContent = m ? m.label : camera.metering;
    btnMeter.textContent = `测光：${m ? m.label : camera.metering}`;
    // 锁着的控件，读数里对应的值也标出来
    const dim = (key, name) => {
      if (locked(name)) readoutValues[key].dataset.locked = 'true';
      else delete readoutValues[key].dataset.locked;
    };
    dim('aperture', 'aperture');
    dim('shutter', 'shutter');
    dim('iso', 'iso');
    dim('iso-auto', 'isoAuto');
    dim('ec', 'ec');
    dim('metering', 'metering');
    for (const [mode, btn] of Object.entries(modeButtons)) {
      if (mode === camera.mode) btn.dataset.current = 'true';
      else delete btn.dataset.current;
    }
  }

  function paintMissions(out) {
    if (!missionDefs.length) {
      missionPanel.hidden = true;
      missionResults = [];
      return;
    }
    missionPanel.hidden = false;
    const missionCtx = {
      shot: {
        mode: camera.mode,
        aperture: resolved.aperture,
        shutter: resolved.shutter,
        iso: resolved.iso,
        ecSteps: camera.ec,
      },
      frame: out.frame,
      stats: out.stats,
      regions: out.regions,
    };
    missionResults = missionDefs.map((m) => {
      try {
        return evaluateMission(m, missionCtx);
      } catch (err) {
        return { id: m.id, title: m.title, passed: false, checks: [], error: err.message };
      }
    });
    const rows = missionDefs.map((m, i) => {
      const res = missionResults[i];
      const row = el('div', { class: 'cl-mission', dataset: { mission: m.id, passed: String(res.passed) } });
      row.append(el('p', { class: 'cl-mission-title' }, `${res.passed ? '✓' : '○'} ${m.title || m.id}`));
      for (const c of res.checks) {
        row.append(el('div', { class: 'cl-check', dataset: { condition: c.type, passed: String(c.passed) } }, `${c.passed ? '✓' : '✗'} ${describeCheck(c)}`));
      }
      if (res.error) row.append(el('p', { class: 'cl-hint' }, '条件配置有问题：' + res.error));
      if (m.hint) row.append(el('p', { class: 'cl-hint' }, m.hint));
      return row;
    });
    missionPanel.replaceChildren(...rows);

    const passedIds = missionResults.filter((r) => r.passed).map((r) => r.id);
    const key = passedIds.join(',');
    if (passedIds.length && key !== lastPassedKey) {
      lastPassedKey = key;
      ctx.markResult(ctx.widgetId, { passed: passedIds });
    }
  }

  /** 同步部分：按当前相机状态算出曝光结果，更新读数和曝光指示。便宜，每次输入都做。 */
  function syncState() {
    drawReadout();
    if (!engine) {
      drawIndicator();
      return false;
    }
    const ev100 = currentEv100();
    liveEv100 = ev100;
    if (ev100 === null) {
      drawIndicator();
      return false;
    }
    resolved = resolve(camera, { ev100 });
    drawReadout();
    drawIndicator();
    return true;
  }

  /** 昂贵的部分：画一帧取景画面、判任务。只在动画帧里做。 */
  function renderFrame() {
    if (!engine || !resolved) return;
    let out = null;
    try {
      out = engine.render({ resolved, time: sceneTime, seed: LIVE_SEED, support: 'handheld' });
      renders += 1;
    } catch (err) {
      errorText.textContent = '画面渲染失败：' + err.message;
      errorText.hidden = false;
    }
    liveOut = out;
    if (out) drawToCanvas(liveCanvas, out.data);
    if (out) paintMissions(out);
  }

  function cancelRender() {
    renderPending = false;
    if (renderRaf !== null) {
      cancelAnimationFrame(renderRaf);
      renderRaf = null;
    }
  }

  /** 有没画的帧就现在画。getState() 和按快门之前调用，保证读到的、拍下的都是最新的。 */
  function flushRender() {
    if (!renderPending) return;
    cancelRender();
    renderFrame();
  }

  /** 每次输入之后调：状态立刻更新，画面合并到下一个动画帧。 */
  function requestUpdate() {
    if (!syncState()) return;
    renderPending = true;
    if (renderRaf === null) {
      renderRaf = requestAnimationFrame(() => {
        renderRaf = null;
        if (renderPending) {
          renderPending = false;
          renderFrame();
        }
      });
    }
  }

  /** 当前挡位下、按住哪个键时，这个拨盘管的是哪一件事。什么都不管时返回 null。 */
  function dialControl(kind) {
    if (held.iso) return kind === 'main' ? 'iso' : 'isoAuto';
    if (held.ec) return 'ec';
    if (kind === 'main') {
      if (camera.mode === 'S' || camera.mode === 'M') return 'shutter';
      if (camera.mode === 'P') return 'program';
      return null;
    }
    return camera.mode === 'A' || camera.mode === 'M' ? 'aperture' : null;
  }

  // ---------- 拨盘操作 ----------
  function dial(kind, dir) {
    // 按“这个拨盘现在管哪一件事”判断锁没锁，不按拨盘本身判断
    const control = dialControl(kind);
    if (control !== null && locked(control)) return;
    const ev100 = currentEv100();
    if (ev100 === null) return;
    const sceneArg = { ev100 };
    camera = kind === 'main' ? rotateMainDial(camera, dir, sceneArg, held) : rotateSubDial(camera, dir, sceneArg, held);
    requestUpdate();
  }

  function dialClick(kind) {
    return (e) => {
      const dirEl = e.target.closest('[data-dir]');
      const dir = dirEl ? Number(dirEl.dataset.dir) : 1;
      if (dir === 1 || dir === -1) dial(kind, dir);
    };
  }
  on(mainDial, 'click', dialClick('main'));
  on(subDial, 'click', dialClick('sub'));

  on(btnMeter, 'click', () => {
    const idx = BODY.metering.findIndex((m) => m.id === camera.metering);
    const next = BODY.metering[(idx + 1) % BODY.metering.length].id;
    camera = setMetering(camera, next);
    requestUpdate();
  });

  // ---------- 滚轮和键盘 ----------
  on(
    root,
    'wheel',
    (e) => {
      if (!e.deltaY) return;
      e.preventDefault();
      const dir = e.deltaY > 0 ? 1 : -1;
      dial(e.shiftKey ? 'sub' : 'main', dir);
    },
    { passive: false },
  );

  on(root, 'keydown', (e) => {
    // 按住不放时系统会连发 keydown：快门不能跟着连拍，按住的键置一次就够
    if (e.repeat) {
      if (e.code === 'Space' || e.key === ' ') e.preventDefault();
      return;
    }
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      takeShot();
      return;
    }
    if (e.code === 'KeyI' || e.key === 'i' || e.key === 'I') {
      e.preventDefault();
      if (locked('iso') && locked('isoAuto')) return;
      keyHeld.iso = true;
      applyHeld();
      return;
    }
    if (e.code === 'KeyE' || e.key === 'e' || e.key === 'E') {
      e.preventDefault();
      if (locked('ec')) return;
      keyHeld.ec = true;
      applyHeld();
    }
  });
  // 窗口失焦时收不到 keyup：把键盘按住的状态复位，免得回来以后一直处于“按住”
  on(window, 'blur', () => {
    keyHeld.iso = false;
    keyHeld.ec = false;
    applyHeld();
  });
  on(root, 'keyup', (e) => {
    if (e.code === 'KeyI' || e.key === 'i' || e.key === 'I') {
      keyHeld.iso = false;
      applyHeld();
    }
    if (e.code === 'KeyE' || e.key === 'e' || e.key === 'E') {
      keyHeld.ec = false;
      applyHeld();
    }
  });
  on(root, 'pointerdown', () => root.focus({ preventScroll: true }));

  // ---------- 回放 ----------
  function stopPlaybackBlink() {
    if (playbackTimer !== null) {
      clearInterval(playbackTimer);
      playbackTimer = null;
    }
    playbackBlink = false;
  }

  function startPlaybackBlink() {
    stopPlaybackBlink();
    if (!playbackOpen || !shotOut) return;
    playbackBlink = true;
    playbackTimer = setInterval(() => {
      playbackBlink = !playbackBlink;
      drawPlaybackView();
    }, 450);
  }

  function drawPlaybackView() {
    if (!shotOut) return;
    if (playbackBlink && playbackOverlay) drawToCanvas(playbackView, playbackOverlay);
    else drawToCanvas(playbackView, shotOut.data);
  }

  function drawPlaybackHistogram() {
    const g = playbackHist.getContext('2d');
    g.clearRect(0, 0, playbackHist.width, playbackHist.height);
    if (!shotOut) return;
    const { r, g: gg, b } = rgbHistograms(shotOut.data.data, shotOut.data.width, shotOut.data.height, 128);
    const bins = 128;
    const bw = playbackHist.width / bins;
    const colors = [
      [220, 70, 70, r],
      [70, 190, 110, gg],
      [80, 120, 230, b],
    ];
    for (const [cr, cg, cb, arr] of colors) {
      g.fillStyle = `rgba(${cr},${cg},${cb},0.45)`;
      for (let i = 0; i < bins; i++) {
        const h = arr[i] * (playbackHist.height - 8);
        if (h > 0) g.fillRect(i * bw, playbackHist.height - h, Math.max(1, bw - 1), h);
      }
    }
  }

  function refreshPlayback() {
    if (!shotOut) {
      playbackStatus.textContent = '还没有照片，按快门拍一张再回放。';
      const g = playbackView.getContext('2d');
      g.clearRect(0, 0, playbackView.width, playbackView.height);
      const h = playbackHist.getContext('2d');
      h.clearRect(0, 0, playbackHist.width, playbackHist.height);
      return;
    }
    drawToCanvas(playbackView, shotOut.data);
    playbackOverlay = null;
    const overlayData = new Uint8ClampedArray(shotOut.data.data);
    const mask = shotOut.highlightMask;
    for (let i = 0; i < mask.length; i++) {
      if (mask[i]) {
        const p = i * 4;
        overlayData[p] = 255;
        overlayData[p + 1] = 0;
        overlayData[p + 2] = 255;
      }
    }
    playbackOverlay = { data: overlayData, width: shotOut.data.width, height: shotOut.data.height };
    playbackBase = shotOut.data;
    drawPlaybackView();
    drawPlaybackHistogram();
    playbackStatus.textContent = `回放 1 张 · 高光裁切 ${(shotOut.stats.clippedHigh * 100).toFixed(1)}% · 暗部裁切 ${(shotOut.stats.clippedLow * 100).toFixed(1)}% · ${shotResolved.apertureLabel} ${shotResolved.shutterLabel} ISO ${shotResolved.isoLabel}`;
  }

  function setPlaybackOpen(open) {
    playbackOpen = open;
    if (open) {
      playbackPanel.hidden = false;
      refreshPlayback();
      startPlaybackBlink();
    } else {
      playbackPanel.hidden = true;
      stopPlaybackBlink();
    }
  }

  on(btnPlayback, 'click', () => setPlaybackOpen(!playbackOpen));

  function takeShot() {
    if (!engine || !resolved) return;
    flushRender();
    // 拍下的是按下快门那一刻的画面：播放中就是当时的场景时间
    const out = engine.render({ resolved, time: sceneTime, seed: LIVE_SEED, support: 'handheld' });
    shots += 1;
    shotOut = out;
    shotResolved = { ...resolved };
    if (playbackOpen) {
      refreshPlayback();
      startPlaybackBlink();
    }
    paintMissions(out);
  }
  on(btnShutter, 'click', takeShot);

  // ---------- 运动主体：播放 ----------
  function stopPlayLoop() {
    if (playRaf !== null) {
      cancelAnimationFrame(playRaf);
      playRaf = null;
    }
  }

  function playLoop(now) {
    playRaf = null;
    if (!playing || destroyed) return;
    // 场景时间按真实时间往前走；画面每 PLAY_EVERY 帧重画一次
    sceneTime += Math.min(0.1, Math.max(0, (now - playLast) / 1000));
    playLast = now;
    playFrame += 1;
    if (playFrame % PLAY_EVERY === 0) renderFrame();
    playRaf = requestAnimationFrame(playLoop);
  }

  function setPlaying(next) {
    if (next === playing) return;
    playing = next;
    btnPlay.dataset.playing = String(playing);
    btnPlay.textContent = playing ? '⏸ 停下' : '▶ 动起来';
    if (playing) {
      playLast = performance.now();
      playFrame = PLAY_EVERY - 1;
      playRaf = requestAnimationFrame(playLoop);
    } else {
      stopPlayLoop();
      // 停下时按停下那一刻的画面把任务面板重判一遍
      renderFrame();
    }
  }

  on(btnPlay, 'click', () => setPlaying(!playing));

  // ---------- 加载场景 ----------
  loadScene(sceneId)
    .then(({ scene, assets }) => {
      if (destroyed) return;
      sceneObj = scene;
      sceneTime = LIVE_TIME;
      engine = createFrameEngine(scene, assets, { width: WIDTH, height: HEIGHT });
      // 有运动主体才给播放按钮；没有的话时间一直停在 LIVE_TIME
      btnPlay.hidden = !(scene.moving && assets.sprite);
      requestUpdate();
    })
    .catch((err) => {
      if (destroyed) return;
      errorText.textContent = '场景加载失败：' + err.message;
      errorText.hidden = false;
    });

  drawReadout();
  drawIndicator();
  missionPanel.hidden = missionDefs.length === 0;

  return {
    destroy() {
      destroyed = true;
      playing = false;
      stopPlayLoop();
      cancelRender();
      stopPlaybackBlink();
      ac.abort();
      if (engine) engine.dispose();
      container.replaceChildren();
    },
    /** 调试用：直接把相机设成指定的状态（字段同 config.initial）。 */
    setSettings(partial = {}) {
      const keep = {};
      // readout 里没有“最小快门速度”，不带上它 createCamera 会重置回默认的 1/30，标定自动 ISO 时会被它坑
      if (partial.autoIsoMinShutterLabel === undefined && camera.autoIsoMinShutterIdx !== undefined) {
        keep.autoIsoMinShutterLabel = BODY.shutters[camera.autoIsoMinShutterIdx].label;
      }
      camera = createCamera({ ...readout(camera), ...keep, ...partial });
      requestUpdate();
    },
    getState() {
      flushRender();
      return {
        camera: { ...camera },
        resolved: resolved ? { ...resolved } : null,
        frame: liveOut ? { ...liveOut.frame, blurPx: { ...liveOut.frame.blurPx } } : null,
        stats: liveOut ? { ...liveOut.stats } : null,
        playing,
        time: Math.round(sceneTime * 1000) / 1000,
        renders,
        shots,
        lastShot: shotOut
          ? { frame: { ...shotOut.frame, blurPx: { ...shotOut.frame.blurPx } }, stats: { ...shotOut.stats }, resolved: { ...shotResolved } }
          : null,
        missions: missionResults.map((r) => ({
          id: r.id,
          passed: r.passed,
          checks: (r.checks || []).map((c) => ({ ...c, value: c.value && typeof c.value === 'object' ? { ...c.value } : c.value })),
        })),
      };
    },
  };
}

register('camera-lab', mount);

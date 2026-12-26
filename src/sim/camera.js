// 相机状态机。【契约已冻结】由任务 T02 实现，验收标准是 tests/camera.test.js 全过。
//
// 规则全部来自 Z5II 参考指南的“曝光”“ISO感光度”两节。凡是这里没写的行为，一律不要自己发明：
// 先查 docs/EXECUTION.md 的决策账本，还没有就停下并在汇报里提问。
//
// ── 状态 ────────────────────────────────────────────────────────────────────
// 状态是一个普通对象。本文件所有函数都不修改传入的对象，而是返回新对象。
//   {
//     mode: 'P' | 'S' | 'A' | 'M',
//     apertureIdx, shutterIdx, isoIdx,        // 刻度下标，刻度见 src/sim/profiles.js
//     isoAuto: boolean,                        // 自动 ISO
//     ec: number,                              // 曝光补偿，单位是三分之一挡的步数，-15 到 +15
//     metering: 'matrix' | 'center' | 'spot' | 'highlight',
//     programShift: number,                    // P 挡柔性程序的偏移，整数，可为负
//     autoIsoMinShutterIdx: number,            // 自动 ISO 的“最小快门速度”刻度下标，默认 1/30
//   }
//
// ── scene 参数 ──────────────────────────────────────────────────────────────
// 只需要 { ev100 }：当前测光模式下测得的场景曝光值，由 scene-model.meterEV100 给出。
//
// ── createCamera(init) ──────────────────────────────────────────────────────
// init = { mode, apertureLabel, shutterLabel, iso, isoAuto, ecSteps, metering, autoIsoMinShutterLabel }，都可以省略。
// 没写的用 BODY.defaults。写了的必须正好是刻度里的值（iso 是数值，如 1600；其余是 label），否则抛错。
//
// ── 拨盘规则（dir 是 +1 或 -1，+1 表示刻度往数值大的方向；到头不循环）──────────
//   主指令拨盘 rotateMainDial(state, dir, scene, held)
//     按住 ISO 按钮（held.iso）      → 调 ISO 刻度
//     按住 ± 按钮（held.ec）         → 调曝光补偿
//     否则 S 挡、M 挡                → 调快门
//     否则 P 挡                      → 柔性程序，见下
//     否则 A 挡                      → 不变
//   副指令拨轮 rotateSubDial(state, dir, scene, held)
//     按住 ISO 按钮                  → 切换自动 ISO 开关
//     按住 ± 按钮                    → 调曝光补偿
//     否则 A 挡、M 挡                → 调光圈
//     否则 S 挡、P 挡                → 不变
//   held = { iso?: boolean, ec?: boolean }，缺省为 {}。iso 和 ec 同时为真时按 iso 处理。
//   柔性程序：programShift 加 dir，但只在“光圈和快门都不出刻度”的范围里动，到头再转不变。
//     范围按当前 scene 算：不加偏移时程序线给出的光圈下标记作 a、快门下标记作 s，那么
//     最大偏移 = min(a, s)，最小偏移 = −min(光圈刻度数 − 1 − a, 快门刻度数 − 1 − s)。
//
// ── resolve(state, scene) ───────────────────────────────────────────────────
// 返回相机最终使用的曝光参数：
//   { aperture, shutter, iso, apertureLabel, shutterLabel, isoLabel,
//     meterStops, outOfRange, programShift, ecApplied }
//   meterStops  曝光指示，单位挡，取到 1/3。正 = 过曝，负 = 欠曝。
//   outOfRange  null | 'under' | 'over'，自动挡无法达到正确曝光时给出。
//   ecApplied   实际起作用的曝光补偿（挡）。
//
// 算法：
//   evTarget(iso) = scene.ev100 + log2(iso / 100) - ec / 3
//   需要的快门 t = 光圈² / 2^evTarget；需要的 f 数 = √(快门 × 2^evTarget)。
//   “取最近刻度”一律用 exposure.nearestIndex（按比值的对数距离）。
//
//   P 挡：光圈下标由程序线决定，快门取 evTarget 对应的最近刻度；然后叠加柔性程序偏移：
//         光圈下标 − programShift、快门下标 − programShift。
//         程序线（按 evTarget）：≤ 9 → f/4；≤ 11.33 → f/5.6；≤ 13.33 → f/8；否则 f/11。
//   S 挡：光圈取 evTarget 对应值的最近刻度。A 挡：快门同理。
//   自动 ISO（P、S、A 挡且 isoAuto）：从用户 ISO 那一级开始往高试，取第一个满足条件的级别：
//         条件 = 自动参数没有越界，并且（P、A 挡）快门不慢于 autoIsoMinShutterIdx。
//         只有“光不够”（under）才值得抬 ISO：某一级越界的方向是 over（光太多）时就停在这级，不再往上试。
//         到最高一级还不满足，就用最高一级，并照常标记越界。
//   M 挡：光圈快门用用户的值。自动 ISO 时，需要的 ISO 增益（挡）=
//         evOfSetting(光圈, 快门) − scene.ev100 + ec / 3，取最近刻度并钳在 [用户 ISO, 最高 ISO] 之间。
//
//   越界判定：需要的精确值超出最近刻度半步（1/6 挡）才算越界；越界时参数钳在端点，meterStops 照常计算。
//     S 挡：需要的 f 数 < f/4 ÷ 2^(1/6) → 'under'；> f/22 × 2^(1/6) → 'over'
//     P、A 挡：需要的快门 > 30 秒那格的秒数 × 2^(1/6) → 'under'；< 1/8000 秒那格的秒数 ÷ 2^(1/6) → 'over'
//     M 挡自动 ISO：需要的 ISO 增益高于最高一级 → 'under'（低于用户 ISO 不算越界，钳在用户 ISO 就行）
//     其他情况 null
//
//   meterStops = snapToThird(brightnessStops(光圈, 快门, iso, scene.ev100) − ec / 3)。
//     这里不钳范围，可以是 −14 这样的数；界面上显示时才钳在 ±5。
//   ecApplied：P、S、A 挡和 M 挡自动 ISO 时等于 ec / 3；M 挡固定 ISO 时为 0
//     （说明书：M 挡下曝光补偿只影响曝光指示）。

import { BODY, LENS, indexOfLabel } from './profiles.js';
import {
  log2,
  clamp,
  snapToThird,
  brightnessStops,
  evOfSetting,
  nearestIndex,
  formatThird,
} from './exposure.js';

/** 四个曝光模式。 */
export const MODES = ['P', 'S', 'A', 'M'];

/** 曝光补偿的范围，单位是三分之一挡的步数。 */
export const EC_MIN = -15;
export const EC_MAX = 15;

/** P 挡程序线：evTarget 不超过 upTo 时用的光圈下标（f/4 → 0，f/5.6 → 3，f/8 → 6，f/11 → 9）。 */
export const PROGRAM_LINE = Object.freeze([
  Object.freeze({ upTo: 9, apertureIdx: 0 }),
  Object.freeze({ upTo: 11.33, apertureIdx: 3 }),
  Object.freeze({ upTo: 13.33, apertureIdx: 6 }),
  Object.freeze({ upTo: Infinity, apertureIdx: 9 }),
]);

// ---------- 内部帮手：刻度数值表和小函数，只为本文件服务，不属于契约 ----------

const APERTURES = LENS.apertures;
const SHUTTERS = BODY.shutters;
const ISOS = BODY.isos;
const AP_VALUES = APERTURES.map((item) => item.v);
const SHUTTER_VALUES = SHUTTERS.map((item) => item.v);
const ISO_VALUES = ISOS.map((item) => item.v);
// 越界判定的半步（账本 D-10）：需要的精确值超出端点 1/6 挡才算出界，舍入误差不至于误报。
const HALF_STEP = 2 ** (1 / 6);

/** 钳回刻度范围内。 */
function clampIdx(idx, length) {
  return Math.min(length - 1, Math.max(0, idx));
}

/** 拨一格，到头停住，不循环。 */
function stepped(idx, dir, length) {
  return clampIdx(idx + dir, length);
}

/** 相机按这个曝光值去配光圈快门：场景 EV 折算到当前 ISO，再减去补偿。 */
function evTargetOf(isoValue, ecStops, ev100) {
  return ev100 + log2(isoValue / 100) - ecStops;
}

/** 程序线：evTarget 落在哪一段，就用哪一段的光圈下标。 */
function programLineIdx(evTarget) {
  return PROGRAM_LINE.find((entry) => evTarget <= entry.upTo).apertureIdx;
}

/**
 * P、S、A 挡在给定 ISO 下的自动参数（刻度下标）和越界判定。
 * 越界只看“需要的精确值”有没有超出端点半步，与取整后落在哪格无关。
 */
function autoPair(state, mode, isoValue, ecStops, ev100) {
  const evTarget = evTargetOf(isoValue, ecStops, ev100);
  const lastShutter = SHUTTER_VALUES.length - 1;
  if (mode === 'S') {
    // 快门是用户定的，算需要的光圈：N = √(t × 2^evTarget)
    const t = SHUTTERS[state.shutterIdx].v;
    const need = Math.sqrt(t * 2 ** evTarget);
    return {
      apertureIdx: nearestIndex(AP_VALUES, need),
      shutterIdx: state.shutterIdx,
      outOfRange: need < AP_VALUES[0] / HALF_STEP ? 'under'
        : need > AP_VALUES[AP_VALUES.length - 1] * HALF_STEP ? 'over' : null,
    };
  }
  if (mode === 'A') {
    // 光圈是用户定的，算需要的快门：t = N² / 2^evTarget
    const n = APERTURES[state.apertureIdx].v;
    const need = (n * n) / 2 ** evTarget;
    return {
      apertureIdx: state.apertureIdx,
      shutterIdx: nearestIndex(SHUTTER_VALUES, need),
      outOfRange: need > SHUTTER_VALUES[lastShutter] * HALF_STEP ? 'under'
        : need < SHUTTER_VALUES[0] / HALF_STEP ? 'over' : null,
    };
  }
  // P 挡：程序线定光圈，快门取需要的快门的最近刻度，最后叠加柔性程序偏移
  const apIdx0 = programLineIdx(evTarget);
  const n = APERTURES[apIdx0].v;
  const need = (n * n) / 2 ** evTarget;
  const shIdx0 = nearestIndex(SHUTTER_VALUES, need);
  return {
    apertureIdx: clampIdx(apIdx0 - state.programShift, APERTURES.length),
    shutterIdx: clampIdx(shIdx0 - state.programShift, SHUTTERS.length),
    outOfRange: need > SHUTTER_VALUES[lastShutter] * HALF_STEP ? 'under'
      : need < SHUTTER_VALUES[0] / HALF_STEP ? 'over' : null,
  };
}

/**
 * 柔性程序允许的偏移范围：不加偏移时程序线给出的光圈下标 a、快门下标 s，
 * 往开光圈方向最多到 min(a, s)，往收光圈方向最多到端点，见文件头公式。
 */
function programShiftRange(state, ecStops, ev100) {
  const evTarget = evTargetOf(ISOS[state.isoIdx].v, ecStops, ev100);
  const a = programLineIdx(evTarget);
  const n = APERTURES[a].v;
  const s = nearestIndex(SHUTTER_VALUES, (n * n) / 2 ** evTarget);
  return {
    max: Math.min(a, s),
    min: -Math.min(APERTURES.length - 1 - a, SHUTTERS.length - 1 - s),
  };
}

/** 新建相机状态。见文件头。 */
export function createCamera(init = {}) {
  const d = BODY.defaults;
  const mode = init.mode !== undefined ? init.mode : d.mode;
  if (!MODES.includes(mode)) throw new Error('未知曝光模式：' + mode);
  const apertureLabel = init.apertureLabel !== undefined ? init.apertureLabel : d.apertureLabel;
  const shutterLabel = init.shutterLabel !== undefined ? init.shutterLabel : d.shutterLabel;
  const apertureIdx = indexOfLabel(APERTURES, apertureLabel);
  const shutterIdx = indexOfLabel(SHUTTERS, shutterLabel);
  const isoValue = init.iso !== undefined ? init.iso : d.iso;
  const isoIdx = ISOS.findIndex((item) => item.v === isoValue);
  if (isoIdx < 0) throw new Error('档案里没有这个 ISO：' + isoValue);
  const ecSteps = init.ecSteps !== undefined ? init.ecSteps : d.ecSteps;
  if (!Number.isInteger(ecSteps) || ecSteps < EC_MIN || ecSteps > EC_MAX) {
    throw new Error('曝光补偿不在刻度里：' + ecSteps);
  }
  const metering = init.metering !== undefined ? init.metering : d.metering;
  if (!BODY.metering.some((item) => item.id === metering)) throw new Error('未知测光模式：' + metering);
  const autoIsoMinShutterLabel = init.autoIsoMinShutterLabel !== undefined
    ? init.autoIsoMinShutterLabel
    : d.autoIsoMinShutterLabel;
  return {
    mode,
    apertureIdx,
    shutterIdx,
    isoIdx,
    isoAuto: init.isoAuto !== undefined ? init.isoAuto : d.isoAuto,
    ec: ecSteps,
    metering,
    programShift: 0,
    autoIsoMinShutterIdx: indexOfLabel(SHUTTERS, autoIsoMinShutterLabel),
  };
}

/** 换挡。返回新状态，programShift 归零。未知挡位抛错。 */
export function setMode(state, mode) {
  if (!MODES.includes(mode)) throw new Error('未知曝光模式：' + mode);
  // 换挡后原来那挡的柔性程序组合失去意义，归零。
  return { ...state, mode, programShift: 0 };
}

/** 主指令拨盘。规则见文件头。dir 不是 +1 或 -1 时抛错。 */
export function rotateMainDial(state, dir, scene, held = {}) {
  if (dir !== 1 && dir !== -1) throw new Error('拨盘方向只能是 +1 或 -1：' + dir);
  // iso 和 ec 同时为真时按 iso 处理（文件头约定）。
  if (held.iso) return { ...state, isoIdx: stepped(state.isoIdx, dir, ISOS.length) };
  if (held.ec) return { ...state, ec: clamp(state.ec + dir, EC_MIN, EC_MAX) };
  if (state.mode === 'S' || state.mode === 'M') {
    return { ...state, shutterIdx: stepped(state.shutterIdx, dir, SHUTTERS.length) };
  }
  if (state.mode === 'P') {
    // 柔性程序：只在光圈和快门都不出刻度的范围里动，到头再转不变。
    const range = programShiftRange(state, state.ec / 3, scene.ev100);
    return { ...state, programShift: clamp(state.programShift + dir, range.min, range.max) };
  }
  // A 挡主拨盘无效。
  return { ...state };
}

/** 副指令拨盘。规则见文件头。dir 不是 +1 或 -1 时抛错。 */
export function rotateSubDial(state, dir, scene, held = {}) {
  if (dir !== 1 && dir !== -1) throw new Error('拨盘方向只能是 +1 或 -1：' + dir);
  if (held.iso) return { ...state, isoAuto: !state.isoAuto };
  if (held.ec) return { ...state, ec: clamp(state.ec + dir, EC_MIN, EC_MAX) };
  if (state.mode === 'A' || state.mode === 'M') {
    return { ...state, apertureIdx: stepped(state.apertureIdx, dir, APERTURES.length) };
  }
  // S、P 挡副拨盘无效。
  return { ...state };
}

/** 切换自动 ISO。 */
export function toggleIsoAuto(state) {
  return { ...state, isoAuto: !state.isoAuto };
}

/** 设置测光模式。未知模式抛错。 */
export function setMetering(state, metering) {
  if (!BODY.metering.some((item) => item.id === metering)) throw new Error('未知测光模式：' + metering);
  return { ...state, metering };
}

/** 给界面显示用的读数：{ mode, aperture, shutter, iso, apertureLabel, shutterLabel, isoLabel, ecSteps, ecLabel, metering, isoAuto } */
export function readout(state) {
  const aperture = APERTURES[state.apertureIdx];
  const shutter = SHUTTERS[state.shutterIdx];
  const iso = ISOS[state.isoIdx];
  return {
    mode: state.mode,
    aperture: aperture.v,
    shutter: shutter.v,
    iso: iso.v,
    apertureLabel: aperture.label,
    shutterLabel: shutter.label,
    isoLabel: iso.label,
    ecSteps: state.ec,
    ecLabel: formatThird(state.ec),
    metering: state.metering,
    isoAuto: state.isoAuto,
  };
}

/** 见文件头。 */
export function resolve(state, scene) {
  const ev100 = scene.ev100;
  const ecStops = state.ec / 3;
  let apertureIdx;
  let shutterIdx;
  let isoIdx = state.isoIdx;
  let outOfRange = null;
  let ecApplied;

  if (state.mode === 'M') {
    // M 挡光圈快门是用户定的，相机最多帮忙抬 ISO。
    apertureIdx = state.apertureIdx;
    shutterIdx = state.shutterIdx;
    if (state.isoAuto) {
      const n = APERTURES[apertureIdx].v;
      const t = SHUTTERS[shutterIdx].v;
      // 补偿在这里是正号：+1 EV 是“拍亮一挡”，所以需要更多增益。
      const neededIso = 100 * 2 ** (evOfSetting(n, t) - ev100 + ecStops);
      // 低于用户 ISO 不算越界，钳在用户 ISO；高于最高一级才算欠曝。
      isoIdx = Math.min(ISOS.length - 1, Math.max(state.isoIdx, nearestIndex(ISO_VALUES, neededIso)));
      outOfRange = neededIso > ISO_VALUES[ISO_VALUES.length - 1] * HALF_STEP ? 'under' : null;
      ecApplied = ecStops;
    } else {
      // 说明书：M 挡固定 ISO 时补偿只影响曝光指示，不起实际作用。
      ecApplied = 0;
    }
  } else if (state.isoAuto) {
    // 自动 ISO：从用户那一级往高试。光太多（over）时抬 ISO 只会更糟，停在这级；
    // 光不够（under）或快门慢过最小快门速度才值得往高试。
    let chosen = null;
    for (let i = state.isoIdx; i < ISOS.length && !chosen; i++) {
      const pair = autoPair(state, state.mode, ISOS[i].v, ecStops, ev100);
      const shutterOk = state.mode === 'S' || pair.shutterIdx <= state.autoIsoMinShutterIdx;
      if (pair.outOfRange === 'over' || (pair.outOfRange === null && shutterOk)) {
        chosen = pair;
        isoIdx = i;
      }
    }
    if (!chosen) {
      // 到最高一级还不满足：用最高一级，越界照这一级标记。
      chosen = autoPair(state, state.mode, ISOS[ISOS.length - 1].v, ecStops, ev100);
      isoIdx = ISOS.length - 1;
    }
    apertureIdx = chosen.apertureIdx;
    shutterIdx = chosen.shutterIdx;
    outOfRange = chosen.outOfRange;
    ecApplied = ecStops;
  } else {
    const pair = autoPair(state, state.mode, ISOS[state.isoIdx].v, ecStops, ev100);
    apertureIdx = pair.apertureIdx;
    shutterIdx = pair.shutterIdx;
    outOfRange = pair.outOfRange;
    ecApplied = ecStops;
  }

  const aperture = APERTURES[apertureIdx];
  const shutter = SHUTTERS[shutterIdx];
  const iso = ISOS[isoIdx];
  return {
    aperture: aperture.v,
    shutter: shutter.v,
    iso: iso.v,
    apertureLabel: aperture.label,
    shutterLabel: shutter.label,
    isoLabel: iso.label,
    // 越界时参数已钳在端点，指示照最终设定算，不在这里钳范围；界面上显示时才钳 ±5。
    meterStops: snapToThird(brightnessStops(aperture.v, shutter.v, iso.v, ev100) - ecStops),
    outOfRange,
    programShift: state.programShift,
    ecApplied,
  };
}

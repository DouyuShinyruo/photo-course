// 任务判定。【契约已冻结】由任务 T05 实现，验收标准是 tests/metrics.test.js 全过。
// 把一次拍摄的画面数据对照任务条件逐条判定。纯函数，不依赖 DOM。
// 凡是这里没写的行为都不要自己发明：先查 docs/EXECUTION.md，还没有就停下提问。
//
// ── ctx（调用方提供）─────────────────────────────────────────────────────────
//   {
//     shot: { mode, aperture, shutter, iso, ecSteps },   // shutter 单位秒
//     frame: {
//       lightStops, brightnessStops, noiseSigma,          // 挡；noiseSigma 与中灰同单位
//       shakePx, motionPx,
//       blurPx: { subject, background, far }              // 模糊半径，像素
//     },
//     stats: { clippedHigh, clippedLow },                 // 占比，0 到 1
//     regions: { 名称: { meanLuma } }                     // 0 到 1，可选
//   }
//
// ── 条件类型（缺省的字段用括号里的默认值）──────────────────────────────────────
//   type          字段                        通过条件
//   brightness    withinStops (0.67)        |frame.brightnessStops| ≤ withinStops
//   exposure      min, max                  min ≤ frame.brightnessStops ≤ max（缺的一端不限制）
//   light         minStops                  frame.lightStops ≥ minStops
//   noClipHigh    maxFraction (0.02)        stats.clippedHigh ≤ maxFraction
//   noClipLow     maxFraction (0.15)        stats.clippedLow ≤ maxFraction
//   luma          region, min, max          min ≤ regions[region].meanLuma ≤ max
//   subjectSharp  maxBlurPx (1.5)           max(frame.blurPx.subject, frame.motionPx, frame.shakePx) ≤ maxBlurPx
//   frozen        maxMotionPx (1.5)         frame.motionPx ≤ maxMotionPx
//   motionBlur    minMotionPx (6)           frame.motionPx ≥ minMotionPx
//   backgroundBlur minPx (4)                frame.blurPx.background ≥ minPx
//   deepFocus     maxPx (1)                 frame.blurPx.background ≤ maxPx
//   steady        maxPx (1.5)               frame.shakePx ≤ maxPx
//   noise         maxSigma (0.02)           frame.noiseSigma ≤ maxSigma
//   settings      mode, apertureMax, apertureMin, shutterMax, shutterMin, isoMax, isoMin
//                                           写到的项都要满足。shutterMax 是允许的最长时间（秒），
//                                           shutterMin 是允许的最短时间。
//
// 每个条件返回一条 { type, passed, value, target }：
//   value 是实际量（settings 类型返回一个对象），target 是阈值（原样带上字段）。
// 未知的 type、缺 ctx 数据、缺必填字段，都抛 Error，不要静默判为不通过。

/** conditions 是条件数组。返回 { passed, checks }。passed = 全部通过。checks 与 conditions 等长同序。 */
export function evaluateConditions(conditions, ctx) {
  if (!Array.isArray(conditions)) {
    throw new Error('evaluateConditions：conditions 必须是条件数组');
  }

  // 缺数据要抛错而不是判为不通过：界面上“数据没来”和“没达标”必须分得开。
  const needNumber = (container, key, name) => {
    const v = container == null ? undefined : container[key];
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error('缺少数据：' + name);
    return v;
  };
  // 条件里给的阈值必须是有限数字；没给的落到默认值，连默认值都没有的算缺必填字段。
  const threshold = (given, fallback, name) => {
    if (given === undefined) {
      if (typeof fallback !== 'number' || !Number.isFinite(fallback)) throw new Error('缺必填字段：' + name);
      return fallback;
    }
    if (typeof given !== 'number' || !Number.isFinite(given)) throw new Error('阈值不是数字：' + name);
    return given;
  };
  // exposure / luma 的端点写哪边查哪边，没写的一边不限制。
  const optionalThreshold = (given, name) => {
    if (given === undefined) return undefined;
    if (typeof given !== 'number' || !Number.isFinite(given)) throw new Error('阈值不是数字：' + name);
    return given;
  };
  const inRange = (value, min, max) => (min === undefined || value >= min) && (max === undefined || value <= max);
  const rangeTarget = (target, min, max) => {
    if (min !== undefined) target.min = min;
    if (max !== undefined) target.max = max;
    return target;
  };

  const frame = () => {
    if (ctx == null || ctx.frame == null) throw new Error('缺少数据：ctx.frame');
    return ctx.frame;
  };
  const blurPx = () => {
    const f = frame();
    if (f.blurPx == null) throw new Error('缺少数据：ctx.frame.blurPx');
    return f.blurPx;
  };
  const stats = () => {
    if (ctx == null || ctx.stats == null) throw new Error('缺少数据：ctx.stats');
    return ctx.stats;
  };
  const shot = () => {
    if (ctx == null || ctx.shot == null) throw new Error('缺少数据：ctx.shot');
    return ctx.shot;
  };

  const check = (cond) => {
    if (cond == null || typeof cond !== 'object') {
      throw new Error('条件必须是对象：' + String(cond));
    }
    switch (cond.type) {
      case 'brightness': {
        const withinStops = threshold(cond.withinStops, CONDITION_DEFAULTS.brightness.withinStops, 'brightness.withinStops');
        const value = needNumber(frame(), 'brightnessStops', 'frame.brightnessStops');
        return { type: cond.type, passed: Math.abs(value) <= withinStops, value, target: { withinStops } };
      }
      case 'exposure': {
        const min = optionalThreshold(cond.min, 'exposure.min');
        const max = optionalThreshold(cond.max, 'exposure.max');
        const value = needNumber(frame(), 'brightnessStops', 'frame.brightnessStops');
        return { type: cond.type, passed: inRange(value, min, max), value, target: rangeTarget({}, min, max) };
      }
      case 'light': {
        const minStops = threshold(cond.minStops, undefined, 'light.minStops');
        const value = needNumber(frame(), 'lightStops', 'frame.lightStops');
        return { type: cond.type, passed: value >= minStops, value, target: { minStops } };
      }
      case 'noClipHigh': {
        const maxFraction = threshold(cond.maxFraction, CONDITION_DEFAULTS.noClipHigh.maxFraction, 'noClipHigh.maxFraction');
        const value = needNumber(stats(), 'clippedHigh', 'stats.clippedHigh');
        return { type: cond.type, passed: value <= maxFraction, value, target: { maxFraction } };
      }
      case 'noClipLow': {
        const maxFraction = threshold(cond.maxFraction, CONDITION_DEFAULTS.noClipLow.maxFraction, 'noClipLow.maxFraction');
        const value = needNumber(stats(), 'clippedLow', 'stats.clippedLow');
        return { type: cond.type, passed: value <= maxFraction, value, target: { maxFraction } };
      }
      case 'luma': {
        if (typeof cond.region !== 'string' || cond.region === '') throw new Error('缺必填字段：luma.region');
        if (ctx == null || ctx.regions == null || ctx.regions[cond.region] == null) {
          throw new Error('缺少数据：regions.' + cond.region);
        }
        const min = optionalThreshold(cond.min, 'luma.min');
        const max = optionalThreshold(cond.max, 'luma.max');
        const value = needNumber(ctx.regions[cond.region], 'meanLuma', 'regions.' + cond.region + '.meanLuma');
        return {
          type: cond.type,
          passed: inRange(value, min, max),
          value,
          target: rangeTarget({ region: cond.region }, min, max),
        };
      }
      case 'subjectSharp': {
        const maxBlurPx = threshold(cond.maxBlurPx, CONDITION_DEFAULTS.subjectSharp.maxBlurPx, 'subjectSharp.maxBlurPx');
        const f = frame();
        // 主体要同时躲开景深糊、运动糊、抖动糊，三者的最大值才算主体的糊量。
        const value = Math.max(
          needNumber(blurPx(), 'subject', 'frame.blurPx.subject'),
          needNumber(f, 'motionPx', 'frame.motionPx'),
          needNumber(f, 'shakePx', 'frame.shakePx'),
        );
        return { type: cond.type, passed: value <= maxBlurPx, value, target: { maxBlurPx } };
      }
      case 'frozen': {
        const maxMotionPx = threshold(cond.maxMotionPx, CONDITION_DEFAULTS.frozen.maxMotionPx, 'frozen.maxMotionPx');
        const value = needNumber(frame(), 'motionPx', 'frame.motionPx');
        return { type: cond.type, passed: value <= maxMotionPx, value, target: { maxMotionPx } };
      }
      case 'motionBlur': {
        const minMotionPx = threshold(cond.minMotionPx, CONDITION_DEFAULTS.motionBlur.minMotionPx, 'motionBlur.minMotionPx');
        const value = needNumber(frame(), 'motionPx', 'frame.motionPx');
        return { type: cond.type, passed: value >= minMotionPx, value, target: { minMotionPx } };
      }
      case 'backgroundBlur': {
        const minPx = threshold(cond.minPx, CONDITION_DEFAULTS.backgroundBlur.minPx, 'backgroundBlur.minPx');
        const value = needNumber(blurPx(), 'background', 'frame.blurPx.background');
        return { type: cond.type, passed: value >= minPx, value, target: { minPx } };
      }
      case 'deepFocus': {
        const maxPx = threshold(cond.maxPx, CONDITION_DEFAULTS.deepFocus.maxPx, 'deepFocus.maxPx');
        const value = needNumber(blurPx(), 'background', 'frame.blurPx.background');
        return { type: cond.type, passed: value <= maxPx, value, target: { maxPx } };
      }
      case 'steady': {
        const maxPx = threshold(cond.maxPx, CONDITION_DEFAULTS.steady.maxPx, 'steady.maxPx');
        const value = needNumber(frame(), 'shakePx', 'frame.shakePx');
        return { type: cond.type, passed: value <= maxPx, value, target: { maxPx } };
      }
      case 'noise': {
        const maxSigma = threshold(cond.maxSigma, CONDITION_DEFAULTS.noise.maxSigma, 'noise.maxSigma');
        const value = needNumber(frame(), 'noiseSigma', 'frame.noiseSigma');
        return { type: cond.type, passed: value <= maxSigma, value, target: { maxSigma } };
      }
      case 'settings': {
        const s = shot();
        const target = {};
        const value = {};
        let passed = true;
        if (cond.mode !== undefined) {
          if (typeof cond.mode !== 'string') throw new Error('settings.mode 不是字符串');
          if (typeof s.mode !== 'string') throw new Error('缺少数据：shot.mode');
          target.mode = cond.mode;
          value.mode = s.mode;
          passed = value.mode === cond.mode;
        }
        // 快门用秒比较：shutterMax 是允许的最长时间，shutterMin 是允许的最短时间。
        if (cond.apertureMax !== undefined || cond.apertureMin !== undefined) {
          value.aperture = needNumber(s, 'aperture', 'shot.aperture');
          const min = optionalThreshold(cond.apertureMin, 'settings.apertureMin');
          const max = optionalThreshold(cond.apertureMax, 'settings.apertureMax');
          if (min !== undefined) target.apertureMin = min;
          if (max !== undefined) target.apertureMax = max;
          passed = passed && inRange(value.aperture, min, max);
        }
        if (cond.shutterMax !== undefined || cond.shutterMin !== undefined) {
          value.shutter = needNumber(s, 'shutter', 'shot.shutter');
          const min = optionalThreshold(cond.shutterMin, 'settings.shutterMin');
          const max = optionalThreshold(cond.shutterMax, 'settings.shutterMax');
          if (min !== undefined) target.shutterMin = min;
          if (max !== undefined) target.shutterMax = max;
          passed = passed && inRange(value.shutter, min, max);
        }
        if (cond.isoMax !== undefined || cond.isoMin !== undefined) {
          value.iso = needNumber(s, 'iso', 'shot.iso');
          const min = optionalThreshold(cond.isoMin, 'settings.isoMin');
          const max = optionalThreshold(cond.isoMax, 'settings.isoMax');
          if (min !== undefined) target.isoMin = min;
          if (max !== undefined) target.isoMax = max;
          passed = passed && inRange(value.iso, min, max);
        }
        return { type: cond.type, passed, value, target };
      }
      default:
        throw new Error('未知条件类型：' + String(cond.type));
    }
  };

  const checks = conditions.map(check);
  return { passed: checks.every((c) => c.passed), checks };
}

/** mission 是 { id, title, conditions }。返回 { id, title, passed, checks }。 */
export function evaluateMission(mission, ctx) {
  if (mission == null || typeof mission !== 'object') {
    throw new Error('evaluateMission：mission 必须是对象');
  }
  const result = evaluateConditions(mission.conditions, ctx);
  return { id: mission.id, title: mission.title, passed: result.passed, checks: result.checks };
}

/** 条件类型的默认值表，给界面显示用。键是 type，值是 { 字段: 默认值 }。 */
export const CONDITION_DEFAULTS = Object.freeze({
  brightness: Object.freeze({ withinStops: 0.67 }),
  exposure: Object.freeze({}),
  light: Object.freeze({}),
  noClipHigh: Object.freeze({ maxFraction: 0.02 }),
  noClipLow: Object.freeze({ maxFraction: 0.15 }),
  luma: Object.freeze({}),
  subjectSharp: Object.freeze({ maxBlurPx: 1.5 }),
  frozen: Object.freeze({ maxMotionPx: 1.5 }),
  motionBlur: Object.freeze({ minMotionPx: 6 }),
  backgroundBlur: Object.freeze({ minPx: 4 }),
  deepFocus: Object.freeze({ maxPx: 1 }),
  steady: Object.freeze({ maxPx: 1.5 }),
  noise: Object.freeze({ maxSigma: 0.02 }),
  settings: Object.freeze({}),
});

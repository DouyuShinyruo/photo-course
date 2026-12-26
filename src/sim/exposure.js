// 曝光数学。纯函数，不依赖 DOM，Node 和浏览器都能跑。
//
// 符号约定（全项目统一）：挡（stop）为正 = 更亮 / 进光更多 / 过曝方向。
//
// 三个核心量：
//   evOfSetting(N, t)          = log2(N² / t)，一组光圈快门“适合”的场景曝光值（ISO 100 口径）
//   进光量 lightStops          = ev100Scene − evOfSetting(N, t)，与 ISO 无关
//   亮度   brightnessStops     = lightStops + log2(ISO / 100)，0 表示恰当
// 所以：提高 ISO 只改亮度，不改进光量；缩小光圈两者各减一挡。这是“水桶”比喻的数学版。

const LN2 = Math.LN2;

export const log2 = (x) => Math.log(x) / LN2;
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** 取到最近的 1/3 挡，并把 -0 归一成 0。 */
export function snapToThird(stops) {
  const v = Math.round(stops * 3) / 3;
  return v === 0 ? 0 : v;
}

// ---------- 曝光值 ----------

export function evOfSetting(aperture, shutterSeconds) {
  return 2 * log2(aperture) - log2(shutterSeconds);
}

/** 同上，但按 ISO 折算：这组设定在给定 ISO 下适合的场景 EV100。 */
export function ev100OfSetting(aperture, shutterSeconds, iso) {
  return evOfSetting(aperture, shutterSeconds) - log2(iso / 100);
}

/** 进光量（挡）：相对“ISO 100 下正确曝光”所需的量。正 = 偏多。 */
export function lightStops(aperture, shutterSeconds, ev100Scene) {
  return ev100Scene - evOfSetting(aperture, shutterSeconds);
}

/** 亮度（挡）：0 恰当，正 过曝，负 欠曝。 */
export function brightnessStops(aperture, shutterSeconds, iso, ev100Scene) {
  return lightStops(aperture, shutterSeconds, ev100Scene) + log2(iso / 100);
}

/** 给定光圈和目标曝光值，需要的快门时间（秒）。 */
export function shutterForEv(aperture, ev) {
  return (aperture * aperture) / 2 ** ev;
}

/** 给定快门和目标曝光值，需要的光圈 f 数。 */
export function apertureForEv(shutterSeconds, ev) {
  return Math.sqrt(shutterSeconds * 2 ** ev);
}

/** 在数值数组里找几何意义上最接近 x 的下标（按比值的 log2 距离）。 */
export function nearestIndex(values, x) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < values.length; i++) {
    const d = Math.abs(log2(values[i] / x));
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

// ---------- 色调曲线 ----------
// 场景亮度 x 以中灰为 1。输出是显示用的线性亮度：中灰 → 0.18，whiteStops 挡以上 → 1。
// 曲线三段：黑点以下为 0；黑点到 kneeStops 是线性段；kneeStops 到 whiteStops 是肩部
// （三次贝塞尔，在拐点处斜率连续，到白点时斜率为 0）。黑点随 ISO 升高而上移。

export const TONE = Object.freeze({
  whiteStops: 2.5,
  kneeStops: 1.5,
  shadowStops: 5.5,
  shadowSoftStops: 0.5,
  isoFloorStopsPerStop: 0.55,
  minShadowStops: 1.5,
  midGrayLinear: 0.18,
});

const curveCache = new Map();

function curve(shadowStops) {
  const key = Math.round(shadowStops * 24) / 24;
  let c = curveCache.get(key);
  if (c) return c;
  const { whiteStops, kneeStops, midGrayLinear } = TONE;
  const lKnee = midGrayLinear * 2 ** kneeStops;
  const du = (whiteStops - kneeStops) / 3;
  c = {
    shadow: key,
    lKnee,
    p0: [kneeStops, lKnee],
    p1: [kneeStops + du, lKnee + midGrayLinear * LN2 * 2 ** kneeStops * du],
    p2: [whiteStops - (whiteStops - kneeStops) * 0.2, 1],
    p3: [whiteStops, 1],
  };
  curveCache.set(key, c);
  return c;
}

function bez(p0, p1, p2, p3, t) {
  const m = 1 - t;
  return m * m * m * p0 + 3 * m * m * t * p1 + 3 * m * t * t * p2 + t * t * t * p3;
}

function solveT(c, axis, value) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const t = (lo + hi) / 2;
    if (bez(c.p0[axis], c.p1[axis], c.p2[axis], c.p3[axis], t) < value) lo = t;
    else hi = t;
  }
  return (lo + hi) / 2;
}

/** ISO 升高后黑点上移：中灰到纯黑还剩几挡。 */
export function shadowStopsForIso(iso) {
  const above = Math.max(0, log2(iso / 100));
  return Math.max(TONE.minShadowStops, TONE.shadowStops - TONE.isoFloorStopsPerStop * above);
}

/** 场景亮度（中灰 = 1）→ 显示线性亮度（0..1）。 */
export function toneCurve(x, shadowStops = TONE.shadowStops) {
  if (!(x > 0)) return 0;
  const c = curve(shadowStops);
  const u = log2(x);
  const ub = -c.shadow;
  if (u <= ub) return 0;
  let l;
  if (u <= TONE.kneeStops) {
    l = TONE.midGrayLinear * x;
    const w = (u - ub) / TONE.shadowSoftStops;
    if (w < 1) l *= w * w * (3 - 2 * w);
  } else if (u >= TONE.whiteStops) {
    l = 1;
  } else {
    l = bez(c.p0[1], c.p1[1], c.p2[1], c.p3[1], solveT(c, 0, u));
  }
  return clamp(l, 0, 1);
}

/** toneCurve 的逆：显示线性亮度 → 场景亮度。用来把一张照片还原成场景数据。 */
export function toneCurveInverse(l, shadowStops = TONE.shadowStops) {
  if (!(l > 0)) return 0;
  const c = curve(shadowStops);
  if (l >= 1) return 2 ** TONE.whiteStops;
  if (l >= c.lKnee) return 2 ** bez(c.p0[0], c.p1[0], c.p2[0], c.p3[0], solveT(c, 1, l));
  return l / TONE.midGrayLinear;
}

/**
 * 生成色调曲线查找表。逐像素渲染时必须用它，不要直接调用 toneCurve。
 * 返回的对象有 eval(x) 方法，结果与 toneCurve 的误差小于 0.002。
 */
export function buildToneLut(shadowStops = TONE.shadowStops, step = 1 / 48) {
  const uMin = -Math.ceil(shadowStops) - 1;
  const uMax = TONE.whiteStops;
  const n = Math.ceil((uMax - uMin) / step) + 1;
  const lut = new Float32Array(n);
  for (let i = 0; i < n; i++) lut[i] = toneCurve(2 ** (uMin + i * step), shadowStops);
  return {
    uMin,
    step,
    lut,
    eval(x) {
      if (!(x > 0)) return 0;
      const u = log2(x);
      if (u <= uMin) return 0;
      const f = (u - uMin) / step;
      if (f >= n - 1) return 1;
      const i = Math.floor(f);
      return lut[i] + (lut[i + 1] - lut[i]) * (f - i);
    },
  };
}

// ---------- 噪点 ----------
// 噪点来自进光少：光子数越少，相对起伏越大。ISO 只是把这个起伏放大到看得见。

// readNoise 是基础 ISO 下的读出噪声底（相对中灰）。0.003 让 ISO 100 的深色区域保持干净；
// 调到 0.01 会让阴影在基础 ISO 下就出现明显颗粒。
export const NOISE = Object.freeze({ lightScale: 4096, readNoise: 0.003 });

/** 光子数的代理值：由场景亮度和进光量决定。 */
export function photons(radiance, lightStopsValue) {
  return NOISE.lightScale * radiance * 2 ** lightStopsValue;
}

/**
 * 噪点标准差，单位与 x 相同（中灰 = 1）。
 * x 是加过 ISO 增益后的显示前亮度；photonsValue 是对应像素的光子数代理值。
 */
export function noiseSigma(x, photonsValue, iso) {
  const shot = photonsValue > 0 ? x / Math.sqrt(photonsValue) : 0;
  const read = NOISE.readNoise * 2 ** (0.5 * Math.max(0, log2(iso / 100)));
  return Math.hypot(shot, read);
}

// ---------- 颜色 ----------

export function linearToSrgb(l) {
  return l <= 0 ? 0 : l >= 1 ? 1 : l <= 0.0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - 0.055;
}

export function srgbToLinear(v) {
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

// ---------- 显示格式 ----------

/** 三分之一挡步数 → 尼康风格的文本：0、+0.3、+0.7、+1、-1.3 */
export function formatThird(steps) {
  if (steps === 0) return '0';
  const sign = steps < 0 ? '-' : '+';
  const a = Math.abs(steps);
  const frac = a % 3;
  return sign + Math.floor(a / 3) + (frac === 1 ? '.3' : frac === 2 ? '.7' : '');
}

// ---------- 随机数 ----------
// 固定种子的伪随机数。同一画面每次渲染结果一致，测试才可重复。

export function createRng(seed) {
  let a = (seed >>> 0) || 1;
  function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function gaussian() {
    let u = 0;
    while (u === 0) u = next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
  }
  return { next, gaussian };
}

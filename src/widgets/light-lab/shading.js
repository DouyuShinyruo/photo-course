// 用光实验室的光照计算。【重做 R20，docs/STAGES-2-6.md 11.3】
// 纯函数，不碰 DOM，Node 里也能跑（tests/widgets.test.js 的 R-20-01 到 R-20-03）。
// 光线方向只在这一个文件里定义：测试走 shade()，画面（render.js）走 lightDirection() 和 lambert()，两边不会算岔。
//
// ── 坐标和方向 ──────────────────────────────────────────────────────────────
//   x 向右，y 向上，z 朝向观者。
//   azimuth   方位角，单位是度。0° 顺光（灯在观者身后，从被照的点指向灯的方向是 (0, 0, 1)），
//             90° 右侧光 (1, 0, 0)，180° 逆光 (0, 0, −1)，270° 左侧光 (−1, 0, 0)。负数和超过 360 的先折回 0 到 360。
//   elevation 高度角，单位是度。0° 平光，90° 顶光 (0, 1, 0)。
//   lightDirection(azimuth, elevation) → [x, y, z]   从被照的点指向灯的单位向量（标准球坐标）。
//   lambert(nx, ny, nz, lx, ly, lz, power)           power × max(0, n · l)，不出负数。l 是事先算好的单位向量，给逐像素的渲染省三角函数。
//   shade(nx, ny, nz, light)                         和 lambert 一样，light 是 { azimuth, elevation, power }。
//
// ── 软硬和光位 ──────────────────────────────────────────────────────────────
//   softnessOf(size)        软硬只看光源大小：clamp(size × 2, 0, 1)。只管影子的边缘，不管物体受光的明暗。
//   hardnessOf(softness)    → 'hard' | 'mid' | 'soft'。不到 0.33 是硬，不到 0.66 是中，其余是软。
//   positionOf(azimuth)     → 'front' | 'right' | 'back' | 'left' | 'between'。
//                           四个正方向各 ±30°（含端点）以内是那个光位，其余是过渡光位。
//
// ── 颜色 ────────────────────────────────────────────────────────────────────
//   lightColor(warmth)      → [r, g, b]，0 到 1。0 是中性白，1 偏暖（大约 4500 K 的橙），−1 偏冷（大约 8000 K 的蓝）。

const DEG = Math.PI / 180;

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** 把任意角度折回 0 到 360（不含 360）。不是有限数时当 0。 */
export function normalizeAngle(a) {
  const v = Number(a);
  if (!Number.isFinite(v)) return 0;
  const r = v % 360;
  return r < 0 ? r + 360 : r;
}

export function softnessOf(size) {
  const s = Number(size);
  if (!Number.isFinite(s)) return 0;
  return clamp(s * 2, 0, 1);
}

export function hardnessOf(softness) {
  const s = Number(softness);
  if (!Number.isFinite(s)) return 'hard';
  return s < 0.33 ? 'hard' : s < 0.66 ? 'mid' : 'soft';
}

const POSITIONS = [
  ['front', 0],
  ['right', 90],
  ['back', 180],
  ['left', 270],
];

export function positionOf(azimuth) {
  const a = normalizeAngle(azimuth);
  for (let i = 0; i < POSITIONS.length; i++) {
    const d = Math.abs(a - POSITIONS[i][1]);
    if (Math.min(d, 360 - d) <= 30) return POSITIONS[i][0];
  }
  return 'between';
}

/** 从被照的点指向灯的单位向量。高度角夹在 0 到 90 之间（灯不在桌面以下）。 */
export function lightDirection(azimuth, elevation) {
  const a = normalizeAngle(azimuth) * DEG;
  const el = Number(elevation);
  const e = (Number.isFinite(el) ? clamp(el, 0, 90) : 0) * DEG;
  const c = Math.cos(e);
  return [Math.sin(a) * c, Math.sin(e), Math.cos(a) * c];
}

export function lambert(nx, ny, nz, lx, ly, lz, power) {
  const d = nx * lx + ny * ly + nz * lz;
  const p = Number.isFinite(power) ? power : 1;
  return d > 0 ? p * d : 0;
}

export function shade(nx, ny, nz, light) {
  const src = light || {};
  const [lx, ly, lz] = lightDirection(src.azimuth, src.elevation);
  return lambert(nx, ny, nz, lx, ly, lz, src.power);
}

const WARM = [1.0, 0.8, 0.6];
const COOL = [0.76, 0.87, 1.0];

/** 光的颜色。两端都取比白色略暗一点的 tint，这样冷暖拉到头时亮度只掉一点，不至于糊成一片。 */
export function lightColor(warmth) {
  const w = Number(warmth);
  const t = Number.isFinite(w) ? clamp(w, -1, 1) : 0;
  const to = t >= 0 ? WARM : COOL;
  const k = Math.abs(t);
  return [1 + (to[0] - 1) * k, 1 + (to[1] - 1) * k, 1 + (to[2] - 1) * k];
}

// 用光实验室的画面。【重做 R20，docs/STAGES-2-6.md 11.3】
// 纯函数，不碰 DOM，Node 里也能跑（量渲染耗时、出截图看）。逐像素发一条光线：桌面上一个球、一个圆柱，
// 相机从斜上方看过去（四分之三视角）。明暗只用 shading.js 的 lambert()，方向和 shade() 同出一个 lightDirection()。
//
//   renderScene(data, params) → { subjectLuma, shadowLuma, backgroundLuma }
//     data    RGBA 的字节数组（ImageData.data），长 VIEW_W × VIEW_H × 4
//     params  { azimuth, elevation, power, warmth, fill, softness }
//
// ── 三个亮度的定义（都从写好的画布像素上量，0 到 1，保留 3 位小数）──────────────
//   luma 的口径和 src/sim/histogram.js 一样：round(0.2126 R + 0.7152 G + 0.0722 B) / 255。
//   物体轮廓和影子边缘做了抗锯齿的像素（混了两种颜色）不算进去。
//   subjectLuma     球和圆柱的像素的平均亮度。
//   shadowLuma      桌面上落在影子里的像素（主光被球或圆柱挡住一半以上）的平均亮度。
//                   一个这样的像素都看不到时（顶光，影子藏在物体底下），取“桌面完全照不到主光”时的亮度。
//   backgroundLuma  墙的像素的平均亮度，也就是桌面以外的背景。桌沿和桌子下面的地面两边都不算。
//
// ── 光照 ────────────────────────────────────────────────────────────────────
//   颜色 = 固有色 ×（环境光 + 主光 × 光色 × 透过率 + 反光板 × 反光色），加一点高光，再过一条高光肩和 sRGB 伽马。
//   主光   朗伯：power × max(0, n · l)。平面（桌面、墙、桌沿）的法线处处一样，主光每一帧只算一次。
//   影子   从被照的点朝灯发一条线，量它离球 / 圆柱的表面有多远。灯有大小（角半径随 softness 变），
//          所以影子离物体越远边缘越糊；softness 只进这一项，物体受光的明暗和它无关。主光照不到的面不算影子。
//   反光板 在主光的对面、贴着桌面（高度 18°）。fill 越大越亮，只往背光的那半边加光，不动主光。

import { clamp, lambert, lightColor, lightDirection, softnessOf } from './shading.js';

export const VIEW_W = 360;
export const VIEW_H = 270;
const N = VIEW_W * VIEW_H;

const sqrt = Math.sqrt;
const DEG = Math.PI / 180;
const EPS = 1e-4;

// ── 场景。单位是球的半径，桌面是 y = 0，x 向右，y 向上，z 朝向观者 ──────────
const SPH_X = -1.2;
const SPH_Y = 1;
const SPH_Z = -0.3;
const CYL_X = 1.25;
const CYL_Z = -0.55;
const CYL_R = 0.64;
const CYL_R2 = CYL_R * CYL_R;
const CYL_H = 2.5;
const WALL_Z = -5.25; // 墙在物体后面；桌面从墙根一直伸到桌沿
const NEAR_Z = 2.3; // 桌沿
const THICK = 0.45; // 桌面板的厚度

// 相机：正对物体、从斜上方看。取景时给四个方向的影子都留了地方，桌沿露在画面最下面一条。
const PITCH = 30;
const DIST = 9.2;
const FOV = 36;
const TARGET_Y = 0.9;
const TARGET_Z = -0.45;

// ── 光照常数（线性空间）──────────────────────────────────────────────────
const AMBIENT = 0.02; // 环境光。逆光时主体只剩这一点，够压成暗轮廓
const WALL_AMBIENT = 0.26; // 墙另有一点房间光：逆光时背景仍是亮的，主体才是暗轮廓
const SIDE_AMBIENT = 0.2; // 桌沿的立面朝着观者和房间，背光时也得看得出是一条深色的桌边，不能是黑的
const FLOOR_AMBIENT = 0.05;
const FILL_ELEVATION = 18; // 反光板立在桌面上，光从很低的角度回来
const FILL_GAIN = 0.95;
const SPECULAR = 0.06;
const LIGHT_RADIUS_MAX = 0.28; // 光源的角半径（弧度），softness 到 1 时这么大

// 固有色，写成屏幕上的颜色再转成线性
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const linear = (r, g, b) => [toLinear(r), toLinear(g), toLinear(b)];
const [SPH_AR, SPH_AG, SPH_AB] = linear(0.78, 0.78, 0.76); // 浅灰
const [CYL_AR, CYL_AG, CYL_AB] = linear(0.72, 0.62, 0.52); // 暖灰
const [TABLE_AR, TABLE_AG, TABLE_AB] = linear(0.66, 0.58, 0.48);
const [SIDE_AR, SIDE_AG, SIDE_AB] = linear(0.45, 0.36, 0.27); // 深一点的木色，桌沿
const [WALL_AR, WALL_AG, WALL_AB] = linear(0.86, 0.87, 0.88);
const [FLOOR_AR, FLOOR_AG, FLOOR_AB] = linear(0.28, 0.27, 0.26);

// ── 色调曲线查表：线性值 → 高光肩 → sRGB。范围 0 到 4，再高封顶 ─────────────
const TONE_N = 65536;
const TONE_SCALE = 16384;
const TONE = new Float32Array(TONE_N);
for (let i = 0; i < TONE_N; i++) {
  const x = i / TONE_SCALE;
  const y = x <= 0.8 ? x : 0.8 + 0.2 * (1 - Math.exp(-(x - 0.8) / 0.2));
  TONE[i] = y <= 0.0031308 ? 12.92 * y : 1.055 * Math.pow(y, 1 / 2.4) - 0.055;
}
function tone(x) {
  const i = (x * TONE_SCALE) | 0;
  return i >= TONE_N ? 1 : TONE[i];
}
/** 三个 0 到 255 的通道值的编码亮度，0 到 1。口径同 src/sim/histogram.js。 */
function lumaOf(r, g, b) {
  return Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}
function round3(v) {
  return Math.round(v * 1000) / 1000;
}

// ── 相机。相机在 x = 0 的竖直平面上，所以光线的 x 分量就是屏幕横坐标 ──────────
const CAM_FY = -Math.sin(PITCH * DEG);
const CAM_FZ = -Math.cos(PITCH * DEG);
const CAM_OY = TARGET_Y - CAM_FY * DIST;
const CAM_OZ = TARGET_Z - CAM_FZ * DIST;
const CAM_UY = -CAM_FZ; // up = right × forward，right = (1, 0, 0)
const CAM_UZ = CAM_FY;
const TAN_V = Math.tan((FOV * DEG) / 2);
const TAN_H = (TAN_V * VIEW_W) / VIEW_H;

/** 世界坐标 → 屏幕像素坐标（左上角是原点）。只在一开始算物体占画面哪一块时用。 */
function project(px, py, pz) {
  const vy = py - CAM_OY;
  const vz = pz - CAM_OZ;
  const depth = vy * CAM_UZ - vz * CAM_UY; // 沿视线方向的深度
  const sy = (vy / depth - CAM_FY) / CAM_UY;
  return [(((px / depth) / TAN_H + 1) * VIEW_W) / 2 - 0.5, ((1 - sy / TAN_V) * VIEW_H) / 2 - 0.5];
}

// 物体在画面里的外接框：球的外接立方体和圆柱的外接长方体，八个角投影出来取范围。
// 框以外的像素不必和球、圆柱求交。框比物体略大，抗锯齿多出来的样本也落在里面。
const OBJ = (() => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const take = (x, y, z) => {
    const [sx, sy] = project(x, y, z);
    minX = Math.min(minX, sx);
    maxX = Math.max(maxX, sx);
    minY = Math.min(minY, sy);
    maxY = Math.max(maxY, sy);
  };
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) for (const dz of [-1, 1]) take(SPH_X + dx, SPH_Y + dy, SPH_Z + dz);
  for (const dx of [-CYL_R, CYL_R]) for (const y of [0, CYL_H]) for (const dz of [-CYL_R, CYL_R]) take(CYL_X + dx, y, CYL_Z + dz);
  return {
    x0: Math.max(0, Math.floor(minX) - 3),
    x1: Math.min(VIEW_W - 1, Math.ceil(maxX) + 3),
    y0: Math.max(0, Math.floor(minY) - 3),
    y1: Math.min(VIEW_H - 1, Math.ceil(maxY) + 3),
  };
})();
// 墙根（桌面和墙的交线）在哪一行。这一行以上只可能打到墙和物体
const JUNCTION_Y = Math.max(0, Math.floor(project(0, 0, WALL_Z)[1]) - 2);

const FLAG_OBJECTS = 1; // 这个像素可能打到球或圆柱
const FLAG_TABLE = 2; // 这个像素可能打到桌面
function flagsAt(x, y) {
  let f = 0;
  if (y >= OBJ.y0 && y <= OBJ.y1 && x >= OBJ.x0 && x <= OBJ.x1) f |= FLAG_OBJECTS;
  if (y >= JUNCTION_Y) f |= FLAG_TABLE;
  return f;
}

// 每个像素取 4 个样本的位置：中心一个，抗锯齿时再补 3 个。按行列事先算好光线方向（没有归一化）的三个分量
const OFF_X = [0, -0.333, 0.333, 0];
const OFF_Y = [0, -0.333, -0.333, 0.333];
const SAMPLES = OFF_X.map((ox, k) => {
  const sx = new Float32Array(VIEW_W);
  const vy = new Float32Array(VIEW_H);
  const vz = new Float32Array(VIEW_H);
  for (let x = 0; x < VIEW_W; x++) sx[x] = (((x + ox + 0.5) * 2) / VIEW_W - 1) * TAN_H;
  for (let y = 0; y < VIEW_H; y++) {
    const sy = (1 - ((y + OFF_Y[k] + 0.5) * 2) / VIEW_H) * TAN_V;
    vy[y] = CAM_FY + sy * CAM_UY;
    vz[y] = CAM_FZ + sy * CAM_UZ;
  }
  return { sx, vy, vz };
});

// 每个像素的分类（1 桌面，2 球，3 桌沿，4 圆柱，5 桌下的地面，6 墙）、遮蔽度（0 到 255）和
// 编码亮度（0 到 255）打包成一个整数：找边缘、量亮度都只读它一次。
// 重用同一块内存，免得每帧都申请；多出来的最后一格（第 N 格）不在画面里，补采样时借来放临时的结果。
const KEY = new Uint32Array(N + 1);
const MARK = new Uint8Array(N); // 轮廓或影子边缘，要多采几个样本
const OUT = new Float32Array(3); // trace() 算出的颜色（屏幕空间，0 到 1）

// 相机到球心、圆柱轴线的向量的长度平方（求交公式里不变的部分）
const OC_SPH = SPH_X * SPH_X + (CAM_OY - SPH_Y) * (CAM_OY - SPH_Y) + (CAM_OZ - SPH_Z) * (CAM_OZ - SPH_Z);
const OC_CYL = CYL_X * CYL_X + (CAM_OZ - CYL_Z) * (CAM_OZ - CYL_Z);

/** 画一帧，量出三个亮度。见文件头。 */
export function renderScene(data, params) {
  if (!data || data.length !== N * 4) throw new Error(`renderScene：像素数组要长 ${N * 4}`);
  const p = params || {};
  const soft = p.softness === undefined ? softnessOf(p.size) : clamp(Number(p.softness) || 0, 0, 1);
  const warmth = clamp(Number(p.warmth) || 0, -1, 1);
  const fill = clamp(Number(p.fill) || 0, 0, 1);
  const power = clamp(Number.isFinite(Number(p.power)) ? Number(p.power) : 1, 0.4, 1.6);
  const az = Number(p.azimuth) || 0;
  const el = Number(p.elevation) || 0;

  // ── 这一帧不变的光 ──
  const [lx, ly, lz] = lightDirection(az, el);
  const [flx, fly, flz] = lightDirection(az + 180, FILL_ELEVATION);
  const fillK = fill * FILL_GAIN;
  const rho = LIGHT_RADIUS_MAX * soft * soft;
  const [lcR, lcG, lcB] = lightColor(warmth);
  // 反光板是白的，弹回来的光比主光中性一点
  const fcR = 0.5 + 0.5 * lcR;
  const fcG = 0.5 + 0.5 * lcG;
  const fcB = 0.5 + 0.5 * lcB;
  // 平面的主光：法线处处一样，只算一次。主光是 0 的面不算影子
  const litTable = lambert(0, 1, 0, lx, ly, lz, power);
  const litWall = lambert(0, 0, 1, lx, ly, lz, power);
  const tableR = litTable * lcR;
  const tableG = litTable * lcG;
  const tableB = litTable * lcB;
  const wallR = litWall * lcR;
  const wallG = litWall * lcG;
  const wallB = litWall * lcB;
  const fillTable = fly > 0 ? fillK * fly : 0; // 反光板给朝上的面多少
  const fillWall = flz > 0 ? fillK * flz : 0; // 给朝向观者的面多少
  const ftR = fillTable * fcR;
  const ftG = fillTable * fcG;
  const ftB = fillTable * fcB;
  const fwR = fillWall * fcR;
  const fwG = fillWall * fcG;
  const fwB = fillWall * fcB;
  const specK = SPECULAR * power;
  // 灯够高的时候物体的影子落不到墙上（离墙根还差一大截），墙就不用算影子。
  // 软光的半影会往外糊一大片，所以留 2.5 个单位的余量
  const wallCanShadow = litWall > 0 && lz > 0 && CYL_H + 2.5 - ((CYL_Z - WALL_Z) * ly) / lz > 0;

  // 球的影子：从 p 朝灯发的线离球面多远（球心到线的垂距减半径），对照灯在那个距离上有多大。返回遮蔽度 0 到 1
  const sphShadow = (px, py, pz) => {
    const ex = SPH_X - px;
    const ey = SPH_Y - py;
    const ez = SPH_Z - pz;
    const b = ex * lx + ey * ly + ez * lz;
    if (b <= 0) return 0; // 球在灯的反方向，挡不住
    const m = sqrt(Math.max(0, ex * ex + ey * ey + ez * ez - b * b)) - 1;
    const w = rho * b + 0.004;
    return m <= -w ? 1 : m >= w ? 0 : 0.5 - m / (2 * w);
  };

  // 圆柱的影子同理。把圆柱当成一根有粗细的轴线（上下两头是圆的），量它和“从 p 朝灯发的线”之间最近的距离。
  // 轴线是竖直的，两条线求最近点的公式里只剩下面几项
  const cylShadow = (px, py, pz) => {
    const wx = px - CYL_X;
    const wy = py;
    const wz = pz - CYL_Z;
    const bb = ly * CYL_H;
    const cc = CYL_H * CYL_H;
    const dd = lx * wx + ly * wy + lz * wz;
    const ee = CYL_H * wy;
    const den = cc - bb * bb;
    let s = den > 1e-9 ? (ee - bb * dd) / den : ee / cc; // 最近点在轴线上的位置（0 在底，1 在顶）
    s = s < 0 ? 0 : s > 1 ? 1 : s;
    const t = den > 1e-9 ? (bb * ee - cc * dd) / den : 0; // 最近点离 p 沿灯的方向多远
    if (t <= 0) return 0; // 圆柱在灯的反方向，挡不住
    const qx = wx + t * lx;
    const qy = wy + t * ly - s * CYL_H;
    const qz = wz + t * lz;
    const m = sqrt(qx * qx + qy * qy + qz * qz) - CYL_R;
    const w = rho * t + 0.004;
    return m <= -w ? 1 : m >= w ? 0 : 0.5 - m / (2 * w);
  };

  /**
   * 一条光线（从相机 (0, CAM_OY, CAM_OZ) 出发，方向 (dx, dy, dz) 不必归一化）：找最近的交点，算颜色。
   * 颜色写进 OUT；分类、遮蔽度和亮度打包写进 KEY 的第 slot 格；slot 在画面里时同时写进画布 data。
   * flags 见 FLAG_*。
   */
  const trace = (dx, dy, dz, slot, flags) => {
    let t = 1e9;
    let id = 0;
    let onCap = false;

    if (flags & FLAG_OBJECTS) {
      // 球
      const bs = -SPH_X * dx + (CAM_OY - SPH_Y) * dy + (CAM_OZ - SPH_Z) * dz;
      const a = dx * dx + dy * dy + dz * dz;
      const disc = bs * bs - a * (OC_SPH - 1);
      if (disc > 0) {
        const ts = (-bs - sqrt(disc)) / a;
        if (ts > EPS) {
          t = ts;
          id = 2;
        }
      }
      // 圆柱的侧面
      const a2 = dx * dx + dz * dz;
      if (a2 > 1e-9) {
        const bc = -CYL_X * dx + (CAM_OZ - CYL_Z) * dz;
        const discC = bc * bc - a2 * (OC_CYL - CYL_R2);
        if (discC > 0) {
          const ts = (-bc - sqrt(discC)) / a2;
          if (ts > EPS && ts < t) {
            const h = CAM_OY + ts * dy;
            if (h >= 0 && h <= CYL_H) {
              t = ts;
              id = 4;
            }
          }
        }
      }
      // 圆柱的顶面
      if (dy < 0) {
        const ts = (CYL_H - CAM_OY) / dy;
        if (ts > EPS && ts < t) {
          const cx = ts * dx - CYL_X;
          const cz = CAM_OZ + ts * dz - CYL_Z;
          if (cx * cx + cz * cz <= CYL_R2) {
            t = ts;
            id = 4;
            onCap = true;
          }
        }
      }
    }

    // 平面。桌面在墙的前面，所以先看光线落到桌面高度的那一点在哪：
    // 墙根之前是墙，桌沿之后是桌沿的立面或桌子下面的地面，中间才是桌面
    if (dy < 0) {
      const tt = -CAM_OY / dy;
      const z = CAM_OZ + tt * dz;
      if (flags & FLAG_TABLE && z >= WALL_Z) {
        if (z <= NEAR_Z) {
          if (tt < t) {
            t = tt;
            id = 1;
          }
        } else {
          const tn = (NEAR_Z - CAM_OZ) / dz;
          const yn = CAM_OY + tn * dy;
          if (yn >= -THICK && yn <= 0) {
            if (tn < t) {
              t = tn;
              id = 3;
            }
          } else {
            const tf = (-THICK - CAM_OY) / dy;
            if (tf < t) {
              t = tf;
              id = 5;
            }
          }
        }
      } else if (dz < 0) {
        const tw = (WALL_Z - CAM_OZ) / dz;
        if (tw < t) {
          t = tw;
          id = 6;
        }
      }
    }
    if (id === 0) id = 6; // 兜底：什么都没打到按墙画

    const px = t * dx; // 相机的 x 是 0
    const py = CAM_OY + t * dy;
    const pz = CAM_OZ + t * dz;
    let occ = 0;
    let r;
    let g;
    let b;

    if (id === 1) {
      // 桌面，法线朝上
      const h1 = px - SPH_X;
      const h2 = pz - SPH_Z;
      const h3 = px - CYL_X;
      const h4 = pz - CYL_Z;
      if (litTable > 0) {
        // 影子只落在灯的背面那一侧，离物体远的像素不用算
        const behindS = h1 * lx + h2 * lz < 1.5;
        const behindC = h3 * lx + h4 * lz < CYL_R + 1.5;
        if (behindS || behindC) {
          const s1 = behindS ? sphShadow(px, py, pz) : 0;
          const s2 = behindC ? cylShadow(px, py, pz) : 0;
          occ = s1 + s2 * (1 - s1);
        }
      }
      // 贴着物体根部的地方，环境光和反光都进不来多少。离落地圆一个半径以外就不算了
      let ao = 1;
      const q1 = h1 * h1 + h2 * h2;
      if (q1 < 4) {
        const d1 = sqrt(q1) - 1;
        ao *= 1 - 0.5 / (1 + 9 * d1 * d1);
      }
      const q2 = h3 * h3 + h4 * h4;
      if (q2 < 4 * CYL_R2) {
        const d2 = (sqrt(q2) - CYL_R) / CYL_R;
        ao *= 1 - 0.5 / (1 + 9 * d2 * d2);
      }
      r = TABLE_AR * (AMBIENT * ao + tableR * (1 - occ) + ftR * ao);
      g = TABLE_AG * (AMBIENT * ao + tableG * (1 - occ) + ftG * ao);
      b = TABLE_AB * (AMBIENT * ao + tableB * (1 - occ) + ftB * ao);
    } else if (id === 6) {
      // 墙，法线朝向观者。靠近桌面的一点被桌面弹回来的光照亮，往上渐暗
      const amb = WALL_AMBIENT * (py < 3 ? 1.12 - 0.08 * py : 0.88);
      if (wallCanShadow) {
        const s1 = sphShadow(px, py, pz);
        occ = s1 + cylShadow(px, py, pz) * (1 - s1);
      }
      r = WALL_AR * (amb + wallR * (1 - occ) + fwR);
      g = WALL_AG * (amb + wallG * (1 - occ) + fwG);
      b = WALL_AB * (amb + wallB * (1 - occ) + fwB);
    } else if (id === 2 || id === 4) {
      // 球和圆柱
      let nx = 0;
      let ny = 0;
      let nz = 0;
      let ar;
      let ag;
      let ab;
      if (id === 2) {
        nx = px - SPH_X;
        ny = py - SPH_Y;
        nz = pz - SPH_Z;
        ar = SPH_AR;
        ag = SPH_AG;
        ab = SPH_AB;
      } else {
        if (onCap) ny = 1;
        else {
          nx = (px - CYL_X) / CYL_R;
          nz = (pz - CYL_Z) / CYL_R;
        }
        ar = CYL_AR;
        ag = CYL_AG;
        ab = CYL_AB;
      }
      const lam = lambert(nx, ny, nz, lx, ly, lz, power);
      // 只被对方挡，不挡自己
      if (lam > 0) occ = id === 2 ? cylShadow(px, py, pz) : sphShadow(px, py, pz);
      const vis = 1 - occ;
      const fd = nx * flx + ny * fly + nz * flz;
      const fl = fd > 0 ? fillK * fd : 0;
      let litR = lam * vis * lcR;
      let litG = lam * vis * lcG;
      let litB = lam * vis * lcB;
      // 一点高光，让球和圆柱不像粉笔。灯在观者这一侧才有；连乘六次平方是 64 次方，所以只是一小点。
      // 只有这里要用归一化的视线方向
      if (lam > 0 && lx * dx + ly * dy + lz * dz < 0) {
        const inv = 1 / sqrt(dx * dx + dy * dy + dz * dz);
        const hx = lx - dx * inv;
        const hy = ly - dy * inv;
        const hz = lz - dz * inv;
        const e0 = (nx * hx + ny * hy + nz * hz) / sqrt(hx * hx + hy * hy + hz * hz);
        if (e0 > 0) {
          let e = e0 * e0;
          e *= e;
          e *= e;
          e *= e;
          e *= e;
          e *= e;
          const spec = specK * vis * e;
          litR += spec * lcR;
          litG += spec * lcG;
          litB += spec * lcB;
        }
      }
      r = ar * (AMBIENT + litR + fl * fcR);
      g = ag * (AMBIENT + litG + fl * fcG);
      b = ab * (AMBIENT + litB + fl * fcB);
    } else if (id === 3) {
      // 桌沿，法线朝向观者
      r = SIDE_AR * (SIDE_AMBIENT + wallR + fwR);
      g = SIDE_AG * (SIDE_AMBIENT + wallG + fwG);
      b = SIDE_AB * (SIDE_AMBIENT + wallB + fwB);
    } else {
      // 桌下的地面
      r = FLOOR_AR * (FLOOR_AMBIENT + ftR);
      g = FLOOR_AG * (FLOOR_AMBIENT + ftG);
      b = FLOOR_AB * (FLOOR_AMBIENT + ftB);
    }

    // 过色调曲线（线性值不会小于 0），打包，写进画布
    let q = (r * TONE_SCALE) | 0;
    const tr = q >= TONE_N ? 1 : TONE[q];
    q = (g * TONE_SCALE) | 0;
    const tg = q >= TONE_N ? 1 : TONE[q];
    q = (b * TONE_SCALE) | 0;
    const tb = q >= TONE_N ? 1 : TONE[q];
    OUT[0] = tr;
    OUT[1] = tg;
    OUT[2] = tb;
    const br = (tr * 255 + 0.5) | 0;
    const bg = (tg * 255 + 0.5) | 0;
    const bb = (tb * 255 + 0.5) | 0;
    KEY[slot] = id | (((occ * 255 + 0.5) | 0) << 8) | (((0.2126 * br + 0.7152 * bg + 0.0722 * bb + 0.5) | 0) << 16);
    const o = slot * 4; // slot 是第 N 格时超出画布，写不进去，正是要的
    data[o] = br;
    data[o + 1] = bg;
    data[o + 2] = bb;
    data[o + 3] = 255;
  };

  // ── 亮度的累加器。先按中心样本把每个像素都记上，后来被判成边缘的再扣掉 ──
  let sSum = 0;
  let sN = 0;
  let shSum = 0;
  let shN = 0;
  let bgSum = 0;
  let bgN = 0;
  // KEY 里的数怎么归类：2、4 是主体；6 是墙，算背景；1 是桌面，遮蔽度过半算影子，否则不计；
  // 3 桌沿、5 桌下的地面两边都不算
  const tally = (k, sign) => {
    const id = k & 255;
    const lum = k >>> 16;
    if (id === 2 || id === 4) {
      sSum += sign * lum;
      sN += sign;
    } else if (id === 6) {
      bgSum += sign * lum;
      bgN += sign;
    } else if (id === 1 && ((k >>> 8) & 255) >= 128) {
      shSum += sign * lum;
      shN += sign;
    }
  };

  // ── 第一遍：每个像素一条光线，顺手写进画布 ──
  const center = SAMPLES[0];
  for (let y = 0; y < VIEW_H; y++) {
    const vy = center.vy[y];
    const vz = center.vz[y];
    const objRow = y >= OBJ.y0 && y <= OBJ.y1;
    let i = y * VIEW_W;
    if (y < OBJ.y0 && !wallCanShadow) {
      // 这一行在物体上方，墙上又不可能有影子：整行同色。算一次，照抄整行
      trace(center.sx[0], vy, vz, N, 0);
      const k = KEY[N];
      const br = (OUT[0] * 255 + 0.5) | 0;
      const bg = (OUT[1] * 255 + 0.5) | 0;
      const bb = (OUT[2] * 255 + 0.5) | 0;
      let o = i * 4;
      for (let x = 0; x < VIEW_W; x++, i++, o += 4) {
        KEY[i] = k;
        data[o] = br;
        data[o + 1] = bg;
        data[o + 2] = bb;
        data[o + 3] = 255;
      }
      bgSum += (k >>> 16) * VIEW_W;
      bgN += VIEW_W;
      continue;
    }
    const rowFlags = y >= JUNCTION_Y ? FLAG_TABLE : 0;
    for (let x = 0; x < VIEW_W; x++, i++) {
      trace(center.sx[x], vy, vz, i, objRow && x >= OBJ.x0 && x <= OBJ.x1 ? rowFlags | FLAG_OBJECTS : rowFlags);
      tally(KEY[i], 1);
    }
  }

  // ── 找边缘：分类、遮蔽度或亮度和隔壁像素差得多的，都是轮廓、影子的边或顶面与侧面的折线 ──
  MARK.fill(0);
  const lastX = VIEW_W - 1;
  const lastY = VIEW_H - 1;
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const i = y * VIEW_W + x;
      const a = KEY[i];
      const occA = (a >>> 8) & 255;
      const lumA = (a >>> 16) & 255;
      if (x < lastX) {
        const j = i + 1;
        const c = KEY[j];
        const dOcc = ((c >>> 8) & 255) - occA;
        const dLum = ((c >>> 16) & 255) - lumA;
        if ((a ^ c) & 255 || dOcc > 13 || dOcc < -13 || dLum > 20 || dLum < -20) {
          // 抗锯齿后的像素混了两种颜色，量亮度时不算：从累加器里扣掉
          if (!MARK[i]) {
            MARK[i] = 1;
            tally(a, -1);
          }
          if (!MARK[j]) {
            MARK[j] = 1;
            tally(c, -1);
          }
        }
      }
      if (y < lastY) {
        const j = i + VIEW_W;
        const c = KEY[j];
        const dOcc = ((c >>> 8) & 255) - occA;
        const dLum = ((c >>> 16) & 255) - lumA;
        if ((a ^ c) & 255 || dOcc > 13 || dOcc < -13 || dLum > 20 || dLum < -20) {
          if (!MARK[i]) {
            MARK[i] = 1;
            tally(a, -1);
          }
          if (!MARK[j]) {
            MARK[j] = 1;
            tally(c, -1);
          }
        }
      }
    }
  }

  // ── 第二遍：边缘像素再补 3 个样本，和中心样本平均 ──
  for (let y = 0; y < VIEW_H; y++) {
    let i = y * VIEW_W;
    for (let x = 0; x < VIEW_W; x++, i++) {
      if (!MARK[i]) continue;
      const o = i * 4;
      let r = data[o];
      let g = data[o + 1];
      let b = data[o + 2];
      const flags = flagsAt(x, y);
      for (let k = 1; k < 4; k++) {
        const s = SAMPLES[k];
        const vx = s.sx[x];
        const vy = s.vy[y];
        const vz = s.vz[y];
        trace(vx, vy, vz, N, flags); // 第 N 格不在画面里，借来放这一采样的结果
        r += OUT[0] * 255;
        g += OUT[1] * 255;
        b += OUT[2] * 255;
      }
      data[o] = (r * 0.25 + 0.5) | 0;
      data[o + 1] = (g * 0.25 + 0.5) | 0;
      data[o + 2] = (b * 0.25 + 0.5) | 0;
      data[o + 3] = 255;
    }
  }

  // 看不到影子像素时（顶光），按“桌面完全照不到主光”算：只留环境光和反光
  let refLuma = 0;
  if (shN <= 0) {
    const byte = (v) => (tone(v) * 255 + 0.5) | 0;
    refLuma = lumaOf(byte(TABLE_AR * (AMBIENT + ftR)), byte(TABLE_AG * (AMBIENT + ftG)), byte(TABLE_AB * (AMBIENT + ftB)));
  }

  return {
    subjectLuma: round3(sN > 0 ? sSum / sN / 255 : 0),
    shadowLuma: round3(shN > 0 ? shSum / shN / 255 : refLuma),
    backgroundLuma: round3(bgN > 0 ? bgSum / bgN / 255 : 0),
  };
}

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
//   backgroundLuma  桌面以外的像素（墙、桌沿、桌子下面的地面）的平均亮度。
//
// ── 光照 ────────────────────────────────────────────────────────────────────
//   颜色 = 固有色 ×（环境光 + 主光 × 光色 × 透过率 + 反光板 × 反光色），加一点高光，再过一条高光肩和 sRGB 伽马。
//   主光   朗伯：power × max(0, n · l)。
//   影子   从被照的点朝灯发一条线，量它离球 / 圆柱的表面有多远。灯有大小（角半径随 softness 变），
//          所以影子离物体越远边缘越糊；softness 只进这一项，物体受光的明暗和它无关。
//   反光板 在主光的对面、贴着桌面（高度 18°）。fill 越大越亮，只往背光的那半边加光，不动主光。

import { clamp, lambert, lightColor, lightDirection, softnessOf } from './shading.js';

export const VIEW_W = 360;
export const VIEW_H = 270;
const N = VIEW_W * VIEW_H;

// ── 场景。单位是球的半径，桌面是 y = 0，x 向右，y 向上，z 朝向观者 ──────────
const SPH_X = -1.25;
const SPH_Y = 1;
const SPH_Z = 0.15;
const CYL_X = 1.3;
const CYL_Z = -0.1;
const CYL_R = 0.72;
const CYL_H = 2.3;
const WALL_Z = -4.8; // 墙在物体后面这么多；桌面从墙根一直伸到桌沿
const NEAR_Z = 3.0; // 桌沿
const THICK = 0.45; // 桌面板的厚度

// 相机：正对物体、从斜上方看。取景时给四个方向的影子都留了地方，桌沿露在画面最下面一条。
const PITCH = 33;
const DIST = 10.6;
const FOV = 37;
const TARGET_Y = 0.85;
const TARGET_Z = -0.2;

const DEG = Math.PI / 180;

// ── 光照常数（线性空间）──────────────────────────────────────────────────
const AMBIENT = 0.035; // 环境光。逆光时主体只剩这一点，够压成暗轮廓
const WALL_AMBIENT = 0.26; // 墙另有一点房间光：逆光时背景仍是亮的，主体才是暗轮廓
const FLOOR_AMBIENT = 0.02;
const FILL_ELEVATION = 18; // 反光板立在桌面上，光从很低的角度回来
const FILL_GAIN = 0.95;
const SPECULAR = 0.06;
const LIGHT_RADIUS_MAX = 0.34; // 光源的角半径（弧度），softness 到 1 时这么大

// 固有色，写成屏幕上的颜色再转成线性
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const linear3 = (r, g, b) => [toLinear(r), toLinear(g), toLinear(b)];
const SPH_ALBEDO = linear3(0.78, 0.78, 0.76); // 浅灰
const CYL_ALBEDO = linear3(0.72, 0.62, 0.52); // 暖灰
const TABLE_ALBEDO = linear3(0.66, 0.58, 0.48);
const SIDE_ALBEDO = linear3(0.4, 0.35, 0.29);
const WALL_ALBEDO = linear3(0.86, 0.87, 0.88);
const FLOOR_ALBEDO = linear3(0.28, 0.27, 0.26);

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
  if (x <= 0) return 0;
  const i = (x * TONE_SCALE) | 0;
  return i >= TONE_N ? 1 : TONE[i];
}

// ── 相机 ──────────────────────────────────────────────────────────────────
const sinP = Math.sin(PITCH * DEG);
const cosP = Math.cos(PITCH * DEG);
const CAM_FX = 0;
const CAM_FY = -sinP;
const CAM_FZ = -cosP;
const CAM_OX = -CAM_FX * DIST;
const CAM_OY = TARGET_Y - CAM_FY * DIST;
const CAM_OZ = TARGET_Z - CAM_FZ * DIST;
const CAM_UY = -CAM_FZ; // up = right × forward，right = (1, 0, 0)
const CAM_UZ = CAM_FY;
const TAN_V = Math.tan((FOV * DEG) / 2);
const TAN_H = (TAN_V * VIEW_W) / VIEW_H;

// 每一帧不变的量，trace() 直接读
let lx = 0;
let ly = 1;
let lz = 0; // 指向主灯
let flx = 0;
let fly = 0;
let flz = 0; // 指向反光板
let fillK = 0;
let power = 1;
let rho = 0; // 光源的角半径
let lcR = 1;
let lcG = 1;
let lcB = 1; // 光色
let fcR = 1;
let fcG = 1;
let fcB = 1; // 反光色

// 每个像素的分类：0 墙，1 桌面，2 球，3 桌沿，4 圆柱，5 桌下的地面
const IDS = new Uint8Array(N);
const OCC = new Float32Array(N); // 中心样本的遮蔽度，0 全亮，1 全影
const MARK = new Uint8Array(N); // 轮廓或影子边缘，要多采几个样本
const COL = new Float32Array(N * 3); // 屏幕空间的颜色

// trace() 的输出
let oR = 0;
let oG = 0;
let oB = 0;
let oId = 0;
let oOcc = 0;

/** 球的影子：从 p 朝灯发的线离球面多远，对照灯在那个距离上的大小。返回遮蔽度 0 到 1。 */
function shadowSphere(px, py, pz) {
  const ex = SPH_X - px;
  const ey = SPH_Y - py;
  const ez = SPH_Z - pz;
  const b = ex * lx + ey * ly + ez * lz;
  if (b <= 0) return 0; // 球在灯的反方向，挡不住
  const m = Math.sqrt(Math.max(0, ex * ex + ey * ey + ez * ez - b * b)) - 1;
  const w = rho * b + 0.004;
  return m <= -w ? 1 : m >= w ? 0 : 0.5 - m / (2 * w);
}

/**
 * 圆柱的影子。把圆柱当成一根有粗细的轴线（上下两头是圆的）来量距离：
 * 量的是这条线和“从 p 朝灯发的线”之间最近的距离。
 */
function shadowCylinder(px, py, pz) {
  const h = CYL_H;
  const wx = px - CYL_X;
  const wy = py;
  const wz = pz - CYL_Z;
  // 两条线：p + t·l 和轴线 (0, t) → (0, h)。下面的 b c d e 是求两条线最近点的公式里的那几个点积
  const bb = ly * h;
  const cc = h * h;
  const dd = lx * wx + ly * wy + lz * wz;
  const ee = h * wy;
  const den = cc - bb * bb;
  let s = den > 1e-9 ? (ee - bb * dd) / den : ee / cc;
  s = s < 0 ? 0 : s > 1 ? 1 : s;
  const t = den > 1e-9 ? (bb * ee - cc * dd) / den : 0;
  if (t <= 0) return 0; // 圆柱在灯的反方向
  const qx = wx + t * lx;
  const qy = wy + t * ly - s * h;
  const qz = wz + t * lz;
  const m = Math.sqrt(qx * qx + qy * qy + qz * qz) - CYL_R;
  const w = rho * t + 0.004;
  return m <= -w ? 1 : m >= w ? 0 : 0.5 - m / (2 * w);
}

/** 一条光线的颜色和分类，写进 oR oG oB oId oOcc。 */
function trace(ox, oy, oz, dx, dy, dz) {
  let t = 1e9;
  let id = 0;
  let onCap = false;

  let ex = ox - SPH_X;
  let ey = oy - SPH_Y;
  let ez = oz - SPH_Z;
  let b = ex * dx + ey * dy + ez * dz;
  let disc = b * b - (ex * ex + ey * ey + ez * ez - 1);
  if (disc > 0) {
    const ts = -b - Math.sqrt(disc);
    if (ts > 1e-4) {
      t = ts;
      id = 2;
    }
  }

  ex = ox - CYL_X;
  ez = oz - CYL_Z;
  const a = dx * dx + dz * dz;
  if (a > 1e-9) {
    b = ex * dx + ez * dz;
    disc = b * b - a * (ex * ex + ez * ez - CYL_R * CYL_R);
    if (disc > 0) {
      const ts = (-b - Math.sqrt(disc)) / a;
      if (ts > 1e-4 && ts < t) {
        const y = oy + ts * dy;
        if (y >= 0 && y <= CYL_H) {
          t = ts;
          id = 4;
        }
      }
    }
  }
  if (dy < 0) {
    const ts = (CYL_H - oy) / dy;
    if (ts > 1e-4 && ts < t) {
      const cx = ox + ts * dx - CYL_X;
      const cz = oz + ts * dz - CYL_Z;
      if (cx * cx + cz * cz <= CYL_R * CYL_R) {
        t = ts;
        id = 4;
        onCap = true;
      }
    }
  }

  if (dz < 0) {
    const ts = (WALL_Z - oz) / dz;
    if (ts > 1e-4 && ts < t && oy + ts * dy >= 0) {
      t = ts;
      id = 0;
    }
  }
  if (dy < 0) {
    const ts = -oy / dy;
    if (ts > 1e-4 && ts < t) {
      const z = oz + ts * dz;
      if (z >= WALL_Z && z <= NEAR_Z) {
        t = ts;
        id = 1;
      }
    }
  }
  if (dz < 0) {
    const ts = (NEAR_Z - oz) / dz;
    if (ts > 1e-4 && ts < t) {
      const y = oy + ts * dy;
      if (y >= -THICK && y <= 0) {
        t = ts;
        id = 3;
      }
    }
  }
  if (dy < 0 && id === 0) {
    const ts = (-THICK - oy) / dy;
    if (ts > 1e-4) {
      t = ts;
      id = 5;
    }
  }

  const px = ox + t * dx;
  const py = oy + t * dy;
  const pz = oz + t * dz;

  let nx = 0;
  let ny = 1;
  let nz = 0;
  let ar;
  let ag;
  let ab;
  let amb;
  if (id === 2) {
    nx = px - SPH_X;
    ny = py - SPH_Y;
    nz = pz - SPH_Z;
    ar = SPH_ALBEDO[0];
    ag = SPH_ALBEDO[1];
    ab = SPH_ALBEDO[2];
    amb = AMBIENT;
  } else if (id === 4) {
    if (!onCap) {
      nx = (px - CYL_X) / CYL_R;
      ny = 0;
      nz = (pz - CYL_Z) / CYL_R;
    }
    ar = CYL_ALBEDO[0];
    ag = CYL_ALBEDO[1];
    ab = CYL_ALBEDO[2];
    amb = AMBIENT;
  } else if (id === 1) {
    ar = TABLE_ALBEDO[0];
    ag = TABLE_ALBEDO[1];
    ab = TABLE_ALBEDO[2];
    amb = AMBIENT;
  } else if (id === 3) {
    nz = 1;
    ar = SIDE_ALBEDO[0];
    ag = SIDE_ALBEDO[1];
    ab = SIDE_ALBEDO[2];
    amb = AMBIENT;
  } else if (id === 5) {
    ar = FLOOR_ALBEDO[0];
    ag = FLOOR_ALBEDO[1];
    ab = FLOOR_ALBEDO[2];
    amb = FLOOR_AMBIENT;
  } else {
    nz = 1;
    ar = WALL_ALBEDO[0];
    ag = WALL_ALBEDO[1];
    ab = WALL_ALBEDO[2];
    amb = WALL_AMBIENT;
  }

  // 遮蔽度：桌面、墙、桌沿同时被两件东西挡；球和圆柱只被对方挡（不挡自己）
  let occ = 0;
  if (id === 2) occ = shadowCylinder(px, py, pz);
  else if (id === 4) occ = shadowSphere(px, py, pz);
  else if (id === 1 || id === 0 || id === 3) {
    const s1 = shadowSphere(px, py, pz);
    occ = s1 + shadowCylinder(px, py, pz) * (1 - s1);
  }

  // 桌面上贴着物体根部的地方，环境光和反光都进不来多少
  let ao = 1;
  if (id === 1) {
    const d1 = Math.sqrt((px - SPH_X) * (px - SPH_X) + (pz - SPH_Z) * (pz - SPH_Z)) - 1;
    const d2 = Math.sqrt((px - CYL_X) * (px - CYL_X) + (pz - CYL_Z) * (pz - CYL_Z)) - CYL_R;
    ao = (d1 <= 0 ? 0.5 : 1 - 0.5 / (1 + d1 * d1 * 9)) * (d2 <= 0 ? 0.5 : 1 - 0.5 / (1 + d2 * d2 * 9));
  }

  const vis = 1 - occ;
  // 桌下的地面只在桌沿前露一条，按被桌子挡住算，不给主光
  const lit = id === 5 ? 0 : lambert(nx, ny, nz, lx, ly, lz, power) * vis;
  const fd = nx * flx + ny * fly + nz * flz;
  const fillL = fd > 0 ? fillK * fd * ao : 0;
  let r = ar * (amb * ao + lit * lcR + fillL * fcR);
  let g = ag * (amb * ao + lit * lcG + fillL * fcG);
  let bl = ab * (amb * ao + lit * lcB + fillL * fcB);

  // 一点高光，让球和圆柱不像粉笔。灯在观者这一侧才有
  if (id === 2 || (id === 4 && lit > 0)) {
    if (lx * dx + ly * dy + lz * dz < 0) {
      const hx = lx - dx;
      const hy = ly - dy;
      const hz = lz - dz;
      const hl = Math.sqrt(hx * hx + hy * hy + hz * hz);
      if (hl > 1e-6) {
        let e = (nx * hx + ny * hy + nz * hz) / hl;
        if (e > 0) {
          e *= e;
          e *= e;
          e *= e;
          e *= e;
          const spec = ((SPECULAR * power * vis * e) / hl) * hl;
          r += spec * lcR;
          g += spec * lcG;
          bl += spec * lcB;
        }
      }
    }
  }

  oR = tone(r);
  oG = tone(g);
  oB = tone(bl);
  oId = id;
  oOcc = occ;
}

/** 屏幕坐标（像素，左上角是原点）上的光线方向，归一化后写进 dX dY dZ。 */
let dX = 0;
let dY = 0;
let dZ = 0;
function rayAt(x, y) {
  const sx = (((x + 0.5) * 2) / VIEW_W - 1) * TAN_H;
  const sy = (1 - ((y + 0.5) * 2) / VIEW_H) * TAN_V;
  const vx = CAM_FX + sx;
  const vy = CAM_FY + sy * CAM_UY;
  const vz = CAM_FZ + sy * CAM_UZ;
  const inv = 1 / Math.sqrt(vx * vx + vy * vy + vz * vz);
  dX = vx * inv;
  dY = vy * inv;
  dZ = vz * inv;
}

/** 画一帧，量出三个亮度。见文件头。 */
export function renderScene(data, params) {
  if (!data || data.length !== N * 4) throw new Error(`renderScene：像素数组要长 ${N * 4}`);
  const p = params || {};
  const soft = p.softness === undefined ? softnessOf(p.size) : clamp(Number(p.softness) || 0, 0, 1);
  const warmth = clamp(Number(p.warmth) || 0, -1, 1);
  const fill = clamp(Number(p.fill) || 0, 0, 1);
  power = clamp(Number.isFinite(Number(p.power)) ? Number(p.power) : 1, 0.4, 1.6);
  const az = Number(p.azimuth) || 0;
  const el = Number(p.elevation) || 0;

  [lx, ly, lz] = lightDirection(az, el);
  [flx, fly, flz] = lightDirection(az + 180, FILL_ELEVATION);
  const rr = LIGHT_RADIUS_MAX * soft * soft;
  rho = rr * rr > 1e-8 ? rr : 0;
  fillK = fill * FILL_GAIN;
  const lc = lightColor(warmth);
  lcR = lc[0];
  lcG = lc[1];
  lcB = lc[2];
  // 反光板是白的，弹回来的光比主光中性一点
  fcR = 0.5 + 0.5 * lcR;
  fcG = 0.5 + 0.5 * lcG;
  fcB = 0.5 + 0.5 * lcB;

  // 第一遍：每个像素一条光线
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      rayAt(x, y);
      trace(CAM_OX, CAM_OY, CAM_OZ, dX, dY, dZ);
      const i = y * VIEW_W + x;
      IDS[i] = oId;
      OCC[i] = oOcc;
      COL[i * 3] = oR;
      COL[i * 3 + 1] = oG;
      COL[i * 3 + 2] = oB;
    }
  }

  // 第二遍：轮廓、影子的边、顶面和侧面的折线，多采 4 个样本和中心样本平均
  MARK.fill(0);
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const i = y * VIEW_W + x;
      if (x + 1 < VIEW_W) markPair(i, i + 1);
      if (y + 1 < VIEW_H) markPair(i, i + VIEW_W);
    }
  }
  const OX = [-0.375, 0.125, 0.375, -0.125];
  const OY = [-0.125, -0.375, 0.125, 0.375];
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const i = y * VIEW_W + x;
      const o = i * 4;
      if (!MARK[i]) {
        data[o] = (COL[i * 3] * 255 + 0.5) | 0;
        data[o + 1] = (COL[i * 3 + 1] * 255 + 0.5) | 0;
        data[o + 2] = (COL[i * 3 + 2] * 255 + 0.5) | 0;
        data[o + 3] = 255;
        continue;
      }
      let r = COL[i * 3];
      let g = COL[i * 3 + 1];
      let b = COL[i * 3 + 2];
      for (let k = 0; k < 4; k++) {
        rayAt(x + OX[k], y + OY[k]);
        trace(CAM_OX, CAM_OY, CAM_OZ, dX, dY, dZ);
        r += oR;
        g += oG;
        b += oB;
      }
      data[o] = ((r / 5) * 255 + 0.5) | 0;
      data[o + 1] = ((g / 5) * 255 + 0.5) | 0;
      data[o + 2] = ((b / 5) * 255 + 0.5) | 0;
      data[o + 3] = 255;
    }
  }

  // 从画布像素上量三个亮度
  let sSum = 0;
  let sN = 0;
  let shSum = 0;
  let shN = 0;
  let bgSum = 0;
  let bgN = 0;
  for (let i = 0; i < N; i++) {
    if (MARK[i]) continue;
    const o = i * 4;
    const luma = Math.round(0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]) / 255;
    const id = IDS[i];
    if (id === 2 || id === 4) {
      sSum += luma;
      sN++;
    } else if (id === 1) {
      if (OCC[i] >= 0.5) {
        shSum += luma;
        shN++;
      }
    } else {
      bgSum += luma;
      bgN++;
    }
  }

  // 看不到影子像素时（顶光），按“桌面完全照不到主光”算：只留环境光和反光
  const fUp = fly > 0 ? fillK * fly : 0;
  const refR = TABLE_ALBEDO[0] * (AMBIENT + fUp * fcR);
  const refG = TABLE_ALBEDO[1] * (AMBIENT + fUp * fcG);
  const refB = TABLE_ALBEDO[2] * (AMBIENT + fUp * fcB);
  const ref = (Math.round(0.2126 * tone(refR) * 255 + 0.7152 * tone(refG) * 255 + 0.0722 * tone(refB) * 255) / 255);

  return {
    subjectLuma: round3(sN ? sSum / sN : 0),
    shadowLuma: round3(shN ? shSum / shN : ref),
    backgroundLuma: round3(bgN ? bgSum / bgN : 0),
  };
}

/** 两个相邻像素要是分类、遮蔽度或颜色差得多，都是边缘，多采几个样本。 */
function markPair(a, b) {
  if (IDS[a] !== IDS[b] || Math.abs(OCC[a] - OCC[b]) > 0.05 || Math.abs(COL[a * 3] - COL[b * 3]) > 0.08 || Math.abs(COL[a * 3 + 1] - COL[b * 3 + 1]) > 0.08 || Math.abs(COL[a * 3 + 2] - COL[b * 3 + 2]) > 0.08) {
    MARK[a] = 1;
    MARK[b] = 1;
  }
}

function round3(v) {
  return Math.round(v * 1000) / 1000;
}

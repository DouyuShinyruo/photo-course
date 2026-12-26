// 场景模型。【契约已冻结】由任务 T03 实现，验收标准是 tests/scene-model.test.js 全过。
// 把一张照片变成“带亮度、带距离”的场景数据。纯函数，不依赖 DOM。
// 凡是这里没写的行为都不要自己发明：先查 docs/EXECUTION.md，还没有就停下提问。
//
// ── 场景清单（scene 对象，来自 assets/scenes/<id>.json）─────────────────────
//   {
//     id: string,            // 小写字母、数字、连字符
//     title: string,
//     ev100: number,         // 这张照片拍摄时的曝光值，决定模拟器里“有多少光”
//     focalLength: number,   // 拍摄用的焦距，24 到 120
//     focusDistanceM: number,// 对焦距离（米），不小于 0.35
//     depthRangeM: [near, far], // 深度图两端对应的距离（米），near < far
//     slices: number,        // 深度切片数，2 到 12，可省略，默认 6
//     base: string,          // 底图文件名，.jpg / .png / .webp
//     license: { author, source, license, accessed },  // 四项都不能为空
//     regions: { 名称: [x, y, w, h] },  // 可省略。归一化矩形，0 到 1
//     moving: { speedPxPerSec, path: 'linear-x', gain? }  // 可省略。运动主体。gain 是主体亮度的倍率（正数，省略时 1），
//     //   给车灯这种比中灰亮很多的运动主体用：长曝光把 K 次采样平均，亮度不到 K 倍的灯会被平均成灰线（重做 R11，D-57）
//   }
//
// ── 约定 ────────────────────────────────────────────────────────────────────
//   亮度：场景亮度以“中灰 = 1”为基准。照片像素先从 sRGB 解码到线性亮度，
//         再用 toneCurveInverse 还原成场景亮度（displayLinearToRadiance）。
//   深度图：8 位灰度图，和底图同尺寸。0 = 最远（depthRangeM[1]），255 = 最近（depthRangeM[0]）。
//         中间按几何级数插值：meters = near × (far / near)^(1 - d / 255)。
//         depthSlices 的 depth 参数就是这张图的字节：Uint8Array，长度 = width × height。
//   切片：把 0 到 255 均分成 slices 段。第 k 段覆盖的深度值是 k × 256 / slices 到 (k + 1) × 256 / slices − 1。
//         第 0 段最远，第 slices-1 段最近。
//         每段的代表距离见 sliceDepthM：首尾两段锚在 0 和 255 上，这样放在最近处的主体不会被多算模糊。
//         没有深度图时（depth 为 null）只有一片，覆盖全部像素。
//   矩形：[x, y, w, h] 归一化，原点在左上角。
//
// ── 测光 meterEV100 ────────────────────────────────────────────────────────
//   返回 scene.ev100 + log2(测光区域内的平均场景亮度)。四种模式：
//     matrix    全画面平均
//     center    0.75 × 中央圆平均 + 0.25 × 全画面平均。圆心在画面中心，半径 = 画面宽度的 1/6
//     spot      小圆平均。圆心 spot（归一化坐标，默认画面中心），半径 = 画面宽度的 1/18
//     highlight 最亮的 10% 像素的平均（至少 1 个像素）
//   圆内判定：像素中心 (i + 0.5, j + 0.5) 到圆心的距离平方 ≤ 半径平方。
//   圆里一个像素都没有时（画面很小会这样），取离圆心最近的那个像素。
//   测光区域里一个像素都没有、或者亮度不是正数时抛错，不要返回 NaN 或无穷大。

import { toneCurveInverse } from './exposure.js';

export const METER = Object.freeze({
  centerRadius: 1 / 6,
  centerWeight: 0.75,
  spotRadius: 1 / 18,
  highlightFraction: 0.1,
});

/** 校验场景清单，返回错误信息数组；空数组表示合法。 */
export function validateScene(scene) {
  if (!scene || typeof scene !== 'object' || Array.isArray(scene)) {
    return ['scene 必须是对象'];
  }
  const errors = [];
  if (typeof scene.id !== 'string' || !/^[a-z0-9-]+$/.test(scene.id)) {
    errors.push(`id 只能是小写字母、数字和连字符，实际是 ${JSON.stringify(scene.id)}`);
  }
  if (typeof scene.title !== 'string' || scene.title.length === 0) {
    errors.push('title 必须是非空字符串');
  }
  if (typeof scene.ev100 !== 'number' || !Number.isFinite(scene.ev100)) {
    errors.push(`ev100 必须是有限数值，实际是 ${scene.ev100}`);
  }
  if (typeof scene.focalLength !== 'number' || !Number.isFinite(scene.focalLength)
    || scene.focalLength < 24 || scene.focalLength > 120) {
    errors.push(`focalLength 必须在 24 到 120 之间，实际是 ${scene.focalLength}`);
  }
  if (typeof scene.focusDistanceM !== 'number' || !Number.isFinite(scene.focusDistanceM)
    || scene.focusDistanceM < 0.35) {
    errors.push(`focusDistanceM 不能小于 0.35（米），实际是 ${scene.focusDistanceM}`);
  }
  const range = scene.depthRangeM;
  if (!Array.isArray(range) || range.length !== 2
    || !Number.isFinite(range[0]) || !Number.isFinite(range[1])
    || range[0] <= 0 || range[1] <= 0 || range[0] >= range[1]) {
    errors.push(`depthRangeM 必须是 [near, far] 两个距离（米）且 near < far，实际是 ${JSON.stringify(range)}`);
  }
  if (scene.slices !== undefined && scene.slices !== null) {
    if (!Number.isInteger(scene.slices) || scene.slices < 2 || scene.slices > 12) {
      errors.push(`slices 必须是 2 到 12 的整数，实际是 ${scene.slices}`);
    }
  }
  if (typeof scene.base !== 'string' || !/\.(jpg|png|webp)$/i.test(scene.base)) {
    errors.push(`base 必须是 .jpg / .png / .webp 文件名，实际是 ${JSON.stringify(scene.base)}`);
  }
  const license = scene.license;
  if (!license || typeof license !== 'object' || Array.isArray(license)) {
    errors.push('license 必须是含 author / source / license / accessed 四项非空字符串的对象');
  } else {
    for (const key of ['author', 'source', 'license', 'accessed']) {
      if (typeof license[key] !== 'string' || license[key].length === 0) {
        errors.push(`license.${key} 不能为空`);
      }
    }
  }
  if (scene.regions !== undefined && scene.regions !== null) {
    const regions = scene.regions;
    if (!regions || typeof regions !== 'object' || Array.isArray(regions)) {
      errors.push('regions 必须是对象：键是区域名，值是 [x, y, w, h]');
    } else {
      for (const [name, rect] of Object.entries(regions)) {
        const ok = Array.isArray(rect) && rect.length === 4
          && rect.every((v) => typeof v === 'number' && Number.isFinite(v))
          && rect[0] >= 0 && rect[1] >= 0 && rect[2] > 0 && rect[3] > 0
          && rect[0] + rect[2] <= 1 + 1e-9 && rect[1] + rect[3] <= 1 + 1e-9;
        if (!ok) {
          errors.push(`regions["${name}"] 必须是 [x, y, w, h]：0 到 1 的归一化矩形，宽高为正`);
        }
      }
    }
  }
  if (scene.moving !== undefined && scene.moving !== null) {
    const moving = scene.moving;
    if (!moving || typeof moving !== 'object' || Array.isArray(moving)) {
      errors.push('moving 必须是含 speedPxPerSec 和 path 的对象');
    } else {
      if (typeof moving.speedPxPerSec !== 'number' || !Number.isFinite(moving.speedPxPerSec)
        || moving.speedPxPerSec <= 0) {
        errors.push('moving.speedPxPerSec 必须是正数');
      }
      if (moving.path !== 'linear-x') {
        errors.push('moving.path 目前只支持 linear-x');
      }
      if (moving.gain !== undefined && (typeof moving.gain !== 'number' || !Number.isFinite(moving.gain) || moving.gain <= 0)) {
        errors.push('moving.gain 必须是正数');
      }
    }
  }
  return errors;
}

/** 显示线性亮度 → 场景亮度（中灰 = 1）。就是 toneCurveInverse。 */
export function displayLinearToRadiance(l) {
  return toneCurveInverse(l);
}

// sRGB 字节值 → 线性亮度只有 256 种输入，建一张查表换掉逐像素的 Math.pow。公式与 exposure.srgbToLinear 一致。
let srgbLut = null;

function srgbLut256() {
  if (!srgbLut) {
    srgbLut = new Float64Array(256);
    for (let v = 0; v < 256; v++) {
      const c = v / 255;
      srgbLut[v] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
  }
  return srgbLut;
}

/**
 * RGBA 字节数组 → 场景亮度缓冲（length = width × height，行优先）。
 * 每个像素：三个通道各自 sRGB 解码，按 0.2126 / 0.7152 / 0.0722 求线性亮度，再还原成场景亮度。
 */
export function radianceBufferFromImage(rgba, width, height) {
  const lut = srgbLut256();
  const out = new Float32Array(width * height);
  const n = width * height;
  for (let i = 0; i < n; i++) {
    const j = i * 4;
    const y = 0.2126 * lut[rgba[j]] + 0.7152 * lut[rgba[j + 1]] + 0.0722 * lut[rgba[j + 2]];
    out[i] = toneCurveInverse(y);
  }
  return out;
}

// 圆内平均；圆里一个像素都没有时退回离圆心最近的像素（它一定在圆的外接框扫描范围内）。
function circleMean(radiance, width, height, cx, cy, r2) {
  const r = Math.sqrt(r2);
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(width - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(height - 1, Math.ceil(cy + r));
  let sum = 0;
  let count = 0;
  let nearest = 0;
  let nearestD2 = Infinity;
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    const row = y * width;
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const d2 = dx * dx + dy * dy;
      if (d2 <= r2) {
        sum += radiance[row + x];
        count++;
      } else if (d2 < nearestD2) {
        nearestD2 = d2;
        nearest = radiance[row + x];
      }
    }
  }
  if (count > 0) return sum / count;
  if (nearestD2 === Infinity) throw new Error('测光区域里一个像素都没有');
  return nearest;
}

// 最亮 highlightFraction 的平均（至少 1 个像素）。不建每像素数组：先二分找出第 k 大的值 v，
// 再用“严格大于 v 的和 + 用 v 补足到 k 个”得到精确平均——并列值的平均不受并列取舍影响。
function highlightMean(radiance, n) {
  const k = Math.max(1, Math.floor(n * METER.highlightFraction));
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < n; i++) {
    const v = radiance[i];
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  // 找最大的阈值 lo 使“≥ lo 的像素数”≥ k；lo 就是第 k 大的值。
  while (lo < hi) {
    const mid = (lo + hi) / 2;
    if (mid <= lo || mid >= hi) break;
    let count = 0;
    for (let i = 0; i < n; i++) {
      if (radiance[i] >= mid) count++;
    }
    if (count >= k) lo = mid;
    else hi = mid;
  }
  let sum = 0;
  let above = 0;
  for (let i = 0; i < n; i++) {
    if (radiance[i] > lo) {
      sum += radiance[i];
      above++;
    }
  }
  return (sum + (k - above) * lo) / k;
}

/** 测光。见文件头。未知模式抛错。 */
export function meterEV100(radiance, width, height, scene, metering = 'matrix', spot = { x: 0.5, y: 0.5 }) {
  const n = width * height;
  if (n <= 0) throw new Error('测光区域里一个像素都没有');
  let mean;
  if (metering === 'matrix') {
    mean = 0;
    for (let i = 0; i < n; i++) mean += radiance[i];
    mean /= n;
  } else if (metering === 'center') {
    let full = 0;
    for (let i = 0; i < n; i++) full += radiance[i];
    full /= n;
    const r = width * METER.centerRadius;
    mean = METER.centerWeight * circleMean(radiance, width, height, width / 2, height / 2, r * r)
      + (1 - METER.centerWeight) * full;
  } else if (metering === 'spot') {
    const r = width * METER.spotRadius;
    mean = circleMean(radiance, width, height, spot.x * width, spot.y * height, r * r);
  } else if (metering === 'highlight') {
    mean = highlightMean(radiance, n);
  } else {
    throw new Error(`未知的测光模式：${metering}`);
  }
  if (!Number.isFinite(mean) || !(mean > 0)) {
    throw new Error(`测光区域的平均亮度不是正数：${mean}`);
  }
  return scene.ev100 + Math.log2(mean);
}

/** 深度值 0 到 255 → 距离（米）。 */
export function depthToMeters(d, scene) {
  const nearM = scene.depthRangeM[0];
  const farM = scene.depthRangeM[1];
  return nearM * Math.pow(farM / nearM, 1 - d / 255);
}

/** 深度值 → 切片编号。0 最远。 */
export function sliceIndex(d, slices) {
  const k = Math.floor((d * slices) / 256);
  return Math.min(slices - 1, Math.max(0, k));
}

/** 切片的代表距离（米）。深度值：k = 0 时是 0，k = slices − 1 时是 255，其余是 (k + 0.5) × 256 / slices − 0.5。 */
export function sliceDepthM(k, slices, scene) {
  const d = k === 0 ? 0 : k === slices - 1 ? 255 : (k + 0.5) * (256 / slices) - 0.5;
  return depthToMeters(d, scene);
}

/**
 * 深度图 → 每个切片一张蒙版（Uint8Array，属于该片的像素为 1）。
 * depth 是 Uint8Array（长度 = width × height），或者 null。
 * 数组长度是 slices，顺序由远到近。depth 为 null 时只有一片，全为 1。
 */
export function depthSlices(depth, width, height, scene) {
  const n = width * height;
  if (!depth) return [new Uint8Array(n).fill(1)];
  const slices = scene.slices ?? 6;
  const masks = new Array(slices);
  for (let k = 0; k < slices; k++) masks[k] = new Uint8Array(n);
  for (let i = 0; i < n; i++) masks[sliceIndex(depth[i], slices)][i] = 1;
  return masks;
}

/** 归一化坐标是否落在矩形内。 */
export function inRect(nx, ny, rect) {
  return nx >= rect[0] && nx < rect[0] + rect[2] && ny >= rect[1] && ny < rect[1] + rect[3];
}

/** 矩形对应的像素范围 { x0, y0, x1, y1 }，含头不含尾，并钳在画面内。 */
export function rectPixels(rect, width, height) {
  const x0 = Math.min(width, Math.max(0, Math.round(rect[0] * width)));
  const y0 = Math.min(height, Math.max(0, Math.round(rect[1] * height)));
  const x1 = Math.min(width, Math.max(x0, Math.round((rect[0] + rect[2]) * width)));
  const y1 = Math.min(height, Math.max(y0, Math.round((rect[1] + rect[3]) * height)));
  return { x0, y0, x1, y1 };
}

export { toneCurveInverse };

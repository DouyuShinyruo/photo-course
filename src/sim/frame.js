// 画面引擎。【契约已冻结】由任务 T06 实现。
// 验收标准：tests/frame.test.js 全部通过，tools/playtest-frame.mjs 的性能检查通过，导出的截图目检正常。
// 纯计算，不依赖 DOM：输入输出都是普通对象和 TypedArray，在 Node 里也能跑。
// 要把画面显示到网页上，用 src/core/image-buffer.js 的 drawToCanvas。
// 凡是这里没写的行为都不要自己发明：先查 docs/EXECUTION.md 的决策账本，还没有就停下提问。
//
// ── 输入 ────────────────────────────────────────────────────────────────────
//   scene   场景清单，见 src/sim/scene-model.js 文件头。创建时先用 validateScene 校验，有错就抛错。
//   assets  {
//             image   { data, width, height }         底图，RGBA 四通道每通道 1 字节，行优先。必需
//             depth   { data, width, height } | null  深度图，每像素 1 字节，0 最远 255 最近
//             sprite  { data, width, height } | null  运动主体，RGBA，用透明通道抠形
//           }
//   opts    { width = 480, height = 320 }             内部渲染分辨率
//
//   尺寸：底图和深度图的尺寸不等于内部分辨率时，按最近邻重采样，不平滑：
//         源坐标 = floor((i + 0.5) × 源宽 / 目标宽)，纵向同理。sprite 不缩放。
//
// ── 返回 ────────────────────────────────────────────────────────────────────
//   {
//     width, height                    // 内部分辨率
//     radiance                         // Float32Array，length = width × height，重采样后的场景亮度（中灰 = 1）
//     meterEV100(metering = 'matrix', spot = { x: 0.5, y: 0.5 })   // 调 scene-model.meterEV100
//     render({ resolved, time = 0, seed = 1, support = 'handheld' }),
//     dispose()                        // 清空缓存。之后再 render 要抛错
//   }
//   resolved 是 camera.resolve 的结果，这里只读它的 aperture、shutter（秒）、iso 三个数字。
//   time 是场景内的时间（秒），seed 是噪点种子，support 是 'handheld' 或 'steady'，其他值抛错。
//
//   render 返回：
//   {
//     data,          // { data: Uint8ClampedArray, width, height }，RGBA。形状和 ImageData 一样，但不要用 ImageData 构造函数
//     stats,         // histogram.exposureStats(data.data, width, height)
//     hist,          // histogram.luminanceHistogram(data.data, width, height, 64)
//     highlightMask, // histogram.highlightMask(data.data, width, height)
//     frame: { lightStops, brightnessStops, noiseSigma, shakePx, motionPx,
//              blurPx: { subject, background, far } },
//     regions        // { 名称: { meanLuma, sharpness } }，scene.regions 里的每个区域；没有 regions 时是 {}
//   }
//   frame.noiseSigma 是中灰像素（radiance = 1）的噪点标准差：
//     noiseSigma(2 ^ brightnessStops, photons(1, lightStops), iso)
//   frame.motionPx：没有运动主体（scene.moving 缺失或没有 sprite）时为 0。
//
// ── 每帧的步骤（决策账本 §4，数值不许改）────────────────────────────────────
//   1. 进光量与亮度：lightStops(resolved.aperture, resolved.shutter, scene.ev100)，
//      brightnessStops = lightStops + log2(iso / 100)。
//   2. 每个切片的距离（sliceDepthM）→ 模糊半径：
//      lens.blurRadiusPx(scene.focalLength, aperture, scene.focusDistanceM, 距离, width)。
//      没有深度图时只有一个切片，距离取 scene.focusDistanceM（半径为 0，不模糊）。
//   3. 各切片分别模糊：对“原始亮度图”整体做可分离的盒式模糊，重复三次逼近高斯；
//      盒宽 = 2 × round(半径) + 1，边缘用最近的像素补。半径量化到 0.5 像素，量化后 ≤ 0.25 就不模糊。
//      模糊结果按量化后的半径缓存在引擎里（底图不变，所以每种半径只算一次）。
//   4. 由远到近合成：先取最远切片的模糊结果，再把更近的切片蒙版里的像素依次盖上去。
//   5. 运动主体（scene.moving 且有 sprite）：主体按透明通道叠加到底图上，亮度和颜色都取主体自己的（不取底图那个像素的颜色），距离算 scene.focusDistanceM（不模糊）。
//      'linear-x'：横向匀速，从左边缘外进入、右边缘外出，再从左边绕回；纵向居中。
//      左边缘横坐标（像素）= ((time × speedPxPerSec) mod (width + sprite 宽)) − sprite 宽，取整用 Math.floor；
//      纵坐标 = floor((height − sprite 高) / 2)。
//      快门时间内等距采样多次平均，采样次数 K = clamp(ceil(motionPx / 1.5), 1, 32)，
//      motionPx = speedPxPerSec × 快门时间（秒）。第 k 个采样的时刻 = time + k × 快门时间 / K。
//      主体的亮度乘 scene.moving.gain（省略时 1）：素材图里最亮只有“白”，长曝光把 K 次采样平均以后只剩 1/K，
//      车灯就成了灰线。真实的车灯比中灰亮几十倍，平均以后还是白的，所以要给它一个倍率（重做 R11，D-57）。
//   6. 手持抖动：support === 'handheld' 时 shakePx = lens.shakeBlurPx(快门, scene.focalLength, 4)，
//      大于 0 就对整帧（含主体）做同样半径的模糊；'steady' 时为 0。
//   7. 每个像素：x = 亮度 × 2 ^ brightnessStops，叠噪点 max(0, x + gauss × noiseSigma)，
//      过色调曲线（buildToneLut(shadowStopsForIso(iso))），再做 sRGB 编码，四舍五入成字节。
//      每个像素的噪点标准差用 exposure.noiseSigma(x, photons(该像素的场景亮度, lightStops), iso)。
//      色彩：底图是彩色时，按原始线性 RGB 与亮度的比例（chroma）分别给 R、G、B 过同一色调曲线和
//      sRGB，所以真实照片场景输出彩色；底图本身是灰阶（如合成测试场景）时 R=G=B，与旧行为一致。
//      随机数用 createRng(seed)，每次 render 都重新创建。
//   8. 算 stats、hist、highlightMask，以及 scene.regions 里每个区域的 meanLuma 和 sharpness。
//
// ── frame.blurPx 的取值 ─────────────────────────────────────────────────────
//   subject    对焦距离处的模糊半径（恒为 0）
//   background 远处背景的模糊半径：没有深度图时用 depthRangeM[1]；
//              有深度图时用深度值最小的 25% 像素（也就是最远的四分之一）的平均距离，创建引擎时算一次
//   far        无穷远处的模糊半径（距离传 Infinity）
//
// 性能目标：480×320、4 到 8 个切片时，缓存热了以后每次 render 在 40 毫秒以内。

import {
  brightnessStops,
  buildToneLut,
  createRng,
  lightStops,
  linearToSrgb,
  srgbToLinear,
  log2,
  noiseSigma,
  photons,
  shadowStopsForIso,
} from './exposure.js';
import { blurRadiusPx, shakeBlurPx } from './lens.js';
import {
  validateScene,
  radianceBufferFromImage,
  meterEV100 as meterScene,
  depthSlices,
  sliceDepthM,
  depthToMeters,
} from './scene-model.js';
import {
  exposureStats,
  luminanceHistogram,
  highlightMask,
  meanLuma,
  sharpness,
} from './histogram.js';

// 4 挡机身减震是决策账本 D-05 的课程估计值。
const VR_STOPS = 4;

// sRGB 编码查找表：显示线性亮度 → 8 位字节。只建一次，省掉逐像素 Math.pow。
let srgbByteLut = null;
function srgbTable() {
  if (!srgbByteLut) {
    srgbByteLut = new Uint8Array(4096);
    for (let i = 0; i < 4096; i++) srgbByteLut[i] = Math.round(linearToSrgb(i / 4095) * 255);
  }
  return srgbByteLut;
}

/** 半径量化到 0.5 像素（D-14：≤0.25 就不模糊）。 */
function quantizeRadius(r) {
  return Math.round(r * 2) / 2;
}

/** 横向盒式模糊：边缘用最近的像素补。 */
function boxBlurH(src, dst, w, h, r) {
  const size = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let x = -r; x <= r; x++) {
      const sx = x < 0 ? 0 : x >= w ? w - 1 : x;
      sum += src[row + sx];
    }
    dst[row] = sum / size;
    for (let x = 1; x < w; x++) {
      const add = x + r >= w ? w - 1 : x + r;
      const sub = x - r - 1 < 0 ? 0 : x - r - 1;
      sum += src[row + add] - src[row + sub];
      dst[row + x] = sum / size;
    }
  }
}

/** 纵向盒式模糊：边缘用最近的像素补。 */
function boxBlurV(src, dst, w, h, r) {
  const size = 2 * r + 1;
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) {
      const sy = y < 0 ? 0 : y >= h ? h - 1 : y;
      sum += src[sy * w + x];
    }
    dst[x] = sum / size;
    for (let y = 1; y < h; y++) {
      const add = y + r >= h ? h - 1 : y + r;
      const sub = y - r - 1 < 0 ? 0 : y - r - 1;
      sum += src[add * w + x] - src[sub * w + x];
      dst[y * w + x] = sum / size;
    }
  }
}

/** 可分离盒式模糊重复三次逼近高斯。返回新的 Float32Array（不修改 src）。 */
function blurThree(src, w, h, radius) {
  const r = Math.round(radius);
  if (r < 1) return new Float32Array(src);
  const a = new Float32Array(w * h);
  const b = new Float32Array(w * h);
  let input = src;
  for (let i = 0; i < 3; i++) {
    boxBlurH(input, a, w, h, r);
    boxBlurV(a, b, w, h, r);
    input = b;
  }
  return b;
}

// sRGB 字节 → 线性亮度的 256 项查表，建 chroma 时用，避免逐像素 Math.pow。
let srgbLinLut = null;
function srgbLinearTable() {
  if (!srgbLinLut) {
    srgbLinLut = new Float64Array(256);
    for (let i = 0; i < 256; i++) srgbLinLut[i] = srgbToLinear(i / 255);
  }
  return srgbLinLut;
}

/**
 * 从重采样后的底图算每个像素的色度比例（线性 R/G/B ÷ 亮度，带权平均为 1）。
 * 全图是灰阶时返回 null，渲染走单通道快路径（合成测试场景和旧行为一致）。
 */
function buildChroma(imageData, n) {
  const lut = srgbLinearTable();
  const cr = new Float32Array(n);
  const cg = new Float32Array(n);
  const cb = new Float32Array(n);
  let hasColor = false;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const r = lut[imageData[p]];
    const g = lut[imageData[p + 1]];
    const b = lut[imageData[p + 2]];
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (l > 0) {
      cr[i] = r / l;
      cg[i] = g / l;
      cb[i] = b / l;
      if (!hasColor && (Math.abs(r - g) > 1e-4 || Math.abs(g - b) > 1e-4)) hasColor = true;
    } else {
      cr[i] = 1;
      cg[i] = 1;
      cb[i] = 1;
    }
  }
  return hasColor ? { r: cr, g: cg, b: cb } : null;
}

/** 最近邻重采样 RGBA 底图。 */
function resampleImage(image, w, h) {
  const sw = image.width;
  const sh = image.height;
  if (sw === w && sh === h) return image.data;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const sy = Math.floor(((y + 0.5) * sh) / h);
    for (let x = 0; x < w; x++) {
      const sx = Math.floor(((x + 0.5) * sw) / w);
      const si = (sy * sw + sx) * 4;
      const di = (y * w + x) * 4;
      out[di] = image.data[si];
      out[di + 1] = image.data[si + 1];
      out[di + 2] = image.data[si + 2];
      out[di + 3] = image.data[si + 3];
    }
  }
  return out;
}

/** 最近邻重采样深度图（每像素 1 字节）。 */
function resampleDepth(depth, w, h) {
  const sw = depth.width;
  const sh = depth.height;
  if (sw === w && sh === h) return depth.data;
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.floor(((y + 0.5) * sh) / h);
    for (let x = 0; x < w; x++) {
      const sx = Math.floor(((x + 0.5) * sw) / w);
      out[y * w + x] = depth.data[sy * sw + sx];
    }
  }
  return out;
}

/** 深度值最小的 25% 像素的平均距离（米），创建引擎时算一次。 */
function farthestQuarterDistance(depth, n, scene) {
  const counts = new Int32Array(256);
  for (let i = 0; i < n; i++) counts[depth[i]]++;
  const k = Math.max(1, Math.floor(n * 0.25));
  let left = k;
  let sum = 0;
  for (let d = 0; d < 256 && left > 0; d++) {
    const take = Math.min(left, counts[d]);
    if (take > 0) {
      sum += take * depthToMeters(d, scene);
      left -= take;
    }
  }
  return sum / k;
}

/** 运动主体的亮度图：按 scene.moving.gain 整体放大（省略或 1 时原样）。 */
function spriteRadiance(sprite, gain) {
  const radiance = radianceBufferFromImage(sprite.data, sprite.width, sprite.height);
  const g = Number(gain);
  if (Number.isFinite(g) && g > 0 && g !== 1) {
    for (let i = 0; i < radiance.length; i++) radiance[i] *= g;
  }
  return radiance;
}

/**
 * 运动主体的色度比例（线性 R/G/B ÷ 亮度），和底图的 chroma 同一个口径：渲染时亮度来自 radiance、颜色来自 chroma。
 * 透明或全黑的像素记 (1, 1, 1)。没有它，尾灯会渲染成底图那个位置的颜色。
 */
function spriteChroma(sprite) {
  const lut = srgbLinearTable();
  const n = sprite.width * sprite.height;
  const cr = new Float32Array(n);
  const cg = new Float32Array(n);
  const cb = new Float32Array(n);
  cr.fill(1);
  cg.fill(1);
  cb.fill(1);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const r = lut[sprite.data[p]];
    const g = lut[sprite.data[p + 1]];
    const b = lut[sprite.data[p + 2]];
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (l > 0) {
      cr[i] = r / l;
      cg[i] = g / l;
      cb[i] = b / l;
    }
  }
  return { r: cr, g: cg, b: cb };
}

export function createFrameEngine(scene, assets, opts = {}) {
  const errors = validateScene(scene);
  if (errors.length) throw new Error('场景清单不合法：' + errors.join('；'));
  if (!assets || !assets.image || !assets.image.data || !(assets.image.width > 0) || !(assets.image.height > 0)) {
    throw new Error('缺少底图 image（assets.image.data / width / height）');
  }
  const width = opts.width === undefined ? 480 : opts.width;
  const height = opts.height === undefined ? 320 : opts.height;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error('内部分辨率必须是正整数');
  }
  const n = width * height;

  const imageData = resampleImage(assets.image, width, height);
  const radiance = radianceBufferFromImage(imageData, width, height);
  const chroma = buildChroma(imageData, n);

  const depthResampled = assets.depth ? resampleDepth(assets.depth, width, height) : null;
  const masks = depthResampled ? depthSlices(depthResampled, width, height, scene) : depthSlices(null, width, height, scene);
  const slices = masks.length;
  const sliceDistances = [];
  for (let k = 0; k < slices; k++) {
    // 没有深度图时只有一片，距离取对焦距离（半径 0，不模糊）。
    sliceDistances.push(depthResampled ? sliceDepthM(k, slices, scene) : scene.focusDistanceM);
  }
  const backgroundDistanceM = depthResampled
    ? farthestQuarterDistance(depthResampled, n, scene)
    : scene.depthRangeM[1];

  let sprite = null;
  if (assets.sprite && assets.sprite.data && assets.sprite.width > 0 && assets.sprite.height > 0) {
    sprite = {
      data: assets.sprite.data,
      width: assets.sprite.width,
      height: assets.sprite.height,
      radiance: spriteRadiance(assets.sprite, scene.moving.gain),
      chroma: spriteChroma(assets.sprite),
    };
  }

  const blurCache = new Map();
  let disposed = false;

  /** 按量化后的半径取底图的模糊结果，同一半径只算一次。 */
  function blurredRadiance(q) {
    if (q <= 0.25) return radiance;
    let cached = blurCache.get(q);
    if (!cached) {
      cached = blurThree(radiance, width, height, q);
      blurCache.set(q, cached);
    }
    return cached;
  }

  /**
   * 把运动主体在快门时间内采样多次叠加，返回 { radiance, chroma }（不修改 base）。
   * 亮度和色度用同一组透明度权重合成：主体的颜色是它自己的，不取底图那个像素的。
   */
  function addMovingSubject(base, baseChroma, time, shutter, motionPx) {
    const speed = scene.moving.speedPxPerSec;
    const sw = sprite.width;
    const sh = sprite.height;
    const period = width + sw;
    const samples = Math.min(32, Math.max(1, Math.ceil(motionPx / 1.5)));
    const y0 = Math.floor((height - sh) / 2);
    const sr = sprite.radiance;
    const sd = sprite.data;
    const sc = sprite.chroma;
    const doChroma = !!baseChroma && !!sc;
    const out = new Float32Array(base.length);
    let oc = null;
    let orr = null;
    let org = null;
    let orb = null;
    if (doChroma) {
      orr = new Float32Array(baseChroma.r);
      org = new Float32Array(baseChroma.g);
      orb = new Float32Array(baseChroma.b);
      oc = { r: orr, g: org, b: orb };
    }
    if (samples === 1) {
      out.set(base);
      const x0 = Math.floor(((time * speed) % period) - sw);
      for (let sy = 0; sy < sh; sy++) {
        const y = y0 + sy;
        if (y < 0 || y >= height) continue;
        for (let sx = 0; sx < sw; sx++) {
          const a = sd[(sy * sw + sx) * 4 + 3] / 255;
          if (a <= 0) continue;
          const x = x0 + sx;
          if (x < 0 || x >= width) continue;
          const i = y * width + x;
          const s = sy * sw + sx;
          out[i] = base[i] * (1 - a) + sr[s] * a;
          if (doChroma) {
            orr[i] = baseChroma.r[i] * (1 - a) + sc.r[s] * a;
            org[i] = baseChroma.g[i] * (1 - a) + sc.g[s] * a;
            orb[i] = baseChroma.b[i] * (1 - a) + sc.b[s] * a;
          }
        }
      }
      return { radiance: out, chroma: oc };
    }
    // 平均 K 个采样：Σ(base*(1-a_k) + sprite*a_k) / K = base + Σ a_k*(sprite-base)/K。
    for (let i = 0; i < base.length; i++) out[i] = base[i];
    for (let k = 0; k < samples; k++) {
      const t = time + (k * shutter) / samples;
      const x0 = Math.floor(((t * speed) % period) - sw);
      for (let sy = 0; sy < sh; sy++) {
        const y = y0 + sy;
        if (y < 0 || y >= height) continue;
        for (let sx = 0; sx < sw; sx++) {
          const a = sd[(sy * sw + sx) * 4 + 3] / 255;
          if (a <= 0) continue;
          const x = x0 + sx;
          if (x < 0 || x >= width) continue;
          const i = y * width + x;
          const s = sy * sw + sx;
          out[i] += (a * (sr[s] - base[i])) / samples;
          if (doChroma) {
            orr[i] += (a * (sc.r[s] - baseChroma.r[i])) / samples;
            org[i] += (a * (sc.g[s] - baseChroma.g[i])) / samples;
            orb[i] += (a * (sc.b[s] - baseChroma.b[i])) / samples;
          }
        }
      }
    }
    return { radiance: out, chroma: oc };
  }

  function render({ resolved, time = 0, seed = 1, support = 'handheld' } = {}) {
    if (disposed) throw new Error('画面引擎已经 dispose，不能再渲染');
    if (support !== 'handheld' && support !== 'steady') {
      throw new Error(`不支持的支撑方式：${support}（只能是 handheld 或 steady）`);
    }

    const aperture = resolved.aperture;
    const shutter = resolved.shutter;
    const iso = resolved.iso;
    const ls = lightStops(aperture, shutter, scene.ev100);
    const bs = brightnessStops(aperture, shutter, iso, scene.ev100);
    const isoNoise = noiseSigma(2 ** bs, photons(1, ls), iso);
    const shakePx = support === 'handheld' ? shakeBlurPx(shutter, scene.focalLength, VR_STOPS) : 0;
    const motionPx = scene.moving && sprite ? scene.moving.speedPxPerSec * shutter : 0;
    const blurPx = {
      subject: 0,
      background: blurRadiusPx(scene.focalLength, aperture, scene.focusDistanceM, backgroundDistanceM, width),
      far: blurRadiusPx(scene.focalLength, aperture, scene.focusDistanceM, Infinity, width),
    };

    // 1. 每个切片的模糊半径 → 缓存好的模糊结果 → 由远到近合成。
    const blurredSlices = sliceDistances.map((d) => {
      const q = quantizeRadius(blurRadiusPx(scene.focalLength, aperture, scene.focusDistanceM, d, width));
      return blurredRadiance(q);
    });
    let comp = new Float32Array(blurredSlices[0]);
    for (let k = 1; k < slices; k++) {
      const mask = masks[k];
      const b = blurredSlices[k];
      for (let i = 0; i < n; i++) if (mask[i]) comp[i] = b[i];
    }

    // 2. 运动主体（不随景深模糊），快门时间内多次采样平均。
    let compChroma = chroma;
    if (scene.moving && sprite) {
      const moved = addMovingSubject(comp, chroma, time, shutter, motionPx);
      comp = moved.radiance;
      if (moved.chroma) compChroma = moved.chroma;
    }

    // 3. 手持抖动：整帧（含主体）一起糊。
    if (shakePx > 0) {
      const q = quantizeRadius(shakePx);
      if (q > 0.25) comp = blurThree(comp, width, height, q);
    }

    // 4. 逐像素：亮度增益、叠噪点、色调曲线、sRGB 编码。
    const rng = createRng(seed);
    const lut = buildToneLut(shadowStopsForIso(iso));
    const gain = 2 ** bs;
    const lightFactor = 4096 * 2 ** ls;
    const read = 0.003 * 2 ** (0.5 * Math.max(0, log2(iso / 100)));
    const srgb = srgbTable();
    const out = new Uint8ClampedArray(n * 4);
    if (!chroma) {
      for (let i = 0, p = 0; i < n; i++, p += 4) {
        const r = comp[i];
        const x = r * gain;
        const ph = lightFactor * r;
        const shot = ph > 0 ? x / Math.sqrt(ph) : 0;
        const sigma = Math.sqrt(shot * shot + read * read);
        const val = Math.max(0, x + rng.gaussian() * sigma);
        const lin = lut.eval(val);
        const byte = srgb[Math.min(4095, Math.max(0, Math.round(lin * 4095)))];
        out[p] = byte;
        out[p + 1] = byte;
        out[p + 2] = byte;
        out[p + 3] = 255;
      }
    } else {
      const { r: cr, g: cg, b: cb } = compChroma;
      for (let i = 0, p = 0; i < n; i++, p += 4) {
        const r = comp[i];
        const x = r * gain;
        const ph = lightFactor * r;
        const shot = ph > 0 ? x / Math.sqrt(ph) : 0;
        const sigma = Math.sqrt(shot * shot + read * read);
        const val = Math.max(0, x + rng.gaussian() * sigma);
        const lr = lut.eval(val * cr[i]);
        const lg = lut.eval(val * cg[i]);
        const lb = lut.eval(val * cb[i]);
        out[p] = srgb[Math.min(4095, Math.max(0, Math.round(lr * 4095)))];
        out[p + 1] = srgb[Math.min(4095, Math.max(0, Math.round(lg * 4095)))];
        out[p + 2] = srgb[Math.min(4095, Math.max(0, Math.round(lb * 4095)))];
        out[p + 3] = 255;
      }
    }
    const data = { data: out, width, height };

    // 5. 统计和区域。
    const regions = {};
    if (scene.regions) {
      for (const [name, rect] of Object.entries(scene.regions)) {
        regions[name] = {
          meanLuma: meanLuma(out, width, height, rect),
          sharpness: sharpness(out, width, height, rect),
        };
      }
    }

    return {
      data,
      stats: exposureStats(out, width, height),
      hist: luminanceHistogram(out, width, height, 64),
      highlightMask: highlightMask(out, width, height),
      frame: { lightStops: ls, brightnessStops: bs, noiseSigma: isoNoise, shakePx, motionPx, blurPx },
      regions,
    };
  }

  return {
    width,
    height,
    radiance,
    meterEV100(metering = 'matrix', spot = { x: 0.5, y: 0.5 }) {
      return meterScene(radiance, width, height, scene, metering, spot);
    },
    render,
    dispose() {
      disposed = true;
      blurCache.clear();
      sprite = null;
    },
  };
}

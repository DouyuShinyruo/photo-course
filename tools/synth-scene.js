// 合成测试场景：不依赖任何图片文件。用来测画面引擎（tests/frame.test.js）、
// 看渲染效果（debug/frame.html）和做性能检查（tools/playtest-frame.mjs）。纯计算，Node 和浏览器都能跑。
import { linearToSrgb, log2 } from '../src/sim/exposure.js';

/** 中灰（场景亮度 1）在照片里的 8 位编码值。 */
export const MID_GRAY_BYTE = Math.round(linearToSrgb(0.18) * 255);

/** f/5.6、1/60 秒、ISO 100 正好曝光的场景 EV100。 */
export const NEUTRAL_EV100 = log2(5.6 ** 2 * 60);

/** 让给定光圈、快门、ISO 正好曝光的场景 EV100。 */
export const ev100For = (aperture, shutterSeconds, iso = 100) => log2(aperture * aperture / shutterSeconds) - log2(iso / 100);

/**
 * makeSynth({
 *   ev100 = NEUTRAL_EV100,   场景亮度
 *   width = 96, height = 64, 底图尺寸
 *   pattern = 'flat',        'flat' 全画面中灰 | 'stripes' 竖条纹 | 'gradient' 横向渐变
 *   depth = null,            null 没有深度图 | 'half' 左半远、右半近 | 'box' 中间一块近，其余远
 *   nearM = 2, farM = 60,    深度图两端对应的距离
 *   focalLength = 50, focusDistanceM = 5,
 *   moving = null,           { speedPxPerSec } 时带一个 24×32 的黑色运动主体
 *   regions = null,          { 名称: [x, y, w, h] }
 *   slices = 4,
 * })
 * → { scene, assets }，可以直接传给 createFrameEngine。
 */
export function makeSynth(opts = {}) {
  const {
    ev100 = NEUTRAL_EV100,
    width = 96,
    height = 64,
    pattern = 'flat',
    depth = null,
    nearM = 2,
    farM = 60,
    focalLength = 50,
    focusDistanceM = 5,
    moving = null,
    regions = null,
    slices = 4,
  } = opts;

  const image = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v =
        pattern === 'stripes'
          ? x % 8 < 4
            ? MID_GRAY_BYTE + 60
            : MID_GRAY_BYTE - 60
          : pattern === 'gradient'
            ? Math.round((255 * x) / Math.max(1, width - 1))
            : MID_GRAY_BYTE;
      const i = (y * width + x) * 4;
      image[i] = image[i + 1] = image[i + 2] = v;
      image[i + 3] = 255;
    }
  }

  let depthBuffer = null;
  if (depth === 'half' || depth === 'box') {
    const data = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const near = depth === 'half' ? x >= width / 2 : x >= width / 4 && x < (width * 3) / 4 && y >= height / 4 && y < (height * 3) / 4;
        data[y * width + x] = near ? 255 : 0;
      }
    }
    depthBuffer = { data, width, height };
  }

  const spriteW = 24;
  const spriteH = 32;
  const spriteData = new Uint8ClampedArray(spriteW * spriteH * 4);
  for (let i = 0; i < spriteW * spriteH; i++) spriteData[i * 4 + 3] = 255;

  const scene = {
    id: 'synth',
    title: '合成测试场景',
    ev100,
    focalLength,
    focusDistanceM,
    depthRangeM: depthBuffer ? [nearM, farM] : [1, 100],
    slices,
    base: 'synth.png',
    license: { author: '本项目生成', source: 'tools/synth-scene.js', license: 'CC0', accessed: '2026-12-25' },
  };
  if (regions) scene.regions = regions;
  if (moving) {
    scene.moving = { speedPxPerSec: moving.speedPxPerSec, path: 'linear-x' };
    if (moving.gain) scene.moving.gain = moving.gain;
  }

  return {
    scene,
    assets: { image: { data: image, width, height }, depth: depthBuffer, sprite: moving ? { data: spriteData, width: spriteW, height: spriteH } : null },
  };
}

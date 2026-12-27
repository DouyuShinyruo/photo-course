// 【契约测试，不要改】画面引擎 T06。实现见 src/sim/frame.js。
// 2026-12-26 经负责人同意：T06-09 的慢门从 1/8 秒改为 1 秒（修正减震公式后，120 mm 四挡减震的安全快门是 0.133 秒）。
// 所有测试都用 tools/synth-scene.js 的合成场景，不需要图片文件。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFrameEngine } from '../src/sim/frame.js';
import { brightnessStops, lightStops, linearToSrgb, log2, noiseSigma, photons } from '../src/sim/exposure.js';
import { blurRadiusPx, shakeBlurPx } from '../src/sim/lens.js';
import { makeSynth, ev100For, NEUTRAL_EV100 } from '../tools/synth-scene.js';

const W = 96;
const H = 64;
const setting = (aperture, shutterSeconds, iso = 100) => ({ aperture, shutter: shutterSeconds, iso });

/** 用合成场景建一个引擎。内部分辨率默认和底图一样（96×64），可以用 engineOpts 改。 */
const build = (opts, engineOpts) => {
  const { scene, assets } = makeSynth(opts);
  return createFrameEngine(scene, assets, { width: W, height: H, ...engineOpts });
};
/** 用“正好曝光”的亮度建引擎并渲染。 */
const shoot = (opts, [aperture, shutterSeconds, iso = 100], renderOpts = {}) => {
  const eng = build({ ...opts, ev100: ev100For(aperture, shutterSeconds, iso) });
  return eng.render({ resolved: setting(aperture, shutterSeconds, iso), support: 'steady', ...renderOpts });
};

const close = (a, b, eps = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} ≠ ${b}`);
const lumaAt = (d, i) => Math.round(0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]);

/** 画面里每个像素的编码亮度（0 到 255）。 */
function lumas(frame) {
  const { data, width, height } = frame.data;
  const out = new Array(width * height);
  for (let i = 0; i < out.length; i++) out[i] = lumaAt(data, i);
  return { out, width, height };
}
const meanOf = (arr) => arr.reduce((s, v) => s + v, 0) / arr.length;
const percentile = (values, p) => values.slice().sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(p * values.length))];
/** 曝光偏 k 挡时，中灰应该输出的编码值。 */
const expectedByte = (k) => Math.round(linearToSrgb(0.18 * 2 ** k) * 255);

/** 区域内的平均亮度（0 到 1）和拉普拉斯清晰度（区域边缘一圈跳过）。测试里自己算，不依赖 histogram.js。 */
function regionStats(frame, rect) {
  const { width, height } = frame.data;
  const d = frame.data.data;
  const x0 = Math.floor(rect[0] * width);
  const y0 = Math.floor(rect[1] * height);
  const x1 = Math.ceil((rect[0] + rect[2]) * width);
  const y1 = Math.ceil((rect[1] + rect[3]) * height);
  let sum = 0;
  let n = 0;
  let lap = 0;
  let m = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const l = lumaAt(d, y * width + x);
      sum += l;
      n++;
      if (x > x0 && x < x1 - 1 && y > y0 && y < y1 - 1) {
        lap += Math.abs(
          lumaAt(d, (y - 1) * width + x) + lumaAt(d, (y + 1) * width + x) + lumaAt(d, y * width + x - 1) + lumaAt(d, y * width + x + 1) - 4 * l,
        );
        m++;
      }
    }
  }
  return { meanLuma: sum / n / 255, sharpness: m ? lap / m : 0 };
}

/** 相邻像素亮度差的中位数：画面噪点大小。边缘一圈跳过。 */
function noiseSpread(frame) {
  const { out, width, height } = lumas(frame);
  const diffs = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      diffs.push(Math.abs(out[i] - (out[i - 1] + out[i + 1] + out[i - width] + out[i + width]) / 4));
    }
  }
  return percentile(diffs, 0.5);
}

test('T06-01 引擎尺寸、亮度缓冲和测光', () => {
  const eng = build();
  assert.equal(eng.width, W);
  assert.equal(eng.height, H);
  assert.equal(eng.radiance.length, W * H);
  assert.ok(eng.radiance instanceof Float32Array);
  for (const r of eng.radiance) assert.ok(Math.abs(r - 1) < 0.01, `中灰像素的场景亮度应接近 1，实际 ${r}`);
  close(eng.meterEV100(), NEUTRAL_EV100, 0.02, '矩阵测光');
  close(eng.meterEV100('matrix'), eng.meterEV100(), 1e-12);
});

test('T06-02 非法输入要抛错', () => {
  const { scene, assets } = makeSynth();
  assert.throws(() => createFrameEngine({ ...scene, ev100: undefined }, assets), /ev100|EV/i);
  assert.throws(() => createFrameEngine(scene, { ...assets, image: undefined }), /image|底图/i);
  const eng = createFrameEngine(scene, assets);
  assert.throws(() => eng.render({ resolved: setting(5.6, 1 / 60), support: 'tripod' }), /support|handheld|steady/);
});

test('T06-03 中灰在不同曝光下的输出值', () => {
  for (const k of [0, 1, -2]) {
    // 场景亮度偏 k 挡，相机设定不变
    const shifted = build({ ev100: NEUTRAL_EV100 + k }).render({ resolved: setting(5.6, 1 / 60), seed: 7 });
    const mean = meanOf(lumas(shifted).out);
    assert.ok(Math.abs(mean - expectedByte(k)) <= 3, `${k} 挡：平均亮度 ${mean.toFixed(2)}，应为 ${expectedByte(k)}`);
  }
});

test('T06-04 过曝裁切和欠曝裁切', () => {
  const over = build({ ev100: NEUTRAL_EV100 + 5 }).render({ resolved: setting(5.6, 1 / 60) });
  assert.ok(over.stats.clippedHigh > 0.999);
  assert.equal(over.highlightMask.length, W * H);
  assert.equal(over.highlightMask.reduce((s, v) => s + v, 0), W * H);

  const under = build({ ev100: NEUTRAL_EV100 - 6 }).render({ resolved: setting(5.6, 1 / 60) });
  assert.ok(under.stats.clippedLow > 0.98, `欠曝时应该几乎全黑，实际裁切比例 ${under.stats.clippedLow}`);
});

test('T06-05 frame 里的数值和公式一致', () => {
  const ev100 = NEUTRAL_EV100 + 0.7;
  const resolved = setting(4, 1 / 125, 400);
  const { frame } = build({ ev100 }).render({ resolved, support: 'steady' });
  const ls = lightStops(4, 1 / 125, ev100);
  const bs = brightnessStops(4, 1 / 125, 400, ev100);
  close(frame.lightStops, ls);
  close(frame.brightnessStops, bs);
  close(frame.noiseSigma, noiseSigma(2 ** bs, photons(1, ls), 400), 1e-12);
  assert.equal(frame.shakePx, 0);
  assert.equal(frame.motionPx, 0);
  assert.equal(frame.blurPx.subject, 0);
});

test('T06-06 景深：对焦面清晰，远处模糊，光圈越小模糊越少', () => {
  // 模糊半径和画面宽度成正比，这条用 480×320 才看得出差别
  const size = { width: 480, height: 320 };
  const opts = { pattern: 'stripes', depth: 'half', nearM: 2, farM: 60, focalLength: 50, focusDistanceM: 2 };
  const regions = { left: [0, 0, 0.5, 1], right: [0.5, 0, 0.5, 1] };
  const shoot = (aperture) => {
    const { scene, assets } = makeSynth({ ...opts, ...size, regions, ev100: ev100For(aperture, 1 / 125) });
    return createFrameEngine(scene, assets, size).render({ resolved: setting(aperture, 1 / 125), support: 'steady' });
  };
  const wide = shoot(4);
  const small = shoot(22);

  assert.equal(wide.frame.blurPx.subject, 0);
  assert.ok(wide.frame.blurPx.far > wide.frame.blurPx.background && wide.frame.blurPx.background > 3, JSON.stringify(wide.frame.blurPx));
  close(wide.frame.blurPx.far, blurRadiusPx(50, 4, 2, Infinity, size.width), 1e-9);
  close(wide.frame.blurPx.background, blurRadiusPx(50, 4, 2, 60, size.width), 1e-9);
  assert.ok(small.frame.blurPx.far < wide.frame.blurPx.far && small.frame.blurPx.background < wide.frame.blurPx.background);

  const leftWide = regionStats(wide, regions.left);
  const rightWide = regionStats(wide, regions.right);
  const leftSmall = regionStats(small, regions.left);
  assert.ok(rightWide.sharpness > 4 * leftWide.sharpness, `f/4：远处 ${leftWide.sharpness.toFixed(1)}，对焦面 ${rightWide.sharpness.toFixed(1)}`);
  assert.ok(leftSmall.sharpness > 2 * leftWide.sharpness, `f/22 时远处应比 f/4 清晰：${leftSmall.sharpness.toFixed(1)} 对 ${leftWide.sharpness.toFixed(1)}`);
});

test('T06-07 没有深度图时全画面清晰', () => {
  const out = shoot({ pattern: 'stripes', focusDistanceM: 5 }, [4, 1 / 125]);
  close(out.frame.blurPx.background, blurRadiusPx(50, 4, 5, 100, W), 1e-9);
  const sharpness = regionStats(out, [0, 0, 1, 1]).sharpness;
  assert.ok(sharpness > 30, `没有深度图时画面应该是清晰的，实际清晰度 ${sharpness}`);
});

test('T06-08 运动模糊：快门越慢，运动主体拖得越长', () => {
  const moving = { speedPxPerSec: 160 };
  const fast = shoot({ moving }, [5.6, 1 / 1000], { time: 0.3 });
  const slow = shoot({ moving }, [5.6, 1 / 8], { time: 0.3 });
  close(fast.frame.motionPx, 160 / 1000);
  close(slow.frame.motionPx, 160 / 8);
  const p10Fast = percentile(lumas(fast).out, 0.1);
  const p10Slow = percentile(lumas(slow).out, 0.1);
  assert.ok(p10Fast <= 6, `1/1000 秒时主体应该基本是实心的，第 10 百分位亮度 ${p10Fast}`);
  assert.ok(p10Slow >= 30, `1/8 秒时主体应该被拖开，第 10 百分位亮度 ${p10Slow}`);
});

test('R-11-1 运动主体的亮度倍率：长曝光下车灯不会被平均成灰线（重做 R11，D-57）', () => {
  // 合成场景的运动主体是一块黑色的长方形，这里换成纯白的，才能看出亮度的变化
  const whiteSprite = (moving) => {
    const { scene, assets } = makeSynth({ moving, pattern: 'gradient' });
    const d = assets.sprite.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 255;
      d[i + 1] = 255;
      d[i + 2] = 255;
    }
    // 让画面欠三挡：底图是暗的，亮的只有运动主体，好量
    scene.ev100 = ev100For(5.6, 1, 100) - 3;
    return createFrameEngine(scene, assets, { width: W, height: H });
  };
  const maxOf = (frame) => Math.max(...lumas(frame).out);
  const set = setting(5.6, 1, 100);
  const plain = whiteSprite({ speedPxPerSec: 160 }).render({ resolved: set, support: 'steady', time: 0.3 });
  const lamp = whiteSprite({ speedPxPerSec: 160, gain: 32 }).render({ resolved: set, support: 'steady', time: 0.3 });
  assert.ok(plain.frame.motionPx > 60 && lamp.frame.motionPx === plain.frame.motionPx, '倍率不影响拖影长度');
  assert.ok(maxOf(plain) <= 128, `不加倍率：1 秒把主体平均成灰色（最亮 ${maxOf(plain)}）`);
  assert.ok(maxOf(lamp) >= 230, `加 32 倍：拖出来的还是亮的（最亮 ${maxOf(lamp)}）`);
});

test('R-11-2 运动主体带自己的颜色：红色的尾灯渲染出来是红的，不取底图那个像素的颜色', () => {
  const { scene, assets } = makeSynth({ moving: { speedPxPerSec: 160 }, pattern: 'gradient' });
  // 底图染成偏蓝的灰：全图灰阶会走单通道快路径，看不出颜色
  const img = assets.image.data;
  for (let i = 0; i < img.length; i += 4) {
    img[i] = 100;
    img[i + 1] = 100;
    img[i + 2] = 130;
    img[i + 3] = 255;
  }
  // 运动主体染成纯红（透明通道保持合成场景给的形状）
  const spr = assets.sprite.data;
  for (let i = 0; i < spr.length; i += 4) {
    spr[i] = 255;
    spr[i + 1] = 0;
    spr[i + 2] = 0;
  }
  const set = setting(5.6, 1 / 500, 100);
  scene.ev100 = ev100For(5.6, 1 / 500, 100);
  const shot = createFrameEngine(scene, assets, { width: W, height: H }).render({ resolved: set, support: 'steady', time: 0.5 });
  const d = shot.data.data;
  let reddest = -255;
  for (let i = 0; i < d.length; i += 4) reddest = Math.max(reddest, d[i] - Math.max(d[i + 1], d[i + 2]));
  assert.ok(reddest >= 60, `画面里应该有明显的红色像素（最红的 R 比 G、B 高 ${reddest}）`);
});

test('T06-09 手持抖动：慢门加长焦时整帧变糊，放在稳固处不糊', () => {
  const opts = { pattern: 'stripes', focalLength: 120 };
  // 120 mm 加四挡减震的安全快门是 0.133 秒；1 秒比它慢约 2.9 挡，会抖。
  const steady = shoot(opts, [4, 1]);
  const shaky = shoot(opts, [4, 1], { support: 'handheld' });
  const fastHandheld = shoot(opts, [4, 1 / 2000], { support: 'handheld' });
  assert.equal(steady.frame.shakePx, 0);
  close(shaky.frame.shakePx, shakeBlurPx(1, 120, 4), 1e-12);
  assert.equal(fastHandheld.frame.shakePx, 0);
  const rect = [0, 0, 1, 1];
  const s = regionStats(steady, rect).sharpness;
  assert.ok(regionStats(shaky, rect).sharpness < s / 4, `手持时整帧应该变糊：${regionStats(shaky, rect).sharpness.toFixed(1)} 对 ${s.toFixed(1)}`);
  assert.ok(Math.abs(regionStats(fastHandheld, rect).sharpness - s) < s * 0.2);
});

test('T06-10 噪点：同样亮度下，高 ISO 的噪点明显更多', () => {
  const low = shoot({}, [5.6, 1 / 60, 100], { seed: 3 });
  const high = shoot({}, [5.6, 1 / 60, 6400], { seed: 3 });
  close(high.frame.brightnessStops, low.frame.brightnessStops, 1e-9);
  assert.ok(high.frame.noiseSigma > 5 * low.frame.noiseSigma, `${high.frame.noiseSigma} 对 ${low.frame.noiseSigma}`);
  assert.ok(noiseSpread(high) > 3 * noiseSpread(low), `高 ISO 噪点应明显更大：${noiseSpread(high).toFixed(2)} 对 ${noiseSpread(low).toFixed(2)}`);
});

test('T06-11 同一种子结果相同，不同种子结果不同', () => {
  const eng = build();
  const render = (seed) => eng.render({ resolved: setting(5.6, 1 / 60), seed, support: 'steady' }).data.data;
  assert.deepEqual(render(42), render(42));
  assert.notDeepEqual(render(42), render(43));
});

test('T06-12 区域统计', () => {
  const regions = { left: [0, 0, 0.5, 1], right: [0.5, 0, 0.5, 1] };
  const out = shoot({ pattern: 'gradient', regions }, [5.6, 1 / 60]);
  assert.deepEqual(Object.keys(out.regions).sort(), ['left', 'right']);
  for (const name of Object.keys(regions)) {
    const mine = regionStats(out, regions[name]);
    assert.ok(Math.abs(out.regions[name].meanLuma - mine.meanLuma) < 0.01, `${name} 平均亮度 ${out.regions[name].meanLuma} 对 ${mine.meanLuma}`);
    assert.ok(Math.abs(out.regions[name].sharpness - mine.sharpness) < 0.5, `${name} 清晰度 ${out.regions[name].sharpness} 对 ${mine.sharpness}`);
  }
  assert.deepEqual(shoot({}, [5.6, 1 / 60]).regions, {});
});

test('T06-13 底图尺寸和内部分辨率不同时按最近邻重采样', () => {
  const eng = build({ width: 48, height: 32, pattern: 'stripes' }, { width: W, height: H });
  assert.equal(eng.width, W);
  assert.equal(eng.height, H);
  assert.equal(eng.radiance.length, W * H);
  const row = [];
  for (let x = 0; x < W; x++) row.push(eng.radiance[x]);
  for (let x = 0; x < W; x++) close(row[x], row[x % 16], 1e-6);
  assert.ok(Math.abs(row[0] - row[8]) > 1, '放大后亮暗条纹应该都还在');
});

test('T06-14 dispose 之后不能再渲染', () => {
  const eng = build();
  eng.render({ resolved: setting(5.6, 1 / 60) });
  eng.dispose();
  assert.throws(() => eng.render({ resolved: setting(5.6, 1 / 60) }), /dispose/i);
});

test('T06-15 输出格式', () => {
  const { data, stats, hist, highlightMask } = build().render({ resolved: setting(5.6, 1 / 60) });
  assert.ok(data.data instanceof Uint8ClampedArray);
  assert.equal(data.width, W);
  assert.equal(data.height, H);
  assert.equal(data.data.length, W * H * 4);
  for (let i = 3; i < data.data.length; i += 4) assert.equal(data.data[i], 255);
  assert.equal(hist.length, 64);
  assert.equal(highlightMask.length, W * H);
  assert.deepEqual(Object.keys(stats).sort(), ['clippedHigh', 'clippedLow', 'mean', 'p1', 'p50', 'p99']);
});
